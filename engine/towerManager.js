import { GAME_CONFIG } from '../config/gameConfig.js';
import { ENEMIES } from '../data/enemies.js';
import { BIOMES, buildBiomeOrder, getBiomeInfoForFloor } from '../data/biomes.js';
import { gameState, createHeroInstance } from './gameState.js';
import { eventBus } from './eventBus.js';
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
    gameState.tower = { currentFloor: -1, deepestFloor: -1 };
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
    gameState.biomeOrder = run.biomeOrder;
    gameState.lastDeath = null;
    return true;
  },

  getEnemyPoolForFloor(floor) {
    const abs = Math.abs(floor);
    // Trava rígida: -1 a -9 só exclusivos das Ruínas; do -10 em diante, nunca eles
    const isRuins = abs <= RUINS_LAST_FLOOR;
    const allowed = ALL_ENEMIES.filter((e) => Boolean(e.exclusiveBiomes?.includes(RUINS_ID)) === isRuins);
    let pool = allowed.filter((e) => fitsFloor(e, abs));
    if (abs % 10 === 0) {
      const elites = pool.filter((e) => ELITES.includes(e.id));
      if (elites.length) pool = elites;
    }
    if (!pool.length) pool = allowed;

    const info = getBiomeInfoForFloor(floor, gameState.biomeOrder);
    const biome = info?.biome ?? BIOMES[info?.biomeId] ?? info;
    const weights = biome?.weights ?? biome?.enemyWeights;
    return weightedPick(pool, weights);
  },

  createEnemyInstance(template, floor) {
    const abs = Math.abs(floor);
    const scale = GAME_CONFIG.scale ?? GAME_CONFIG.tower?.scale ?? template.scale;
    const hpMult = 1 + abs * scale.hpPerFloor;
    const dmgMult = 1 + abs * scale.dmgPerFloor;
    const isThrone = abs === FINAL_FLOOR;
    const isMilestone = abs % 10 === 0 && abs > 0;
    const bossMult = isThrone ? 1.45 : isMilestone ? 1.2 : 1;
    const scaleDmg = (v) => Math.max(1, Math.round(v * dmgMult));

    const enemy = structuredClone(template);
    enemy.maxHp = Math.round((template.maxHp ?? template.hp) * hpMult * bossMult);
    enemy.hp = enemy.maxHp;

    for (const key of ['dmg', 'damage', 'dmgRange']) {
      const value = template[key];
      if (typeof value === 'number') enemy[key] = scaleDmg(value);
      else if (Array.isArray(value)) enemy[key] = value.map(scaleDmg);
      else if (value) {
        enemy[key] = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scaleDmg(v)]));
      }
    }

    const combat = GAME_CONFIG.combat ?? {};
    if (enemy.dodge != null) enemy.dodge = Math.min(enemy.dodge, combat.dodgeCap ?? GAME_CONFIG.dodgeCap ?? Infinity);
    if (enemy.prot != null) enemy.prot = Math.min(enemy.prot, combat.protCap ?? GAME_CONFIG.protCap ?? Infinity);

    enemy.floor = -abs;
    enemy.isMilestone = isMilestone;
    if (isMilestone) enemy.title = isThrone ? 'O Guardião do Trono' : `Guardião do Andar -${abs}`;
    return enemy;
  },

  prepareCurrentFloor() {
    const floor = gameState.tower.currentFloor;
    const biomeInfo = getBiomeInfoForFloor(floor, gameState.biomeOrder);
    const enemy = this.createEnemyInstance(this.getEnemyPoolForFloor(floor), floor);
    // andares são negativos: o mais fundo é o menor valor
    gameState.tower.deepestFloor = Math.min(gameState.tower.deepestFloor ?? floor, floor);
    const best = Math.abs(loadSave()?.deepestFloor ?? 0);
    if (Math.abs(floor) > best) saveProgress({ deepestFloor: floor });
    this._saveRun();
    return { floor, biomeInfo, enemy };
  },

  recoverAfterVictory() {
    const hero = gameState.hero;
    const before = hero.hp;
    hero.hp = Math.min(hero.maxHp, before + Math.round(hero.maxHp * GAME_CONFIG.combat.postCombatHealPct));
    this._saveRun();
    return hero.hp - before;
  },

  applyMilestoneBoon() {
    const abs = Math.abs(gameState.tower.currentFloor);
    if (abs % 10 !== 0 || abs >= FINAL_FLOOR) return false;
    const hero = gameState.hero;
    hero.maxHp += 6;
    // +6 do bônus e mais 35% do novo máximo
    hero.hp = Math.min(hero.maxHp, hero.hp + 6 + Math.round(hero.maxHp * 0.35));
    if (typeof hero.base === 'number') hero.base += 1;
    else if (hero.base?.dmg != null) hero.base.dmg += 1;
    const range = hero.dmgRange ?? hero.base?.dmgRange;
    if (Array.isArray(range)) range.forEach((v, i) => { range[i] = v + 1; });
    else if (range) Object.keys(range).forEach((k) => { range[k] += 1; });
    this._saveRun();
    return true;
  },

  advanceToNextFloor() {
    if (Math.abs(gameState.tower.currentFloor) >= FINAL_FLOOR) {
      clearCurrentRun();
      return 'victory';
    }
    gameState.tower.currentFloor -= 1;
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
