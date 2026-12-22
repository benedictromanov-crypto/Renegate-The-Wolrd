// Configuração global do Abyssal Tower
export const GAME_CONFIG = {
  version: "1.0.0",
  floorStart: -1,
  floorFinal: -100,

  // "canonical" | "shuffle_middle" (Bioma 1 sempre no início e Bioma 10 sempre no fim)
  biomeOrderMode: "canonical",

  combat: {
    hitClamp: [5, 95], // chance de acerto mínima e máxima (%)
    critMultiplier: 1.5,
    speedDice: 4,
    postCombatHealPct: 0.25,
  },

  progression: {
    enableMilestoneBoon: true,
    milestoneEvery: 10,
    milestoneHpBonus: 6,
    milestoneDmgBonus: 1,
  },

  // Ganchos da v2, desligados na v1
  features: {
    enableDeathsDoor: false,
    enableStress: false,
    enableLightMechanics: false,
  },

  imageFixes: {
    autoCleanWhiteBg: true,
    autoSliceTriptychs: true,
  },
};
