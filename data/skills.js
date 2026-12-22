// Habilidades do herói e dos inimigos
import { ASSETS } from '../config/assetsManifest.js';

const enemySkill = (data) => ({
  owner: 'enemy',
  armorPiercing: 0,
  animKey: 'attack',
  strikeFrame: 15,
  effects: [],
  bleed: null,
  blight: null,
  stun: null,
  stressDmg: 0,
  resourceCost: 0,
  cooldown: 0,
  ...data,
});

export const SKILLS = {
  perfurar: {
    id: 'perfurar',
    owner: 'hero',
    name: 'Perfurar',
    description: 'Estocada horizontal com avanço, golpe perfurante e recuo.',
    icon: ASSETS.skills.perfurar_escudo,
    altIcon: ASSETS.skills.perfurar_armadura,
    accBase: 92,
    dmgMod: 0,
    critBonus: 8,
    armorPiercing: 0.25,
    animKey: 'attack_perfurar',
    vfxKey: 'vfx_perfurar_hit',
    lungePx: 55,
    strikeFrame: 15,
    sfx: 'swordThrust',
    effects: [],
    bleed: null,
    blight: null,
    stun: null,
    stressDmg: 0,
    resourceCost: 0,
    cooldown: 0,
  },
  slime_acid: enemySkill({ id: 'slime_acid', name: 'Cuspe Ácido', accBase: 85, dmgMod: 0, critBonus: 4, vfxColor: '#8ea842', lungePx: 45, vfxKey: 'vfx_slime_acid', sfx: 'slimeHit' }),
  morto_vivo_claw: enemySkill({ id: 'morto_vivo_claw', name: 'Garras Acorrentadas', accBase: 88, dmgMod: 0, critBonus: 6, vfxColor: '#8b1e1e', lungePx: 50, sfx: 'ghoulHit' }),
  espectro_drain: enemySkill({ id: 'espectro_drain', name: 'Toque Sombrio', accBase: 92, dmgMod: 0, critBonus: 10, armorPiercing: 0.2, vfxColor: '#9f8ad4', lungePx: 50, vfxKey: 'vfx_espectro_drain', sfx: 'wraithHit' }),
  esqueleto_slash: enemySkill({ id: 'esqueleto_slash', name: 'Corte Enferrujado', accBase: 88, dmgMod: 0, critBonus: 6, vfxColor: '#c7b299', lungePx: 55, sfx: 'skeletonHit' }),
  armadura_slam: enemySkill({ id: 'armadura_slam', name: 'Esmagamento de Ferro', accBase: 84, dmgMod: 0.1, critBonus: 5, vfxColor: '#d4a653', lungePx: 45, sfx: 'armorHit' }),
};
