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
  for (const [key, [min, max]] of Object.entries(LIMITS)) stats[key] = Math.min(max, Math.max(min, stats[key]));

  stats.maxHp = Math.max(MIN_MAX_HP, entity?.maxHp ?? stats.maxHp ?? MIN_MAX_HP);
  const range = entity?.dmgRange ?? stats.dmgRange;
  if (range) {
    const mult = 1 + (mods.dmgPct ?? 0) / 100;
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

export const statusManager = {
  addResource,
  spendResource,
  applyBuff,
  getEffectiveStats,
  tickEffects,
  clearCombatEffects,
};
