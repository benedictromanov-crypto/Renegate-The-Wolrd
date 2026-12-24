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
    enemyCritMultiplier: 1.75,
    postCombatHealPct: 0.12, // só ao limpar o andar inteiro
  },

  progression: {
    enableMilestoneBoon: true,
    milestoneEvery: 10,
    milestoneHealPct: 0.15,
    milestoneHpBonus: 5,
    milestoneDmgBonus: 1,
  },

  // Inimigos por andar: [mín, máx] até o andar |upTo|
  wavesByFloor: [
    { upTo: 3, range: [1, 2] },
    { upTo: 9, range: [2, 2] },
    { upTo: 20, range: [2, 3] },
    { upTo: 40, range: [3, 3] },
    { upTo: 70, range: [3, 4] },
    { upTo: 100, range: [4, 5] },
  ],

  difficulty: {
    hpPerFloor: 0.06075, hpLateStart: 15, hpLateSlope: 0.018,
    dmgPerFloor: 0.0384, dmgLateStart: 20, dmgLateSlope: 0.010,
    protEveryFloors: 5, protCap: 70,
    dodgeEveryFloors: 7, dodgeCap: 50,
    accEveryFloors: 8,
    critEveryFloors: 6, critCap: 45,
    spdEveryFloors: 18,
    cycleStep: 0.25, // HP/dano extra por ciclo acima do 1º
    enemyDoubleStrikeFloor: 15,
    enemyDoubleStrikeChance: 0.18,
    enemyDoubleStrikeDeepFloor: 60, // a partir daqui usa a chance funda
    enemyDoubleStrikeDeepChance: 0.30,
  },

  qte: {
    enabled: true,
    maxComboHits: 6,
    baseSpeed: 1.05, // barras por segundo
    speedMultPerHit: 1.28,
    baseGoodZone: 0.28, // fração da barra
    zoneDecayPerHit: 0.045,
    minGoodZone: 0.06,
    perfectFraction: 0.34,
    armDelayMs: 120,

    // Parry: dificuldade cresce a cada defesa seguida
    parryEnabled: true,
    parryBaseSpeed: 1.0,
    parrySpeedMultPerStreak: 1.24,
    parrySpeedMax: 2.9,
    parryBaseGoodZone: 0.26,
    parryZoneDecayPerStreak: 0.036,
    parryMinGoodZone: 0.06,
    parryPerfectFraction: 0.32,
    parryGoodDmgMult: 0.65,
    parryPerfectDmgMult: 0.35,
    parryCounterDmgMult: 0.45,
  },

  // Ganchos da v2
  features: {
    enableDeathsDoor: true,
    enableStress: false,
    enableLightMechanics: true,
  },

  deathsDoor: { resistBase: 0.65, resistDecayPerSurvive: 0.10, dmgPenaltyPct: 15, dodgePenalty: 10 },

  torch: { startLight: 100, drainPerEnemy: 7, maxCharges: 3, restoreAmount: 35 },

  imageFixes: {
    autoCleanWhiteBg: true,
    autoSliceTriptychs: true,
  },
};
