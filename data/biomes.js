// Os 10 biomas da torre: cada imagem é um tríptico (painéis a, b, c)
import { ASSETS } from '../config/assetsManifest.js';

const FLOORS_PER_BIOME = 10;
const TOTAL_FLOORS = 100;
const THRONE_FIRST_FLOOR = 98;

const biome = (id, name, weights, extra = {}) => ({
  id,
  name,
  file: ASSETS.biomes[id],
  weights,
  ...extra,
});

// Ordem canônica, do andar -1 ao -100
export const BIOMES = [
  biome('b01_ruinas', 'Criptas do Limiar', { gargula_pilar: 3, turiferario_ruinas: 3, tecela_mortalha: 4 }),
  biome('b02_esgotos', 'Esgotos da Peste', { slime: 5, morto_vivo: 4, esqueleto: 1 }),
  biome('b03_ossario', 'Ossário Silencioso', { esqueleto: 5, espectro: 3, morto_vivo: 2 }),
  biome('b04_floresta', 'Floresta Petrificada', { slime: 3, espectro: 3, morto_vivo: 3, esqueleto: 1 }),
  biome('b05_prisao', 'Prisão das Correntes', { morto_vivo: 4, esqueleto: 3, armadura_viva: 3 }),
  biome('b06_forjas', 'Forjas Abissais', { armadura_viva: 5, esqueleto: 3, espectro: 2 }),
  biome('b07_catedral', 'Catedral Submersa', { espectro: 4, esqueleto: 3, slime: 2, armadura_viva: 1 }),
  biome('b08_arquivo', 'Arquivo da Loucura', { espectro: 6, armadura_viva: 2, esqueleto: 2 }),
  biome('b09_carne', 'Carne da Torre', { morto_vivo: 4, slime: 4, armadura_viva: 2 }),
  biome('b10_coracao', 'O Coração Invertido', { armadura_viva: 5, espectro: 4, esqueleto: 1 }, {
    throneName: 'Trono do Abismo',
  }),
];

const BIOMES_BY_ID = Object.fromEntries(BIOMES.map((b) => [b.id, b]));

// mode: 'canonical' | 'shuffle_middle' (primeiro e último biomas ficam fixos)
export function buildBiomeOrder(mode = 'canonical', rng = Math.random) {
  const ids = BIOMES.map((b) => b.id);
  if (mode === 'canonical') return ids;
  if (mode !== 'shuffle_middle') throw new Error(`Modo de biomas desconhecido: ${mode}`);

  const middle = ids.slice(1, -1);
  for (let i = middle.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [middle[i], middle[j]] = [middle[j], middle[i]];
  }
  return [ids[0], ...middle, ids[ids.length - 1]];
}

// Aceita o andar como -37 ou 37; valores fora da torre são limitados a 1..100
export function getBiomeInfoForFloor(floor, orderIds = buildBiomeOrder()) {
  const depth = Math.min(TOTAL_FLOORS, Math.max(1, Math.abs(Math.trunc(floor)) || 1));
  const biomeIndex = Math.floor((depth - 1) / FLOORS_PER_BIOME);
  const floorInBiome = ((depth - 1) % FLOORS_PER_BIOME) + 1;
  const current = BIOMES_BY_ID[orderIds[biomeIndex]];
  if (!current) throw new Error(`Bioma inválido na posição ${biomeIndex} da ordem`);

  let variant = 'c';
  if (floorInBiome <= 3) variant = 'a';
  else if (floorInBiome <= 6) variant = 'b';

  return {
    biome: current,
    biomeIndex,
    variant,
    floorInBiome,
    isBiomeStart: floorInBiome === 1,
    isFinalThrone: depth >= THRONE_FIRST_FLOOR,
  };
}
