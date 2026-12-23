import { GAME_CONFIG } from '../config/gameConfig.js';
import { eventBus } from './eventBus.js';

const CAPS = { prot: 85, dodge: 80 };

const maxResource = () => GAME_CONFIG.combat?.maxResource ?? 100;

const notify = (entity) => eventBus.emit('state:changed', { entity });

function setResource(entity, value) {
  if (!entity?.stats || !Number.isFinite(value)) return 0;
  entity.stats.recurso = Math.min(maxResource(), Math.max(0, value));
  notify(entity);
  return entity.stats.recurso;
}

function addResource(entity, amount) {
  return setResource(entity, (entity?.stats?.recurso ?? 0) + amount);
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
  for (const effect of entity?.statusEffects ?? []) {
    for (const [key, value] of Object.entries(effect.modifiers ?? {})) {
      if (Number.isFinite(value)) stats[key] = (stats[key] ?? 0) + value;
    }
  }
  for (const [key, cap] of Object.entries(CAPS)) {
    if (key in stats) stats[key] = Math.min(cap, stats[key]);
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
