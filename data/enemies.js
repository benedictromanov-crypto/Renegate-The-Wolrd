// Inimigos ativos do Abyssal Tower
import { ASSETS } from '../config/assetsManifest.js';

// Escala por andar absoluto (hp e dano em fração; tetos de esquiva e proteção em %)
const enemy = (data) => ({
  sprites: ASSETS.enemies[data.id],
  deathImage: ASSETS.deaths[data.id],
  scale: { hpPerFloor: 0.014, dmgPerFloor: 0.010, dodgeCap: 35, protCap: 50 },
  ...data,
});

export const ENEMIES = {
  gargula_pilar: enemy({
    id: 'gargula_pilar', name: 'Gárgula do Pilar Vivo', minAbsFloor: 1, maxAbsFloor: 9, exclusiveBiomes: ['b01_ruinas'],
    hp: 22, dmgRange: [3, 5], acc: 0, crit: 3, dodge: 0, prot: 15, spd: 2,
    skills: ['gargula_vault_breaker'],
  }),
  turiferario_ruinas: enemy({
    id: 'turiferario_ruinas', name: 'Turiferário das Ruínas', minAbsFloor: 1, maxAbsFloor: 9, exclusiveBiomes: ['b01_ruinas'],
    hp: 18, dmgRange: [4, 6], acc: 0, crit: 5, dodge: 5, prot: 0, spd: 4,
    skills: ['turiferario_ashen_flare'],
  }),
  tecela_mortalha: enemy({
    id: 'tecela_mortalha', name: 'Tecelã de Mortalhas', minAbsFloor: 1, maxAbsFloor: 9, exclusiveBiomes: ['b01_ruinas'],
    hp: 14, dmgRange: [3, 6], acc: 2, crit: 7, dodge: 12, prot: 0, spd: 6,
    skills: ['tecela_crimson_volley'],
  }),
  slime: enemy({
    id: 'slime', name: 'Slime Ácido', minAbsFloor: 10, maxAbsFloor: 100,
    hp: 16, dmgRange: [3, 5], acc: 0, crit: 3, dodge: 0, prot: 10, spd: 2,
    skills: ['slime_acid'],
  }),
  morto_vivo: enemy({
    id: 'morto_vivo', name: 'Morto-vivo', minAbsFloor: 10, maxAbsFloor: 100,
    hp: 20, dmgRange: [4, 6], acc: 0, crit: 5, dodge: 5, prot: 0, spd: 4,
    skills: ['morto_vivo_claw'],
  }),
  esqueleto: enemy({
    id: 'esqueleto', name: 'Esqueleto', minAbsFloor: 10, maxAbsFloor: 100,
    hp: 24, dmgRange: [4, 7], acc: 2, crit: 6, dodge: 8, prot: 15, spd: 5,
    skills: ['esqueleto_slash'],
  }),
  espectro: enemy({
    id: 'espectro', name: 'Espectro', minAbsFloor: 10, maxAbsFloor: 100,
    hp: 18, dmgRange: [5, 8], acc: 5, crit: 10, dodge: 18, prot: 0, spd: 7,
    skills: ['espectro_drain'],
  }),
  armadura_viva: enemy({
    id: 'armadura_viva', name: 'Armadura Viva', minAbsFloor: 10, maxAbsFloor: 100,
    hp: 34, dmgRange: [5, 8], acc: 0, crit: 5, dodge: 0, prot: 25, spd: 3,
    skills: ['armadura_slam'],
  }),
  // Modelo do inimigo #6 (antes, criar assets no manifesto, a skill 'mago_bolt' e as frases):
  // mago_abissal: enemy({ id: 'mago_abissal', name: 'Mago Abissal', minAbsFloor: 15, maxAbsFloor: 100, hp: 22, dmgRange: [6, 9], acc: 5, crit: 8, dodge: 10, prot: 0, spd: 6, skills: ['mago_bolt'] }),
};
