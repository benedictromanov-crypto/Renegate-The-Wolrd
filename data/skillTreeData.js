// Árvore de habilidades: 301 nós (core + 150 na copa + 150 raízes)
// Coordenadas x/y em % de assets/skilltree/skill_tree_bg.png

export const TREE_ZONES = {
  core: { id: 'core', label: 'Coração', color: '#f4e3c1', costType: 'depth' },
  defense: { id: 'defense', label: 'Defesa', color: '#3b82f6', costType: 'depth' },
  agility: { id: 'agility', label: 'Agilidade', color: '#22c55e', costType: 'depth' },
  attack: { id: 'attack', label: 'Ataque', color: '#ef4444', costType: 'depth' },
  roots: { id: 'roots', label: 'Raízes', color: '#170822', glow: '#a855f7', costType: 'boss' },
};

const STAT_INFO = {
  maxHp: { label: 'Vida máxima', unit: '' },
  prot: { label: 'Proteção', unit: '%' },
  healPct: { label: 'Cura recebida', unit: '%' },
  dodge: { label: 'Esquiva', unit: '%' },
  spd: { label: 'Velocidade', unit: '' },
  acc: { label: 'Precisão', unit: '' },
  resourceGain: { label: 'Ganho de recurso', unit: '%' },
  dmg: { label: 'Dano', unit: '' },
  crit: { label: 'Crítico', unit: '%' },
  armorPiercing: { label: 'Perfuração de armadura', unit: '%' },
  defensePct: { label: 'Defesa geral', unit: '%' },
  agilityPct: { label: 'Agilidade geral', unit: '%' },
  attackPct: { label: 'Ataque geral', unit: '%' },
  qteZoneBonus: { label: 'Zona de acerto do QTE', unit: '%' },
  comboDmgPct: { label: 'Dano de combo', unit: '%' },
  maxComboBonus: { label: 'Combo máximo', unit: '' },
  qteSpeedPenalty: { label: 'Velocidade do QTE', unit: '%' },
};

const QTE_KEYS = ['qteZoneBonus', 'comboDmgPct', 'maxComboBonus', 'qteSpeedPenalty'];

// Força por tier (1 a 5)
const TIER_VALUES = {
  maxHp: [3, 5, 7, 10, 14],
  prot: [2, 3, 4, 5, 7],
  healPct: [4, 6, 8, 10, 14],
  dodge: [2, 3, 4, 5, 7],
  spd: [1, 1, 2, 2, 3],
  acc: [2, 3, 4, 5, 7],
  resourceGain: [5, 8, 10, 13, 18],
  dmg: [1, 1, 2, 2, 3],
  crit: [2, 3, 4, 5, 7],
  armorPiercing: [3, 5, 7, 9, 13],
};

// [id, pai, x, y, tier, atributo, nome]
const DEFENSE = [
  ['d01', 'core', 41, 46, 1, 'maxHp', 'Casca Firme'],
  ['d02', 'd01', 35, 44, 2, 'maxHp', 'Seiva Espessa'],
  ['d03', 'd02', 29, 43, 2, 'healPct', 'Musgo Curativo'],
  ['d04', 'd03', 23, 44, 3, 'maxHp', 'Lenho Antigo'],
  ['d05', 'd04', 17, 42, 4, 'prot', 'Couraça de Carvalho'],
  ['d06', 'd05', 11, 40, 5, 'maxHp', 'Colosso Enraizado'],
  ['d07', 'd01', 37, 39, 2, 'prot', 'Crosta Negra'],
  ['d08', 'd07', 31, 36, 3, 'prot', 'Escudo de Galhos'],
  ['d09', 'd08', 24, 35, 3, 'maxHp', 'Fibra Densa'],
  ['d10', 'd09', 18, 32, 4, 'healPct', 'Resina Vital'],
  ['d11', 'd10', 12, 28, 5, 'prot', 'Muralha Viva'],
  ['d12', 'd07', 40, 32, 2, 'healPct', 'Orvalho Rubro'],
  ['d13', 'd12', 34, 28, 3, 'healPct', 'Brotos Regenerantes'],
  ['d14', 'd13', 28, 23, 3, 'prot', 'Nó de Ferro'],
  ['d15', 'd14', 22, 19, 4, 'maxHp', 'Coração de Madeira'],
  ['d16', 'd15', 17, 13, 5, 'healPct', 'Renascimento'],
  ['d17', 'd14', 29, 14, 4, 'prot', 'Espinhos Guardiões'],
];

