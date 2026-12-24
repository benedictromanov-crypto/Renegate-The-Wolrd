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

// Saves antigos podem não ter os 3 slots
export function ensureEquipment(hero) {
  if (hero) hero.equipment = hero.equipment || { weapon: null, armor: null, ring: null };
  return hero;
}
