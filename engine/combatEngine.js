import { GAME_CONFIG } from '../config/gameConfig.js';
import { SKILLS } from '../data/skills.js';
import { DEATH_QUOTES, pickRandomQuote } from '../data/quotes.js';
import { eventBus } from './eventBus.js';
import { gameState, getRunMods } from './gameState.js';
import { getLightTier } from './lightStress.js';
import { statusManager, getEquipmentExtras } from './statusManager.js';
import { qteManager } from './qteManager.js';
import { getLawMods } from '../data/biomes.js';

const TOTAL_FRAMES = 32;
const FPS = 24;
const ANIM_MS = (TOTAL_FRAMES / FPS) * 1000;
const STRIKE_TIMEOUT_MS = ANIM_MS + 700;
const DONE_TIMEOUT_MS = ANIM_MS + 1200;
const ENEMY_DELAY_MS = 450;
const EXTRA_FPS = 36;
const EXPOSED_DMG = 0.15;
const DOUBLE_STRIKE_PER_FLOOR = 0.002;
const DOUBLE_STRIKE_CAP = 0.35;

const clamp = (lo, hi, v) => Math.min(hi, Math.max(lo, v));
const randInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const cfg = (key, fallback) => GAME_CONFIG.combat?.[key] ?? GAME_CONFIG[key] ?? fallback;
const stat = (actor, key, fallback = 0) => actor?.[key] ?? actor?.stats?.[key] ?? fallback;

function damageRange(actor) {
  const dmg = actor.dmg ?? actor.stats?.dmg ?? actor.damage ?? actor.stats?.damage;
  if (Array.isArray(dmg)) return [dmg[0], dmg[1] ?? dmg[0]];
  if (typeof dmg === 'number') return [dmg, dmg];
  const min = dmg?.min ?? stat(actor, 'dmgMin', stat(actor, 'minDmg', 1));
  const max = dmg?.max ?? stat(actor, 'dmgMax', stat(actor, 'maxDmg', min));
  return [min, max];
}

function findSkill(skillId) {
  if (skillId && typeof skillId === 'object') return skillId;
  const list = Object.values(SKILLS).flat();
  return SKILLS[skillId] ?? list.find((s) => s?.id === skillId) ?? null;
}

export class CombatEngine {
  constructor(hooks = {}) {
    this.hooks = hooks;
    this.busy = false;
    this.enemyTimer = null;
  }

  get hero() {
    return gameState.hero ?? gameState.player ?? gameState.run?.hero;
  }

  get combat() {
    return gameState.combat;
  }

  // Lei climática do bioma da luta atual
  get law() {
    return getLawMods(this.combat?.enemy?.floor ?? gameState.tower?.currentFloor, gameState.biomeOrder);
  }

  _gainResource(hero, amount) {
    if (amount) statusManager.addResource(hero, Math.round(amount * (1 + ((this.law.resourceGainPct ?? 0) + getRunMods().resourceGainPct) / 100)));
  }

  startCombat(enemyInstance) {
    clearTimeout(this.enemyTimer);
    this.busy = false;
    const speedDice = cfg('speedDice', 5);
    const spdMod = getLawMods(enemyInstance?.floor ?? gameState.tower?.currentFloor, gameState.biomeOrder).spdModHero ?? 0;
    const heroInit = statusManager.getEffectiveStats(this.hero).spd + spdMod + getRunMods().flatSpd + randInt(1, speedDice);
    const enemyInit = stat(enemyInstance, 'spd') + randInt(1, speedDice);

    gameState.combat = {
      active: true,
      enemy: enemyInstance,
      order: heroInit >= enemyInit ? ['hero', 'enemy'] : ['enemy', 'hero'],
      turnIndex: 0,
      turn: null,
      round: 0,
      turns: 0,
      initiative: { hero: heroInit, enemy: enemyInit },
      kills: gameState.combat?.kills ?? 0,
      critsLanded: 0,
      dodges: 0,
      parryStreak: 0,
      heroDied: false,
    };
    if (this.hero) {
      this.hero.dots = [];
      statusManager.syncDeathsDoor(this.hero);
    }
    if (enemyInstance) enemyInstance.dots = [];

    this._emit('combat:start', { enemy: enemyInstance, initiative: gameState.combat.initiative });
    this._startRound();
  }