const AGILITY = [
  ['a01', 'core', 48, 44, 1, 'dodge', 'Passo Leve'],
  ['a02', 'a01', 44, 38, 2, 'dodge', 'Sombra Fugidia'],
  ['a03', 'a02', 45, 31, 2, 'spd', 'Vento nos Ramos'],
  ['a04', 'a03', 42, 24, 3, 'dodge', 'Folha ao Vento'],
  ['a05', 'a04', 39, 18, 4, 'resourceGain', 'Colheita Ágil'],
  ['a06', 'a05', 38, 11, 5, 'dodge', 'Espectro'],
  ['a07', 'a01', 50, 36, 2, 'acc', 'Olhar Atento'],
  ['a08', 'a07', 50, 29, 3, 'acc', 'Mira de Corvo'],
  ['a09', 'a08', 49, 22, 3, 'resourceGain', 'Fôlego Profundo'],
  ['a10', 'a09', 47, 15, 4, 'acc', 'Olho da Copa'],
  ['a11', 'a10', 46, 9, 5, 'resourceGain', 'Fonte Inesgotável'],
  ['a12', 'a07', 55, 32, 3, 'spd', 'Reflexo Vivo'],
  ['a13', 'a12', 56, 25, 3, 'resourceGain', 'Ímpeto'],
  ['a14', 'a13', 54, 17, 4, 'spd', 'Rajada'],
  ['a15', 'a14', 57, 11, 5, 'spd', 'Relâmpago Negro'],
  ['a16', 'a14', 52, 10, 5, 'acc', 'Visão Absoluta'],
];

const ATTACK = [
  ['k01', 'core', 59, 46, 1, 'dmg', 'Farpa Afiada'],
  ['k02', 'k01', 65, 44, 2, 'dmg', 'Garra de Galho'],
  ['k03', 'k02', 71, 43, 2, 'crit', 'Ponto Fraco'],
  ['k04', 'k03', 77, 44, 3, 'dmg', 'Golpe Brutal'],
  ['k05', 'k04', 83, 42, 4, 'armorPiercing', 'Lança Rubra'],
  ['k06', 'k05', 89, 40, 5, 'dmg', 'Fúria do Tronco'],
  ['k07', 'k01', 63, 39, 2, 'crit', 'Instinto Cruel'],
  ['k08', 'k07', 69, 36, 3, 'crit', 'Brasa Viva'],
  ['k09', 'k08', 76, 35, 3, 'dmg', 'Machado de Cerne'],
  ['k10', 'k09', 82, 32, 4, 'crit', 'Carrasco'],
  ['k11', 'k10', 88, 28, 5, 'crit', 'Sentença Final'],
  ['k12', 'k07', 60, 32, 2, 'armorPiercing', 'Espinho Perfurante'],
  ['k13', 'k12', 66, 28, 3, 'armorPiercing', 'Broca de Raiz'],
  ['k14', 'k13', 72, 23, 3, 'dmg', 'Sede de Sangue'],
  ['k15', 'k14', 78, 19, 4, 'crit', 'Presa Carmesim'],
  ['k16', 'k15', 83, 13, 5, 'armorPiercing', 'Rompe-Abismos'],
  ['k17', 'k14', 71, 14, 4, 'armorPiercing', 'Ponta de Obsidiana'],
];

// 5 raízes de 10 nós: [pai (índice local, -1 = core), dx, y, tier]
const ROOT_SHAPE = [
  [-1, 0, 62, 1], [0, -4, 68, 1], [0, 4, 68, 2], [1, -6, 74, 2], [1, 0, 76, 3],
  [2, 6, 74, 2], [3, -4, 82, 3], [5, 3, 83, 4], [6, -5, 90, 4], [7, 4, 91, 5],
];
const ROOT_TRUNKS = [
  ['Raiz da Muralha', 16], ['Raiz do Algoz', 33], ['Raiz do Vulto', 50],
  ['Raiz Sangrenta', 67], ['Raiz do Abismo', 84],
];
const ROOT_BRANCHES = ['defensePct', 'attackPct', 'agilityPct'];
const ROOT_BUFF = [4, 7, 10, 15, 19];
const ROOT_DEBUFF = [1, 2, 3, 5, 6];
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

