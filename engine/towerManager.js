import { GAME_CONFIG } from '../config/gameConfig.js';
import { ENEMIES } from '../data/enemies.js';
import { BIOMES, buildBiomeOrder, getBiomeInfoForFloor, getLawMods } from '../data/biomes.js';
import { gameState, createHeroInstance, getRunMods, addRunMods } from './gameState.js';
import { eventBus } from './eventBus.js';
import { getEquipmentExtras } from './statusManager.js';
import { loadSave, saveProgress, saveCurrentRun, clearCurrentRun } from './storage.js';

const FINAL_FLOOR = 100;
const RUINS_ID = 'b01_ruinas';
const RUINS_LAST_FLOOR = 9;
const ELITES = ['armadura_viva', 'esqueleto', 'espectro'];
const ALL_ENEMIES = Array.isArray(ENEMIES)
  ? ENEMIES
  : Object.entries(ENEMIES).map(([id, e]) => ({ id, ...e }));

function fitsFloor(enemy, abs) {
  return abs >= (enemy.minAbsFloor ?? 1) && abs <= (enemy.maxAbsFloor ?? FINAL_FLOOR);
}

function weightedPick(list, weights) {
  const weightOf = (e) => Math.max(0, weights?.[e.id] ?? 1);
  const total = list.reduce((sum, e) => sum + weightOf(e), 0);
  if (total <= 0) return list[Math.floor(Math.random() * list.length)];
  let roll = Math.random() * total;
  return list.find((e) => (roll -= weightOf(e)) < 0) ?? list[list.length - 1];
}