  _startRound() {
    const combat = this.combat;
    combat.round += 1;
    combat.turnIndex = 0;
    this._emit('round:start', { round: combat.round, order: combat.order });
    this._startTurn();
  }

  _startTurn() {
    const combat = this.combat;
    if (!combat?.active) return;
    const role = combat.order[combat.turnIndex];
    combat.turn = role;
    this._hook('setActiveActor', role);
    this._emit('turn:start', { role, round: combat.round });
    this.processTurnStartDoTs(role);
    if (stat(combat.enemy, 'hp') <= 0 || this._heroFallen()) {
      this._hook('setActiveActor', null);
      if (stat(combat.enemy, 'hp') <= 0) this._victory();
      else this._heroDown(combat.enemy);
      return;
    }

    if (role === 'enemy') {
      this.enemyTimer = setTimeout(() => {
        if (this.combat === combat) this.executeEnemyTurn();
      }, ENEMY_DELAY_MS);
    }
  }

  _advanceTurn() {
    this.combat.turnIndex += 1;
    if (this.combat.turnIndex >= this.combat.order.length) this._startRound();
    else this._startTurn();
  }

  async executeHeroSkill(skillId) {
    if (this.busy || !this.combat?.active || this.combat.turn !== 'hero') return null;
    return this.executeAction('hero', skillId);
  }

  async executeEnemyTurn() {
    if (this.busy || !this.combat?.active || this.combat.turn !== 'enemy') return null;
    clearTimeout(this.enemyTimer);
    return this.executeAction('enemy', this.chooseEnemySkill(this.combat.enemy));
  }

  chooseEnemySkill(enemy) {
    const skills = enemy?.skills ?? [];
    if (!skills.length) return 'basic_attack';
    const total = skills.reduce((sum, s) => sum + (s?.weight ?? 1), 0);
    let roll = Math.random() * total;
    return skills.find((s) => (roll -= s?.weight ?? 1) < 0) ?? skills[skills.length - 1];
  }

  async executeAction(attackerRole, skillId) {
    const combat = this.combat;
    if (this.busy || !combat?.active) return null;

    const found = findSkill(skillId);
    if (!found && attackerRole === 'hero') return null;
    // inimigo sem skill cadastrada usa ataque básico
    const base = found ?? { id: 'basic_attack', name: 'Ataque', accBase: 85 };
    const totalFrames = base.totalFrames ?? TOTAL_FRAMES;
    const skill = {
      ...base,
      totalFrames,
      strikeFrame: clamp(0, totalFrames - 1, base.strikeFrame ?? Math.floor(totalFrames / 2)),
      lungePx: base.lungePx ?? 0,
    };

    this.busy = true;
    combat.turns += 1;

    const targetRole = attackerRole === 'hero' ? 'enemy' : 'hero';
    const attacker = attackerRole === 'hero' ? this.hero : combat.enemy;
    const target = targetRole === 'hero' ? this.hero : combat.enemy;

    const strike = async (strikeSkill, opts) => {
      // o aparo vem antes da animação, para cada golpe inimigo
      const parry = attackerRole === 'enemy' ? await this._runParry(combat) : null;
      if (this.combat !== combat || !combat.active) return null;
      return this._animate(attackerRole, strikeSkill, () => {
        if (this.combat !== combat) return null;
        return this._resolveStrike(attackerRole, targetRole, attacker, target, strikeSkill, { ...opts, parry });
      });
    };

    // "EXPOSTO!" vale só para o próximo ataque do inimigo
    const exposed = attackerRole === 'enemy' && combat.exposed;
    if (exposed) combat.exposed = false;

    const result = await strike(skill, { dmgScale: exposed ? 1 + EXPOSED_DMG : 1 });

    // combate reiniciado durante a animação: descarta
    if (this.combat !== combat) return null;

    if (attackerRole === 'hero') await this._runCombo(combat, skill, strike);
    else await this._runFrenzy(combat, skill, strike);
    if (this.combat !== combat) return null;
    if (attackerRole === 'hero' && (skill.id === 'made_in_heaven' || skill.ultimate === 'made_in_heaven')) {
      this._detonate(combat);
    }

    this._hook('setActiveActor', null);
    this.busy = false;

    if (stat(combat.enemy, 'hp') <= 0) this._victory();
    else if (this._heroFallen()) this._heroDown(combat.enemy);
    else this._advanceTurn();

    return result;
  }