function branchNodes(zone, rows) {
  return rows.map(([id, parent, x, y, tier, key, name]) => ({
    id, zone, name, tier, x, y, parent,
    cost: tier,
    costType: 'depth',
    stats: { [key]: TIER_VALUES[key][tier - 1] },
    debuffs: {},
  }));
}

function rootNodes() {
  return ROOT_TRUNKS.flatMap(([trunkName, cx], t) =>
    ROOT_SHAPE.map(([parentIdx, dx, y, tier], i) => {
      const buff = (t + i) % 3;
      const nerf = (buff + 1 + ((t + i) % 2)) % 3;
      // variação de +0/+1 entre raízes, dentro de 4..20 e -1..-7
      const extra = (t + i) % 2;
      const id = (n) => `r${String(t * 10 + n + 1).padStart(2, '0')}`;
      return {
        id: id(i),
        zone: 'roots',
        name: `${trunkName} ${ROMAN[i]}`,
        tier,
        x: cx + dx,
        y,
        parent: parentIdx < 0 ? 'core' : id(parentIdx),
        cost: tier,
        costType: 'boss',
        stats: { [ROOT_BRANCHES[buff]]: ROOT_BUFF[tier - 1] + extra },
        debuffs: { [ROOT_BRANCHES[nerf]]: -(ROOT_DEBUFF[tier - 1] + extra) },
      };
    }),
  );
}

/* ---------- Expansão procedural (semente fixa: posições iguais em todo load) ---------- */

const SEED = 0x0ab155a1;
const RELAX_STEPS = 18;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CROWN = [
  { zone: 'defense', prefix: 'd', first: 18, count: 33, box: [3, 42, 3, 49], keys: ['maxHp', 'prot', 'healPct'],
    names: ['Cerne', 'Casca', 'Baluarte', 'Seiva', 'Carapaça'] },
  { zone: 'agility', prefix: 'a', first: 17, count: 34, box: [34, 66, 3, 49], keys: ['dodge', 'spd', 'acc', 'resourceGain'],
    names: ['Brisa', 'Pluma', 'Vulto', 'Orvalho', 'Sussurro'] },
  { zone: 'attack', prefix: 'k', first: 18, count: 33, box: [58, 97, 3, 49], keys: ['dmg', 'crit', 'armorPiercing'],
    names: ['Farpa', 'Presa', 'Cutelo', 'Brasa', 'Ferrão'] },
];
const ROOTS = { zone: 'roots', prefix: 'x', first: 51, count: 100, box: [3, 97, 59, 97],
  names: ['Radícula', 'Tubérculo', 'Veio Negro', 'Gavinha', 'Rizoma'] };
const SUFFIXES = ['Sombria', 'Antiga', 'Voraz', 'Oca', 'Ritual', 'Profana', 'Eterna'];
const NEW_ROOT_BUFF = [2, 3, 4, 5, 7];
const NEW_ROOT_DEBUFF = [1, 1, 2, 2, 3];

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const within = (v, min, max) => Math.min(max, Math.max(min, v));

// Melhor candidato: o ponto sorteado mais distante de todos os nós existentes
function freeSpot(rand, [x0, x1, y0, y1], all) {
  let best = null;
  for (let i = 0; i < 60; i++) {
    const p = { x: x0 + rand() * (x1 - x0), y: y0 + rand() * (y1 - y0) };
    const gap = Math.min(...all.map((n) => dist(p, n)));
    if (!best || gap > best.gap) best = { ...p, gap };
  }
  return best;
}

