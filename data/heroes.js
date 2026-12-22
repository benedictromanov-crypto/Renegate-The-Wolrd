// Heróis jogáveis
import { ASSETS } from '../config/assetsManifest.js';

export const HEROES = {
  guerreiro_bastardo: {
    id: 'guerreiro_bastardo',
    name: 'Guerreiro Bastardo',
    // acc é um bônus somado ao accBase da habilidade
    stats: { hp: 40, maxHp: 40, recurso: 0, acc: 0, crit: 0, dmg: 6, dmgRange: [5, 7], dodge: 0, prot: 0, spd: 5 },
    skills: ['perfurar'],
    sprites: {
      portrait: ASSETS.hero.portrait,
      idle: ASSETS.hero.idle,
      attack_perfurar: ASSETS.skills.bastard_skill_perfurar,
    },
  },
  // v2: exemplo de segundo herói
  // nobre_exilado: { id: 'nobre_exilado', name: 'Nobre Exilado', stats: { ... }, skills: ['...'], sprites: { ... } },
};