  // Ataques extras do herói enquanto o jogador acertar o QTE
  async _runCombo(combat, skill, strike) {
    if (!GAME_CONFIG.qte?.enabled) return;
    if (skill.slotType !== 'basic' && (skill.slotType === 'defense' || skill.defense || skill.cutsceneId)) return;

    const hero = this.hero;
    const extras = hero.treeExtras ?? {};
    const max = GAME_CONFIG.qte.maxComboHits + (extras.maxComboBonus || 0) + getRunMods().maxComboBonus;
    const alive = () => this.combat === combat && combat.active
      && stat(combat.enemy, 'hp') > 0 && !this._heroFallen();
    let comboCount = 0;

    while (comboCount < max && alive()) {
      const step = await qteManager.runComboStep(comboCount, {
        zoneBonusPct: (extras.qteZoneBonus || 0) + (this.law.qteZonePct ?? 0) + getRunMods().qteZonePct,
        speedPenaltyPct: (extras.qteSpeedPenalty || 0) + (this.law.qteSpeedPct ?? 0) + getRunMods().qteSpeedPct,
      });
      if (!alive()) return;

      if (step.result === 'miss') {
        combat.exposed = true;
        this._hook('showCombo', 'miss', comboCount + 1);
        this._log('COMBO QUEBRADO! EXPOSTO!', 'miss');
        return;
      }

      comboCount += 1;
      this._hook('showCombo', step.result, comboCount + 1);
      this._gainResource(hero, step.resourceGain);
      await strike(
        { ...skill, lungePx: Math.round(skill.lungePx * 0.45), fps: EXTRA_FPS },
        {
          dmgScale: step.dmgMult * (1 + ((extras.comboDmgPct || 0) + getRunMods().comboDmgPct) / 100),
          critBonus: step.critBonus,
        },
      );
    }
  }

  // Golpe duplo do inimigo nos andares fundos
  async _runFrenzy(combat, skill, strike) {
    const d = GAME_CONFIG.difficulty;
    const abs = Math.abs(combat.enemy?.floor ?? gameState.tower?.currentFloor ?? 1);
    if (abs < d.enemyDoubleStrikeFloor) return;
    if (stat(combat.enemy, 'hp') <= 0 || this._heroFallen()) return;
    const base = abs >= d.enemyDoubleStrikeDeepFloor ? d.enemyDoubleStrikeDeepChance : d.enemyDoubleStrikeChance;
    const chance = Math.min(DOUBLE_STRIKE_CAP, base + (abs - d.enemyDoubleStrikeFloor) * DOUBLE_STRIKE_PER_FLOOR);
    if (Math.random() >= chance) return;
    this._log('FRENESI INIMIGO!', 'crit');
    await strike(skill);
  }

  _log(msg, type) {
    this._hook('onLog', msg, type);
    this._emit('combat:log', { msg, type });
  }

  // Resolve só após strike e fim da animação (recuo para idle), com timeouts anti-travamento
  _animate(role, skill, strike) {
    return new Promise((resolve) => {
      let struck = false;
      let finished = false;
      let result = null;
      let strikeTimer = null;
      let doneTimer = null;

      const onStrike = () => {
        if (struck || finished) return;
        struck = true;
        clearTimeout(strikeTimer);
        try {
          result = strike();
        } catch (err) {
          console.error('[CombatEngine] strike', err);
        }
      };
      const onDone = () => {
        if (finished) return;
        onStrike();
        finished = true;
        clearTimeout(doneTimer);
        resolve(result);
      };

      strikeTimer = setTimeout(onStrike, STRIKE_TIMEOUT_MS);
      doneTimer = setTimeout(onDone, DONE_TIMEOUT_MS);

      try {
        if (this.hooks.playAttackAnim) this.hooks.playAttackAnim(role, skill, onStrike, onDone);
        else onDone();
      } catch (err) {
        console.error('[CombatEngine] playAttackAnim', err);
        onDone();
      }
    });
  }