// O pai é sempre um nó já criado da mesma zona: grafo acíclico por construção
function grow(rand, spec, index, all) {
  const { x, y } = freeSpot(rand, spec.box, all);
  const parent = all
    .filter((n) => n.zone === spec.zone)
    .reduce((a, b) => (dist(b, { x, y }) < dist(a, { x, y }) ? b : a));
  const tier = within(parent.tier + (rand() < 0.4 ? 1 : 0), 2, 5);
  const num = spec.first + index;
  all.push({
    id: `${spec.prefix}${num}`,
    zone: spec.zone,
    name: `${spec.names[index % spec.names.length]} ${SUFFIXES[index % SUFFIXES.length]} ${num}`,
    tier, x, y, parent: parent.id,
    cost: tier,
    costType: spec.zone === 'roots' ? 'boss' : 'depth',
    stats: {},
    debuffs: {},
    box: spec.box,
  });
}

function assignStats(nodes) {
  const parents = new Set(nodes.map((n) => n.parent));
  const maxComboLeft = { defense: 1, agility: 1, attack: 1, roots: 2 };
  let high = 0;
  let root = 0;
  for (const node of nodes.filter((n) => n.box)) {
    const t = node.tier - 1;
    const crown = CROWN.find((c) => c.zone === node.zone);
    if (crown) {
      const key = crown.keys[Number(node.id.slice(1)) % crown.keys.length];
      node.stats[key] = TIER_VALUES[key][t];
      if (node.tier >= 4) {
        const kind = high++ % 4;
        if (kind === 0) node.stats.qteZoneBonus = node.tier - 1;
        if (kind === 2) node.stats.comboDmgPct = node.tier === 5 ? 6 : 4;
      }
    } else {
      const i = root++;
      const buff = i % 3;
      const nerf = (buff + 1 + (i % 2)) % 3;
      node.stats[ROOT_BRANCHES[buff]] = NEW_ROOT_BUFF[t];
      node.debuffs[ROOT_BRANCHES[nerf]] = -NEW_ROOT_DEBUFF[t];
      if (i % 5 === 1) node.stats.qteZoneBonus = node.tier;
      if (i % 5 === 3) node.stats.comboDmgPct = node.tier + 2;
      if (i % 7 === 3) node.debuffs.qteSpeedPenalty = node.tier + 1;
    }
    if (node.tier >= 4 && !parents.has(node.id) && maxComboLeft[node.zone] > 0) {
      maxComboLeft[node.zone]--;
      node.stats.maxComboBonus = 1;
    }
  }
}

// Repulsão: só os nós novos se movem, sem sair da própria região
function relax(nodes) {
  for (let step = 0; step < RELAX_STEPS; step++) {
    for (const a of nodes) {
      if (!a.box) continue;
      const min = a.zone === 'roots' ? 3.4 : 3.6;
      for (const b of nodes) {
        const d = dist(a, b);
        if (a === b || d >= min) continue;
        const push = (min - d) / (b.box ? 2 : 1);
        a.x = within(a.x + ((a.x - b.x) / (d || 1)) * push, a.box[0], a.box[1]);
        a.y = within(a.y + (d ? (a.y - b.y) / d : 1) * push, a.box[2], a.box[3]);
      }
    }
  }
}

function expandTree(base) {
  const rand = mulberry32(SEED);
  const all = [...base];
  for (let i = 0; i < 34; i++) {
    for (const spec of CROWN) if (i < spec.count) grow(rand, spec, i, all);
  }
  for (let i = 0; i < ROOTS.count; i++) grow(rand, ROOTS, i, all);
  assignStats(all);
  relax(all);
  return all.map(({ box, ...node }) => (
    box ? { ...node, x: Math.round(node.x * 100) / 100, y: Math.round(node.y * 100) / 100 } : node
  ));
}

const BASE_NODES = [
  {
    id: 'core', zone: 'core', name: 'Coração da Árvore', tier: 1, x: 50, y: 55.5,
    parent: null, cost: 0, costType: 'depth', stats: {}, debuffs: {},
  },
  ...branchNodes('defense', DEFENSE),
  ...branchNodes('agility', AGILITY),
  ...branchNodes('attack', ATTACK),
  ...rootNodes(),
];

export const SKILL_TREE_NODES = expandTree(BASE_NODES);

export const SKILL_TREE_MAP = Object.fromEntries(SKILL_TREE_NODES.map((n) => [n.id, n]));

