import { GAME_CONFIG } from '../config/gameConfig.js';
import { eventBus } from './eventBus.js';

const LIMITS = { spd: [1, Infinity], prot: [0, 85], dodge: [0, 80], crit: [0, 95] };
const COMBAT_KEYS = ['acc', 'crit', 'dodge', 'prot', 'spd'];
const EXTRA_KEYS = ['healPctBonus', 'lightDrainExtra', 'resourceGainBonus', 'armorPiercingBonus'];
const MIN_MAX_HP = 10;

const maxResource = () => GAME_CONFIG.combat?.maxResource ?? 100;

const notify = (entity) => eventBus.emit('state:changed', { entity });

function setResource(entity, value) {
  if (!entity?.stats || !Number.isFinite(value)) return 0;
  entity.stats.recurso = Math.min(maxResource(), Math.max(0, value));
  notify(entity);
  return entity.stats.recurso;
}

function relicMods(entity) {
  const total = {};
  for (const item of Object.values(entity?.equipment ?? {})) {
    for (const [key, value] of Object.entries(item?.mods ?? {})) total[key] = (total[key] ?? 0) + value;
  }
  return total;
}

export function getEquipmentExtras(hero) {
  const mods = relicMods(hero);
  return Object.fromEntries(EXTRA_KEYS.map((key) => [key, mods[key] ?? 0]));
}

// HP Máx é gravado no herói (o resto é calculado na leitura); relicHpDelta permite desfazer
export function applyEquipChange(hero, relic) {
  if (!hero || !relic?.slot) return hero;
  hero.equipment ??= { weapon: null, armor: null, ring: null };
  const base = (hero.maxHp ?? hero.stats.maxHp) - (hero.relicHpDelta ?? 0);
  hero.equipment[relic.slot] = structuredClone(relic);
  hero.maxHp = Math.max(MIN_MAX_HP, base + (relicMods(hero).maxHp ?? 0));
  hero.relicHpDelta = hero.maxHp - base;
  hero.hp = Math.max(1, Math.min(hero.maxHp, hero.hp ?? hero.stats.hp));
  notify(hero);
  return hero;
}

function addResource(entity, amount) {
  const bonus = amount > 0 ? getEquipmentExtras(entity).resourceGainBonus : 0;
  return setResource(entity, (entity?.stats?.recurso ?? 0) + amount + bonus);
}

function spendResource(entity, amount) {
  return setResource(entity, (entity?.stats?.recurso ?? 0) - amount);
}

function applyBuff(entity, { id, name, icon, turns, modifiers = {} } = {}) {
  if (!entity || !id || !(turns > 0)) return null;
  entity.statusEffects ??= [];
  const buff = { id, name, icon, turns, modifiers: { ...modifiers }, justApplied: true };
  const index = entity.statusEffects.findIndex((effect) => effect.id === id);
  if (index >= 0) entity.statusEffects[index] = buff;
  else entity.statusEffects.push(buff);
  notify(entity);
  return buff;
}

function getEffectiveStats(entity) {
  const stats = { ...entity?.stats };
  const mods = relicMods(entity);
  for (const key of COMBAT_KEYS) {
    const value = (entity?.[key] ?? stats[key] ?? 0) + (mods[key] ?? 0);
    stats[key] = value;
  }
  for (const effect of entity?.statusEffects ?? []) {
    for (const [key, value] of Object.entries(effect.modifiers ?? {})) {
      if (Number.isFinite(value)) stats[key] = (stats[key] ?? 0) + value;
    }
  }
  const atDoor = Boolean(entity?.deathsDoor) && (entity.hp ?? 0) <= 0;
  if (atDoor) stats.dodge -= GAME_CONFIG.deathsDoor.dodgePenalty;
  for (const [key, [min, max]] of Object.entries(LIMITS)) stats[key] = Math.min(max, Math.max(min, stats[key]));

  stats.maxHp = Math.max(MIN_MAX_HP, entity?.maxHp ?? stats.maxHp ?? MIN_MAX_HP);
  const range = entity?.dmgRange ?? stats.dmgRange;
  if (range) {
    const door = atDoor ? 1 - GAME_CONFIG.deathsDoor.dmgPenaltyPct / 100 : 1;
    const mult = (1 + (mods.dmgPct ?? 0) / 100) * door;
    stats.dmgRange = range.map((v) => Math.max(1, Math.round((v + (mods.dmg ?? 0)) * mult)));
  }
  return stats;
}

function tickEffects(entity) {
  if (!entity?.statusEffects?.length) return;
  entity.statusEffects = entity.statusEffects.filter((effect) => {
    if (effect.justApplied) {
      effect.justApplied = false;
      return true;
    }
    effect.turns -= 1;
    return effect.turns > 0;
  });
  notify(entity);
}

// stats.recurso não é tocado: persiste entre andares
function clearCombatEffects(entity) {
  if (!entity) return;
  entity.statusEffects = (entity.statusEffects ?? []).filter((effect) => effect.permanent);
  notify(entity);
}

const DOT_STACK_CAP = 3;

// Mesmo tipo: acumula o dano (teto de 3 aplicações) e renova a duração
function applyDoT(entity, { type, dmgPerTurn, turns } = {}) {
  if (!entity || !['bleed', 'blight'].includes(type) || !(dmgPerTurn > 0) || !(turns > 0)) return null;
  entity.dots ??= [];
  let dot = entity.dots.find((d) => d.type === type);
  if (dot) {
    dot.dmgPerTurn = Math.min(dmgPerTurn * DOT_STACK_CAP, dot.dmgPerTurn + dmgPerTurn);
    dot.turns = Math.max(dot.turns, turns);
  } else {
    dot = { type, dmgPerTurn, turns };
    entity.dots.push(dot);
  }
  notify(entity);
  return dot;
}

// Consome um turno de cada DoT; quem chama aplica o dano
function processTurnStartDoTs(entity) {
  const entries = (entity?.dots ?? []).map((d) => ({ type: d.type, dmg: d.dmgPerTurn }));
  const totalDmg = entries.reduce((sum, e) => sum + e.dmg, 0);
  if (entries.length) {
    for (const dot of entity.dots) dot.turns -= 1;
    entity.dots = entity.dots.filter((d) => d.turns > 0);
    notify(entity);
  }
  return { totalDmg, entries };
}

function detonateAllDoTs(entity) {
  const total = (entity?.dots ?? []).reduce((sum, d) => sum + d.dmgPerTurn * d.turns, 0);
  if (entity) {
    entity.dots = [];
    notify(entity);
  }
  return total;
}

// Qualquer cura (HP acima de 0) tira o herói da Porta da Morte
function syncDeathsDoor(hero) {
  if (hero?.deathsDoor && (hero.hp ?? 0) > 0) {
    hero.deathsDoor = false;
    notify(hero);
  }
  return Boolean(hero?.deathsDoor);
}

export const statusManager = {
  applyDoT,
  processTurnStartDoTs,
  detonateAllDoTs,
  syncDeathsDoor,
  addResource,
  spendResource,
  applyBuff,
  getEffectiveStats,
  tickEffects,
  clearCombatEffects,
};