  _resolveStrike(attackerRole, targetRole, attacker, target, skill, { dmgScale = 1, critBonus = 0, parry = null } = {}) {
    statusManager.syncDeathsDoor(this.hero);
    const heroAttacks = attackerRole === 'hero';
    const tier = getLightTier();
    // leitura com relíquias; o HP continua sendo escrito no objeto real
    const effective = (actor) => {
      const stats = statusManager.getEffectiveStats(actor);
      const out = { ...actor, ...stats, hp: actor.hp ?? stats.hp, dmg: stats.dmgRange };
      if (actor === this.hero) {
        out.prot = (out.prot ?? 0) + mods.flatProt;
        out.crit = (out.crit ?? 0) + mods.flatCrit;
        out.dodge = (out.dodge ?? 0) + mods.flatDodge;
      }
      return out;
    };
    const mods = getRunMods();
    const piercingBonus = heroAttacks ? (getEquipmentExtras(attacker).armorPiercingBonus + mods.armorPiercingBonus) / 100 : 0;
    const source = heroAttacks ? effective(attacker) : attacker;
    const defense = heroAttacks ? target : effective(target);
    const acc = stat(source, 'acc') + (heroAttacks ? 0 : tier.enemyAcc);
    const law = this.law;
    const dodge = (law.dodgeBonusAll ?? 0) + (heroAttacks
      ? stat(defense, 'dodge')
      : Math.min(80, stat(defense, 'dodge') + tier.heroDodge));
    const hitChance = clamp(5, 95, (skill.accBase ?? 85) + acc - dodge);
    const result = { hit: Math.random() * 100 < hitChance, crit: false, damage: 0, hitChance, skillId: skill.id };

    if (result.hit) {
      const [min, max] = damageRange(source);
      const prot = heroAttacks ? stat(defense, 'prot') + (law.enemyProtBonus ?? 0) : clamp(0, 85, stat(defense, 'prot'));
      const effectiveProt = prot * (1 - Math.min(1, (skill.armorPiercing || 0) + piercingBonus));
      const power = (heroAttacks ? mods.dmgMult : (1 + tier.enemyDmg) * (law.enemyDmgMult ?? 1) * mods.enemyDmgMult) * (law.dmgMultAll ?? 1);
      const mult = (1 + (skill.dmgMod || 0)) * (1 - effectiveProt / 100) * power * dmgScale;
      const heroCrit = heroAttacks ? tier.heroCrit + (gameState.tower?.floorMods?.critBonus ?? 0) : 0;
      const critChance = clamp(0, 95, stat(source, 'crit') + (skill.critBonus || 0) + critBonus + heroCrit + (law.critBonusAll ?? 0));
      result.crit = Math.random() * 100 < critChance;
      const critMult = attackerRole === 'enemy' ? cfg('enemyCritMultiplier', 1.75) : cfg('critMultiplier', 1.5);
      const raw = result.crit ? max * mult * critMult : randInt(min, max) * mult;
      result.damage = Math.max(1, Math.round(raw * (parry?.dmgMult ?? 1)));

      if (heroAttacks) this._setHp(target, stat(target, 'hp') - result.damage);
      else this._damageHero(result.damage, { blockDeathblow: parry?.result === 'perfect' });

      this.applyStatusEffects(attacker, target, skill, result);
    }

    if (result.crit && attackerRole === 'hero') this.combat.critsLanded += 1;
    if (!result.hit && targetRole === 'hero') this.combat.dodges += 1;

    const actorName = attacker?.name ?? (attackerRole === 'hero' ? 'Herói' : 'Inimigo');
    const skillName = skill.name ?? skill.id;
    const msg = !result.hit
      ? `${actorName} usa ${skillName}, mas erra.`
      : result.crit && attackerRole === 'enemy'
        ? `GOLPE DEVASTADOR! ${actorName} usa ${skillName}: ${result.damage} de dano!`
        : `${actorName} usa ${skillName}: ${result.damage} de dano${result.crit ? ' (CRÍTICO!)' : ''}.`;
    const type = !result.hit ? 'miss' : result.crit ? 'crit' : 'hit';

    this._hook('playHitEffects', targetRole, result, skill);
    this._hook('onLog', msg, type);
    this._emit('hit:resolved', { attackerRole, targetRole, result, skill });
    this._emit('combat:log', { msg, type });
    if (result.crit) this._hook('showCutIn', heroAttacks ? 'CRÍTICO!' : 'GOLPE DEVASTADOR!', 'crit');
    if (parry?.counter) this._counterStrike(attacker);
    return result;
  }

