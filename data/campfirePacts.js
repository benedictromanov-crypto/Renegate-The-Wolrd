// Pactos da Fogueira Amaldiçoada (marcos -10 a -90)
export const CAMPFIRE_PACTS = [
  { id: 'chama_sanguinea', name: 'Chama Sanguínea', buff: 'Cura 50% HP e Luz = 100', curse: '-5% HP Máx',
    fx: { healPct: 0.5, lightSet: 100, maxHpPct: -0.05 } },
  { id: 'forja_ruina', name: 'Forja da Ruína', buff: '+20% DMG na run', curse: '-8 PROT',
    mods: { dmgMult: 0.2, flatProt: -8 } },
  { id: 'olho_acrobata', name: 'Olho do Acrobata', buff: '+10% zona QTE e +1 Combo Máx', curse: 'Inimigos +8% DMG',
    mods: { qteZonePct: 10, maxComboBonus: 1, enemyDmgMult: 0.08 } },
  { id: 'cinzas_tempo', name: 'Cinzas do Tempo', buff: '+25% Recurso ganho e Recurso = 100 agora', curse: '-10% Cura',
    mods: { resourceGainPct: 25, healMult: -0.1 }, fx: { resourceSet: 100 } },
  { id: 'sangue_pedra', name: 'Sangue de Pedra', buff: '+18 HP Máx e +10 PROT', curse: '-3 SPD',
    mods: { flatProt: 10, flatSpd: -3 }, fx: { maxHp: 18 } },
  { id: 'lamina_sombria', name: 'Lâmina Sombria', buff: '+12% CRIT e +10% Perfurar PROT', curse: '+2 drenagem de Luz',
    mods: { flatCrit: 12, armorPiercingBonus: 10, lightDrainMod: 2 } },
  { id: 'velas_oleo', name: 'Velas de Óleo', buff: '+2 Cargas de Tocha (máx. 3) e +2 Pontos da Copa', curse: null,
    fx: { charges: 2, depthPoints: 2 } },
  { id: 'oferenda_osso', name: 'Oferenda de Osso', buff: '+2 Pontos de Boss (Raízes)', curse: '-25% HP atual (mín. 1)',
    fx: { bossPoints: 2, hpCurrentPct: -0.25 } },
  { id: 'pacto_reflexo', name: 'Pacto do Reflexo', buff: '+15% Dano de Combo e +10 DODGE', curse: 'QTE 10% mais rápido',
    mods: { comboDmgPct: 15, flatDodge: 10, qteSpeedPct: 10 } },
];

export function rollCampfirePacts(count = 3) {
  const pool = [...CAMPFIRE_PACTS];
  const picks = [];
  while (picks.length < count && pool.length) {
    picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  return picks;
}