export const TowerManager = {
  startNewRun(heroId, heroName, biomeOrderMode) {
    clearCurrentRun();
    gameState.biomeOrder = buildBiomeOrder(biomeOrderMode);
    gameState.tower = { currentFloor: -1, deepestFloor: -1, waveIndex: 1, waveTotal: 1, runMods: {} };
    gameState.hero = createHeroInstance(heroId, heroName);
    gameState.lastDeath = null;
    saveProgress({ lastDeath: null });
    this._saveRun();
    eventBus.emit('run:start', { hero: gameState.hero, floor: -1, biomeOrder: gameState.biomeOrder });
    return gameState;
  },

  resumeSavedRun() {
    const run = loadSave()?.currentRun;
    if (!run?.hero) return false;
    gameState.hero = run.hero;
    gameState.tower = { ...run.tower };
    gameState.tower.runMods = gameState.tower.runMods || {};
    gameState.biomeOrder = run.biomeOrder;
    gameState.lastDeath = null;
    return true;
  },

  getEnemyPoolForFloor(floor, { elitesOnMilestone = true } = {}) {
    const abs = Math.abs(floor);
    // Trava rígida: -1 a -9 só exclusivos das Ruínas; do -10 em diante, nunca eles
    const isRuins = abs <= RUINS_LAST_FLOOR;
    const allowed = ALL_ENEMIES.filter((e) => Boolean(e.exclusiveBiomes?.includes(RUINS_ID)) === isRuins);
    let pool = allowed.filter((e) => fitsFloor(e, abs));
    if (elitesOnMilestone && abs % 10 === 0) {
      const elites = pool.filter((e) => ELITES.includes(e.id));
      if (elites.length) pool = elites;
    }
    if (!pool.length) pool = allowed;

    const info = getBiomeInfoForFloor(floor, gameState.biomeOrder);
    const biome = info?.biome ?? BIOMES[info?.biomeId] ?? info;
    const weights = biome?.weights ?? biome?.enemyWeights;
    return weightedPick(pool, weights);
  },

  createEnemyInstance(template, floor, { boss } = {}) {
    const abs = Math.abs(floor);
    const d = GAME_CONFIG.difficulty;
    const isThrone = abs === FINAL_FLOOR;
    const isMilestone = boss ?? (abs > 0 && abs % 10 === 0);
    const cycle = gameState.tower?.loopCycle ?? 1;
    const cycleMult = cycle > 1 ? 1 + (cycle - 1) * d.cycleStep : 1;
    const late = (start, slope) => Math.max(0, abs - start) * slope;
    const bonus = !isMilestone ? { hp: 0, dmg: 0, prot: 0, crit: 0 }
      : isThrone ? { hp: 0.8, dmg: 0.35, prot: 15, crit: 12 }
      : { hp: 0.45, dmg: 0.2, prot: 8, crit: 8 };
    const hpMult = (1 + abs * d.hpPerFloor + late(d.hpLateStart, d.hpLateSlope)) * cycleMult * (1 + bonus.hp);
    const dmgMult = (1 + abs * d.dmgPerFloor + late(d.dmgLateStart, d.dmgLateSlope)) * cycleMult * (1 + bonus.dmg);
    const scaleDmg = (v) => Math.max(1, Math.round(v * dmgMult));

    const enemy = structuredClone(template);
    enemy.maxHp = Math.round((template.maxHp ?? template.hp) * hpMult);
    enemy.hp = enemy.maxHp;

    for (const key of ['dmg', 'damage', 'dmgRange']) {
      const value = template[key];
      if (typeof value === 'number') enemy[key] = scaleDmg(value);
      else if (Array.isArray(value)) enemy[key] = value.map(scaleDmg);
      else if (value) {
        enemy[key] = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scaleDmg(v)]));
      }
    }

    const grow = (key, every, extra = 0, cap = Infinity) => {
      enemy[key] = Math.min(cap, (template[key] ?? 0) + Math.floor(abs / every) + extra);
    };
    grow('prot', d.protEveryFloors, bonus.prot, d.protCap);
    grow('dodge', d.dodgeEveryFloors, 0, d.dodgeCap);
    grow('acc', d.accEveryFloors);
    grow('crit', d.critEveryFloors, bonus.crit, d.critCap);
    grow('spd', d.spdEveryFloors);

    enemy.floor = -abs;
    enemy.isMilestone = isMilestone;
    if (isMilestone) enemy.title = isThrone ? 'O Guardião do Trono' : `Guardião do Andar -${abs}`;
    return enemy;
  },

  // Fila de ids do andar; em marcos o Guardião é o último
  _buildWaveQueue(floor) {
    const abs = Math.abs(floor);
    const rules = GAME_CONFIG.wavesByFloor;
    const [min, max] = (rules.find((r) => abs <= r.upTo) ?? rules[rules.length - 1]).range;
    const total = min + Math.floor(Math.random() * (max - min + 1));
    return Array.from({ length: total }, (_, i) => {
      const isBossSlot = abs % 10 === 0 && i === total - 1;
      return this.getEnemyPoolForFloor(floor, { elitesOnMilestone: isBossSlot }).id;
    });
  },

  _currentWaveEnemy() {
    const { currentFloor, waveQueue, waveIndex, waveTotal } = gameState.tower;
    const id = waveQueue[waveIndex - 1];
    const template = ALL_ENEMIES.find((e) => e.id === id);
    const boss = Math.abs(currentFloor) % 10 === 0 && waveIndex === waveTotal;
    return this.createEnemyInstance(template, currentFloor, { boss });
  },

  prepareCurrentFloor() {
    const tower = gameState.tower;
    const floor = tower.currentFloor;
    const biomeInfo = getBiomeInfoForFloor(floor, gameState.biomeOrder);
    // run retomada no mesmo andar mantém a fila e a onda
    if (tower.waveFloor !== floor || !tower.waveQueue?.length) {
      tower.waveQueue = this._buildWaveQueue(floor);
      tower.waveFloor = floor;
      tower.waveIndex = 1;
    }
    tower.waveTotal = tower.waveQueue.length;
    const enemy = this._currentWaveEnemy();
    // andares são negativos: o mais fundo é o menor valor
    tower.deepestFloor = Math.min(tower.deepestFloor ?? floor, floor);
    const best = Math.abs(loadSave()?.deepestFloor ?? 0);
    if (Math.abs(floor) > best) saveProgress({ deepestFloor: floor });
    this._saveRun();
    return { floor, biomeInfo, enemy };
  },

  hasMoreEnemiesInFloor() {
    const { waveIndex = 1, waveTotal = 1 } = gameState.tower;
    return waveIndex < waveTotal;
  },

  // Mesmo andar, sem cura
  nextEnemyInFloor() {
    if (!this.hasMoreEnemiesInFloor()) return null;
    gameState.tower.waveIndex += 1;
    this._saveRun();
    return this._currentWaveEnemy();
  },

  recoverAfterVictory() {
    const hero = gameState.hero;
    const before = hero.hp;
    // treeExtras vem em pontos percentuais
    const pct = GAME_CONFIG.combat.postCombatHealPct + (hero.treeExtras?.healPctBonus ?? 0) / 100;
    const relicHeal = Math.max(0, 1 + getEquipmentExtras(hero).healPctBonus / 100);
    const lawHeal = getLawMods(gameState.tower.currentFloor, gameState.biomeOrder).healMult ?? 1;
    hero.hp = Math.min(hero.maxHp, before + Math.round(hero.maxHp * pct * relicHeal * lawHeal * getRunMods().healMult));
    this._saveRun();
    return hero.hp - before;
  },

  applyMilestoneBoon() {
    const abs = Math.abs(gameState.tower.currentFloor);
    if (abs % 10 !== 0 || abs >= FINAL_FLOOR) return false;
    const hero = gameState.hero;
    const { milestoneHpBonus: hpUp, milestoneDmgBonus: dmgUp, milestoneHealPct } = GAME_CONFIG.progression;
    const lawHeal = getLawMods(abs, gameState.biomeOrder).healMult ?? 1;
    hero.maxHp += hpUp;
    hero.hp = Math.min(hero.maxHp, hero.hp + hpUp
      + Math.round(hero.maxHp * milestoneHealPct * lawHeal * getRunMods().healMult * Math.max(0, 1 + getEquipmentExtras(hero).healPctBonus / 100)));
    if (typeof hero.base === 'number') hero.base += dmgUp;
    else if (hero.base?.dmg != null) hero.base.dmg += dmgUp;
    const range = hero.dmgRange ?? hero.base?.dmgRange;
    if (Array.isArray(range)) range.forEach((v, i) => { range[i] = v + dmgUp; });
    else if (range) Object.keys(range).forEach((k) => { range[k] += dmgUp; });
    this._saveRun();
    return true;
  },

  // Parte do pacto que mexe no herói/torre; pontos de árvore ficam no main
  applyCampfirePact(pact, { save = true } = {}) {
    const { hero, tower } = gameState;
    const { fx = {}, mods } = pact;
    addRunMods(mods);
    if (fx.maxHpPct) hero.maxHp = Math.max(1, Math.round(hero.maxHp * (1 + fx.maxHpPct)));
    if (fx.maxHp) {
      hero.maxHp += fx.maxHp;
      hero.hp += fx.maxHp;
    }
    if (fx.healPct) hero.hp += Math.round(hero.maxHp * fx.healPct * getRunMods().healMult);
    if (fx.hpCurrentPct) hero.hp = Math.round(hero.hp * (1 + fx.hpCurrentPct));
    hero.hp = Math.max(1, Math.min(hero.maxHp, hero.hp));
    if (fx.lightSet !== undefined) tower.light = fx.lightSet;
    if (fx.charges) tower.torchCharges = Math.min(3, (tower.torchCharges ?? 0) + fx.charges);
    if (fx.resourceSet !== undefined) hero.stats.recurso = fx.resourceSet;
    if (save) this._saveRun();
  },

  advanceToNextFloor() {
    if (Math.abs(gameState.tower.currentFloor) >= FINAL_FLOOR) {
      clearCurrentRun();
      return 'victory';
    }
    Object.assign(gameState.tower, {
      currentFloor: gameState.tower.currentFloor - 1,
      waveFloor: null, waveQueue: null, waveIndex: 1, waveTotal: 1,
    });
    this._saveRun();
    return 'next';
  },

  _saveRun() {
    saveCurrentRun({
      hero: gameState.hero,
      tower: gameState.tower,
      biomeOrder: gameState.biomeOrder,
    });
  },
};