  async _runParry(combat) {
    const hero = this.hero;
    if (!GAME_CONFIG.qte?.enabled || !GAME_CONFIG.qte.parryEnabled || this._heroFallen()) return null;
    const enemy = statusManager.getEffectiveStats(combat.enemy);
    const step = await qteManager.runParryStep(combat.parryStreak, {
      zoneBonusPct: (hero.treeExtras?.qteZoneBonus || 0) + (this.law.qteZonePct ?? 0) + getRunMods().qteZonePct,
      speedPenaltyPct: (hero.treeExtras?.qteSpeedPenalty || 0) + (this.law.qteSpeedPct ?? 0) + getRunMods().qteSpeedPct,
      enemySpd: enemy.spd,
    });
    if (this.combat !== combat) return null;

    if (step.result === 'miss') {
      combat.parryStreak = 0;
      return step;
    }
    combat.parryStreak += 1;
    this._gainResource(hero, step.resourceGain);
    if (step.result === 'perfect') {
      this._hook('playSfx', 'parryClang');
      this._hook('showCutIn', 'APARO PERFEITO!', 'parry');
    } else {
      this._hook('showFloating', 'hero', 'APAROU!');
    }
    return step;
  }

  // Contra-golpe do aparo perfeito: fração do dano do herói, sem animação
  _counterStrike(enemy) {
    if (stat(enemy, 'hp') <= 0 || this._heroFallen()) return;
    const stats = statusManager.getEffectiveStats(this.hero);
    const [min, max] = damageRange({ ...this.hero, dmg: stats.dmgRange });
    const prot = clamp(0, 85, stat(enemy, 'prot') + (this.law.enemyProtBonus ?? 0));
    const damage = Math.max(1, Math.round(
      randInt(min, max) * GAME_CONFIG.qte.parryCounterDmgMult * (1 - prot / 100) * (this.law.dmgMultAll ?? 1) * getRunMods().dmgMult,
    ));
    this._setHp(enemy, stat(enemy, 'hp') - damage);
    this._hook('playHitEffects', 'enemy', { hit: true, crit: false, damage });
    this._log(`CONTRA-GOLPE! ${damage} de dano!`, 'hit');
  }

  _setHp(actor, value) {
    const hp = Math.max(0, value);
    if (actor.hp === undefined && actor.stats) actor.stats.hp = hp;
    else actor.hp = hp;
  }

  // Na Porta da Morte o HP fica em 0; só a queda definitiva conta
  _heroFallen() {
    if (this.combat?.heroDied) return true;
    return stat(this.hero, 'hp') <= 0 && !this.hero?.deathsDoor;
  }