/** @returns {{key:string, value:number, type:'buff'|'debuff', text:string}[]} */
export function formatNodeStats(node) {
  if (!node) return [];
  return Object.entries({ ...node.stats, ...node.debuffs }).map(([key, value]) => {
    const info = STAT_INFO[key] ?? { label: key, unit: '' };
    return {
      key,
      value,
      type: key in node.debuffs ? 'debuff' : 'buff',
      text: `${value > 0 ? '+' : ''}${value}${info.unit} ${info.label}`,
    };
  });
}

// O core conta sempre como desbloqueado
export function isNodeUnlocked(nodeId, unlockedIds = []) {
  return nodeId === 'core' || new Set(unlockedIds).has(nodeId);
}

// Disponível para compra: ainda bloqueado e com o pai desbloqueado (não considera pontos)
export function isNodeReachable(nodeId, unlockedIds = []) {
  const node = SKILL_TREE_MAP[nodeId];
  if (!node || isNodeUnlocked(nodeId, unlockedIds)) return false;
  return isNodeUnlocked(node.parent, unlockedIds);
}

export function calculateTreeBonuses(unlockedIds = []) {
  const flat = Object.fromEntries([...Object.keys(TIER_VALUES), ...QTE_KEYS].map((k) => [k, 0]));
  const pct = { defensePct: 0, agilityPct: 0, attackPct: 0 };
  for (const id of new Set(unlockedIds)) {
    const node = SKILL_TREE_MAP[id];
    if (!node) continue;
    for (const [key, value] of Object.entries({ ...node.stats, ...node.debuffs })) {
      if (key in pct) pct[key] += value;
      else flat[key] += value;
    }
  }
  return { flat, pct };
}

// atributo -> [ramo percentual, mínimo, máximo]
const HERO_STATS = {
  maxHp: ['defensePct', 10, Infinity],
  prot: ['defensePct', 0, 85],
  dodge: ['agilityPct', 0, 80],
  spd: ['agilityPct', 1, Infinity],
  acc: ['agilityPct', -Infinity, Infinity],
  dmg: ['attackPct', 1, Infinity],
  crit: ['attackPct', 0, 95],
};

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/**
 * Aplica a árvore no herói (muta e devolve o próprio objeto).
 * Pode ser chamada várias vezes: desfaz o delta anterior antes de reaplicar.
 * treeExtras vem em pontos percentuais (o motor de combate usa frações: dividir por 100).
 */
export function applyTreeBonusesToHero(hero, unlockedIds = []) {
  if (!hero) return hero;
  const { flat, pct } = calculateTreeBonuses(unlockedIds);

  // o herói pode ter atributos na raiz e/ou em hero.stats
  for (const target of [hero, hero.stats]) {
    if (!target) continue;
    const applied = target.treeDelta ?? {};
    const delta = {};

    for (const [key, [branch, min, max]] of Object.entries(HERO_STATS)) {
      if (typeof target[key] !== 'number') continue;
      const base = target[key] - (applied[key] ?? 0);
      const value = clamp(Math.round((base + flat[key]) * (1 + pct[branch] / 100)), min, max);
      delta[key] = value - base;
      target[key] = value;
    }

    if (Array.isArray(target.dmgRange)) {
      const prev = applied.dmgRange ?? [0, 0];
      delta.dmgRange = [];
      target.dmgRange = target.dmgRange.map((v, i) => {
        const base = v - (prev[i] ?? 0);
        const value = Math.max(1, Math.round((base + flat.dmg) * (1 + pct.attackPct / 100)));
        delta.dmgRange[i] = value - base;
        return value;
      });
    }

    if (typeof target.hp === 'number' && typeof target.maxHp === 'number' && target.hp > 0) {
      const gain = (delta.maxHp ?? 0) - (applied.maxHp ?? 0);
      target.hp = clamp(target.hp + gain, 1, target.maxHp);
    }

    if (Object.keys(delta).length) target.treeDelta = delta;
  }

  hero.treeExtras = {
    healPctBonus: flat.healPct,
    resourceGainBonus: flat.resourceGain,
    armorPiercingBonus: flat.armorPiercing,
    qteZoneBonus: flat.qteZoneBonus,
    comboDmgPct: flat.comboDmgPct,
    maxComboBonus: flat.maxComboBonus,
    qteSpeedPenalty: flat.qteSpeedPenalty,
  };
  return hero;
}
