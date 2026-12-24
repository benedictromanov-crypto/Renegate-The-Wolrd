// Tocha dinâmica (regras puras; a UI só lê daqui)
import { GAME_CONFIG } from '../config/gameConfig.js';
import { gameState } from './gameState.js';
import { getEquipmentExtras } from './statusManager.js';

const lightOn = () => Boolean(GAME_CONFIG.features?.enableLightMechanics);

const NO_TIER = { name: '', heroDodge: 0, heroCrit: 0, enemyDmg: 0, enemyAcc: 0, treeBonus: 0, dark: 0 };
const TIERS = [
  { min: 76, name: 'Radiante', heroDodge: 5, dark: 0 },
  { min: 51, name: 'Tênue', heroCrit: 4, dark: 0.25 },
  { min: 26, name: 'Sombria', heroCrit: 8, enemyDmg: 0.10, dark: 0.45 },
  { min: 1, name: 'Escura', heroCrit: 15, enemyDmg: 0.20, enemyAcc: 8, treeBonus: 0.25, dark: 0.65 },
  { min: 0, name: 'BREU TOTAL', heroCrit: 22, enemyDmg: 0.35, enemyAcc: 12, treeBonus: 0.40, dark: 0.85 },
];

export const getLight = () => gameState.tower?.light ?? GAME_CONFIG.torch.startLight;
export const getCharges = () => gameState.tower?.torchCharges ?? GAME_CONFIG.torch.maxCharges;

export function getLightTier() {
  if (!lightOn()) return NO_TIER;
  const light = getLight();
  return { ...NO_TIER, ...TIERS.find((tier) => light >= tier.min) };
}

export function resetTorch() {
  if (!gameState.tower) return;
  gameState.tower.light = GAME_CONFIG.torch.startLight;
  gameState.tower.torchCharges = GAME_CONFIG.torch.maxCharges;
}

export function drainTorch() {
  if (!lightOn() || !gameState.tower) return;
  gameState.tower.light = Math.max(0, getLight() - GAME_CONFIG.torch.drainPerEnemy
    - getEquipmentExtras(gameState.hero).lightDrainExtra);
}

export function useTorch() {
  if (!lightOn() || !gameState.tower || getCharges() <= 0 || getLight() >= 100) return false;
  gameState.tower.torchCharges = getCharges() - 1;
  gameState.tower.light = Math.min(100, getLight() + GAME_CONFIG.torch.restoreAmount);
  return true;
}

// marcos -10..-90 devolvem 1 carga
export function rewardTorchCharge(floor) {
  const depth = Math.abs(floor);
  if (!lightOn() || !gameState.tower || depth % 10 !== 0 || depth < 10 || depth > 90) return;
  gameState.tower.torchCharges = Math.min(GAME_CONFIG.torch.maxCharges, getCharges() + 1);
}

// arredonda para cima para o bônus valer também em prêmios pequenos
export const scaleTreePoints = (points) => Math.ceil(points * (1 + getLightTier().treeBonus) - 1e-9);