  _damageHero(amount, { blockDeathblow = false } = {}) {
    const hero = this.hero;
    if (!(amount > 0) || this.combat.heroDied) return;
    const door = GAME_CONFIG.deathsDoor;
    if (statusManager.syncDeathsDoor(hero)) {
      if (blockDeathblow) return;
      if (Math.random() < (hero.deathblowResist ?? door.resistBase)) {
        hero.deathblowResist = Math.max(0, (hero.deathblowResist ?? door.resistBase) - door.resistDecayPerSurvive);
        this._hook('showCutIn', 'RESISTIU!', 'door');
        this._log('RESISTIU!', 'crit');
      } else {
        this.combat.heroDied = true;
      }
      return;
    }
    this._setHp(hero, stat(hero, 'hp') - amount);
    if (stat(hero, 'hp') <= 0 && GAME_CONFIG.features?.enableDeathsDoor) {
      hero.deathsDoor = true;
      hero.deathblowResist = door.resistBase;
      this._hook('playSfx', 'heartbeat');
      this._hook('showCutIn', 'PORTAL DA MORTE!', 'door');
      this._log('PORTAL DA MORTE!', 'crit');
    }
  }

  _detonate(combat) {
    const damage = statusManager.detonateAllDoTs(combat.enemy);
    if (!(damage > 0)) return;
    this._setHp(combat.enemy, stat(combat.enemy, 'hp') - damage);
    const msg = `TEMPO ACELERADO: +${damage} DANO!`;
    this._hook('showFloating', 'enemy', msg);
    this._log(msg, 'crit');
  }

  _victory() {
    const combat = this.combat;
    combat.active = false;
    combat.turn = null;
    combat.kills += 1;
    if (gameState.run) gameState.run.kills = (gameState.run.kills ?? 0) + 1;
    const payload = { enemy: combat.enemy, kills: combat.kills, turns: combat.turns };
    this._emit('enemy:killed', payload);
    this._emit('combat:victory', payload);
  }

  _heroDown(killer) {
    const combat = this.combat;
    this._emit('hero:zeroHp', { hero: this.hero, killer });
    combat.active = false;
    combat.turn = null;
    const floor = gameState.floor ?? gameState.run?.floor ?? 1;
    const biome = gameState.biome ?? gameState.run?.biome;
    this._emit('hero:death', {
      killerId: killer?.id ?? null,
      killerName: killer?.name ?? 'Desconhecido',
      killerImage: killer?.image ?? killer?.sprite ?? null,
      quote: pickRandomQuote(DEATH_QUOTES),
      floor,
      biomeName: biome?.name ?? gameState.biomeName ?? gameState.run?.biomeName ?? '',
      heroName: this.hero?.name ?? 'Herói',
      turns: combat.turns,
      kills: gameState.run?.kills ?? combat.kills,
      crits: combat.critsLanded,
    });
  }

  applyStatusEffects(attacker, target, skill) {
    for (const type of ['bleed', 'blight']) {
      const dot = skill[type];
      const bonus = type === 'bleed' ? (this.law.bleedChanceBonus ?? 0) / 100 : 0;
      if (!dot || Math.random() >= (dot.chance ?? 1) + bonus) continue;
      statusManager.applyDoT(target, { type, dmgPerTurn: dot.dmgPerTurn, turns: dot.turns });
    }
  }

  processTurnStartDoTs(role) {
    const actor = role === 'hero' ? this.hero : this.combat?.enemy;
    if (role === 'hero') statusManager.syncDeathsDoor(actor);
    // conta antes: o processamento remove os DoTs que expiram
    const dotCount = actor?.dots?.length ?? 0;
    const tick = statusManager.processTurnStartDoTs(actor).totalDmg;
    if (!(tick > 0)) return;
    const totalDmg = tick + dotCount * (this.law.dotDmgBonus ?? 0);
    this._log(`${actor.name ?? 'Alvo'} sofre ${totalDmg} de dano contínuo.`, 'hit');
    this._hook('showFloating', role, `-${totalDmg}`);
    if (role === 'hero') this._damageHero(totalDmg);
    else this._setHp(actor, stat(actor, 'hp') - totalDmg);
  }

  _hook(name, ...args) {
    try {
      this.hooks[name]?.(...args);
    } catch (err) {
      console.error(`[CombatEngine] ${name}`, err);
    }
  }

  _emit(event, payload) {
    eventBus.emit(event, payload);
  }
}
