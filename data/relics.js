// Relíquias amaldiçoadas: buff forte + maldição
const relic = (id, slot, rarity, name, mods, buffs, curses) =>
  Object.freeze({ id, slot, rarity, name, mods, buffs, curses });

export const RELICS = Object.freeze([
  relic('lamina_enferrujada', 'weapon', 'common', 'Lâmina Enferrujada',
    { dmg: 3, crit: 5, maxHp: -6 }, ['+3 DMG', '+5 CRIT'], ['-6 HP Máx']),
  relic('estilete_osso', 'weapon', 'common', 'Estilete de Osso',
    { armorPiercingBonus: 12, crit: 4, prot: -8 }, ['+12 Perfuração', '+4 CRIT'], ['-8 PROT']),
  relic('adaga_fome', 'weapon', 'cursed', 'Adaga da Fome',
    { dmgPct: 25, healPctBonus: -10 }, ['+25% DMG'], ['-10% Cura']),
  relic('lanca_guardiao', 'weapon', 'boss', 'Lança do Guardião',
    { dmgPct: 35, crit: 10, prot: -10, dodge: -4 }, ['+35% DMG', '+10 CRIT'], ['-10 PROT', '-4 DODGE']),
  relic('coracao_chumbo', 'armor', 'common', 'Coração de Chumbo',
    { prot: 18, spd: -3 }, ['+18 PROT'], ['-3 SPD']),
  relic('manto_cinza', 'armor', 'common', 'Manto de Cinza',
    { dodge: 14, maxHp: 10, dmg: -2 }, ['+14 DODGE', '+10 HP Máx'], ['-2 DMG']),
  relic('couraca_manchada', 'armor', 'cursed', 'Couraça Manchada',
    { maxHp: 22, prot: 10, lightDrainExtra: 3 }, ['+22 HP Máx', '+10 PROT'], ['+3 drenagem de Luz']),
  relic('egide_partida', 'armor', 'boss', 'Égide Partida',
    { prot: 30, maxHp: 20, spd: -4, crit: -6 }, ['+30 PROT', '+20 HP Máx'], ['-4 SPD', '-6% CRIT']),
  relic('anel_teia_seca', 'ring', 'common', 'Anel da Teia Seca',
    { dodge: 12, resourceGainBonus: 10, maxHp: -8 }, ['+12 DODGE', '+10 Recurso ganho'], ['-8 HP Máx']),
  relic('selo_ferro', 'ring', 'common', 'Selo de Ferro',
    { acc: 8, spd: 4, prot: -6 }, ['+8 ACC', '+4 SPD'], ['-6 PROT']),
  relic('olho_eclipse', 'ring', 'cursed', 'Olho do Eclipse',
    { crit: 12, resourceGainBonus: 15, lightDrainExtra: 2 }, ['+12 CRIT', '+15 Recurso ganho'], ['+2 drenagem de Luz']),
  relic('coroa_estilhacada', 'ring', 'boss', 'Coroa Estilhaçada',
    { dmgPct: 20, crit: 12, spd: 5, maxHp: -12, prot: -10 }, ['+20% DMG', '+12 CRIT', '+5 SPD'], ['-12 HP Máx', '-10 PROT']),
]);

const DROP_CHANCE = 0.22;
const BOSS_CHANCE = 0.5;

// Guardiões garantem drop; relíquias boss só saem deles
export function rollRelicDrop(floor, isMilestone, equipment = {}) {
  if (Math.abs(floor) >= 100 || (!isMilestone && Math.random() >= DROP_CHANCE)) return null;
  const owned = new Set(Object.values(equipment).map((item) => item?.id));
  const free = RELICS.filter((item) => !owned.has(item.id));
  const boss = free.filter((item) => item.rarity === 'boss');
  const normal = free.filter((item) => item.rarity !== 'boss');
  const pool = isMilestone && boss.length && Math.random() < BOSS_CHANCE ? boss : normal;
  return structuredClone(pool[Math.floor(Math.random() * pool.length)] ?? null);
}
