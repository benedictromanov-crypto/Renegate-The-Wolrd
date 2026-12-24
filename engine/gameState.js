// Estado global da run
import { HEROES } from '../data/heroes.js';
import { GAME_CONFIG } from '../config/gameConfig.js';

const createTowerState = () => ({
  currentFloor: GAME_CONFIG.floorStart,
  deepestFloor: GAME_CONFIG.floorStart,
  kills: 0,
  turnsTotal: 0,
  light: 100,
  biomeOrder: [],
  boonsTaken: 0,
  critsLanded: 0,
  dodges: 0,
  runMods: {},
});

export const gameState = {
  screen: 'select',
  hero: null,
  tower: createTowerState(),
  combat: null,
  lastDeath: null,
};

export function createHeroInstance(heroId, customName) {
  const template = HEROES[heroId];
  if (!template) throw new Error(`Herói desconhecido: ${heroId}`);

  const hero = structuredClone(template);
  return {
    ...hero,
    name: customName?.trim() || hero.name,
    equipment: { weapon: null, armor: null, ring: null },
    statusEffects: [],
    deathsDoor: false,
  };
}

// Preserva lastDeath e a tela atual
export function resetRunState() {
  gameState.hero = null;
  gameState.tower = createTowerState();
  gameState.combat = null;
}

export function setScreen(name) {
  gameState.screen = name;
}

export function recordDeath(deathInfo) {
  gameState.lastDeath = structuredClone(deathInfo);
}

// Multiplicadores partem de 1; os demais somam a partir de 0
export function getRunMods() {
  gameState.tower.runMods = gameState.tower.runMods || {};
  return {
    dmgMult: 1, enemyDmgMult: 1, healMult: 1,
    resourceGainPct: 0, qteZonePct: 0, qteSpeedPct: 0, maxComboBonus: 0, comboDmgPct: 0,
    armorPiercingBonus: 0, lightDrainMod: 0, flatProt: 0, flatSpd: 0, flatCrit: 0, flatDodge: 0,
    ...gameState.tower.runMods,
  };
}

// Deltas acumulam na run
export function addRunMods(delta = {}) {
  const current = getRunMods();
  for (const [key, value] of Object.entries(delta)) {
    gameState.tower.runMods[key] = current[key] + value;
  }
}

// Saves antigos podem não ter os 3 slots
export function ensureEquipment(hero) {
  if (hero) hero.equipment = hero.equipment || { weapon: null, armor: null, ring: null };
  return hero;
}
