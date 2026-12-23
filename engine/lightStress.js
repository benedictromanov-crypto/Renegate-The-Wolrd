// Tocha dinâmica e Estresse/Resolução (regras puras; a UI só lê daqui)
import { GAME_CONFIG } from '../config/gameConfig.js';
import { gameState } from './gameState.js';

const lightOn = () => Boolean(GAME_CONFIG.features?.enableLightMechanics);
const stressOn = () => Boolean(GAME_CONFIG.features?.enableStress);
const clamp = (lo, hi, v) => Math.min(hi, Math.max(lo, v));
const pick = (list) => list[Math.floor(Math.random() * list.length)];

const NO_TIER = { name: '', heroDodge: 0, heroCrit: 0, enemyDmg: 0, enemyAcc: 0, treeBonus: 0, stress: 0, dark: 0 };
const TIERS = [
  { min: 76, name: 'Radiante', heroDodge: 5, dark: 0 },
  { min: 51, name: 'Tênue', heroCrit: 4, dark: 0.25 },
  { min: 26, name: 'Sombria', heroCrit: 8, enemyDmg: 0.10, stress: 2, dark: 0.45 },
  { min: 1, name: 'Escura', heroCrit: 15, enemyDmg: 0.20, enemyAcc: 8, treeBonus: 0.25, stress: 4, dark: 0.65 },
  { min: 0, name: 'BREU TOTAL', heroCrit: 22, enemyDmg: 0.35, enemyAcc: 12, treeBonus: 0.40, stress: 6, dark: 0.85 },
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
  gameState.tower.light = Math.max(0, getLight() - GAME_CONFIG.torch.drainPerEnemy);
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

const AFFLICTIONS = [
  {
    name: 'Paranóico', quote: 'Eles estão nas paredes. TODOS eles.',
    mods: { acc: -10, dodge: -5 },
    lines: ['Quem está atrás de mim?!', 'Você ouviu? Eles sussurram meu nome.', 'Não confio nem na minha sombra.'],
  },
  {
    name: 'Irracional', quote: 'Nada disso importa! Nada!',
    mods: { dmgPct: -0.20, crit: -5 },
    lines: ['Os degraus sobem para baixo!', 'Minha espada ri de mim.', 'Hahaha... quantos dedos eu tenho?'],
  },
  {
    name: 'Masoquista', quote: 'Mais... eu mereço cada ferida.',
    mods: { prot: -10, takenPct: 0.15 },
    lines: ['Bata de novo. Com vontade.', 'A dor é a única verdade.', 'Meu sangue pertence a este abismo.'],
  },
];

const VIRTUES = [
  { name: 'Destemido', quote: 'Que o abismo tema a mim!', mods: { dmgPct: 0.25, prot: 10 } },
  { name: 'Focado', quote: 'Um golpe. Um alvo. Silêncio.', mods: { acc: 12, crit: 12 } },
  { name: 'Resoluto', quote: 'Não hoje. Não aqui.', mods: { prot: 15, dodge: 8, stressPct: -0.5 } },
];

export const resolveMods = (hero) => (stressOn() ? hero?.resolveState?.mods ?? {} : {});

export function initStress(hero) {
  if (!hero) return;
  hero.stress = hero.stress ?? 0;
  hero.resolveState = hero.resolveState ?? null;
}

export function enemyStress(enemy, crit) {
  const id = String(enemy?.id ?? '');
  let amount = 6 + (crit ? 10 : 0) + getLightTier().stress;
  if (id.includes('espectro')) amount += 6;
  if (id.includes('tecela_mortalha') || id.includes('turibulo_ruinas')) amount += 5;
  if (enemy?.isMilestone) amount += 4;
  return amount;
}

// Retorna o novo estado de resolução quando a barra estoura, senão null
export function addStress(hero, amount) {
  if (!stressOn() || !hero || !amount) return null;
  initStress(hero);
  const { max, virtueChance } = GAME_CONFIG.stress;
  const scaled = amount > 0 ? Math.round(amount * (1 + (resolveMods(hero).stressPct ?? 0))) : amount;
  hero.stress = clamp(0, max, hero.stress + scaled);
  // aflição já ativa não é sorteada de novo
  if (hero.stress < max || hero.resolveState?.type === 'affliction') return null;

  const type = Math.random() < virtueChance ? 'virtue' : 'affliction';
  const { name, quote, mods } = pick(type === 'virtue' ? VIRTUES : AFFLICTIONS);
  hero.resolveState = { type, name, quote, mods: { ...mods } };
  if (type === 'virtue') hero.stress = 45;
  return hero.resolveState;
}

export function insaneLine(hero) {
  if (!stressOn() || hero?.resolveState?.type !== 'affliction' || Math.random() >= 0.25) return null;
  const entry = AFFLICTIONS.find((a) => a.name === hero.resolveState.name);
  return entry ? `${hero.name}: "${pick(entry.lines)}"` : null;
}
