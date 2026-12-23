// Tela da árvore de habilidades: pan/zoom, desbloqueio e pontos (save.metaTree)
import {
  TREE_ZONES, SKILL_TREE_NODES, SKILL_TREE_MAP,
  formatNodeStats, isNodeUnlocked, isNodeReachable,
} from '../data/skillTreeData.js';
import { loadSave, saveProgress } from '../engine/storage.js';

const BG = 'assets/skilltree/skill_tree_bg.png';
const WORLD = 1600;
const MAX_SCALE = 3;
const DRAG_THRESHOLD = 6;
const COST_LABELS = { depth: 'Profundidade', boss: 'Chefe' };

const count = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/* ---------- Persistência ---------- */

function loadTree() {
  const data = loadSave().metaTree ?? {};
  const ids = Array.isArray(data.unlocked) ? data.unlocked : [];
  return {
    earned: { depth: count(data.earned?.depth), boss: count(data.earned?.boss) },
    unlocked: [...new Set(ids)].filter((id) => id !== 'core' && Object.hasOwn(SKILL_TREE_MAP, id)),
  };
}

const saveTree = (tree) => saveProgress({ metaTree: tree });

function availablePoints(tree) {
  const left = { ...tree.earned };
  for (const id of tree.unlocked) {
    const node = SKILL_TREE_MAP[id];
    left[node.costType] -= node.cost;
  }
  return left;
}

export function getUnlockedTreeIds() {
  return loadTree().unlocked;
}

export function awardTreePoints({ depthPoints = 0, bossPoints = 0 } = {}) {
  const tree = loadTree();
  tree.earned.depth += count(depthPoints);
  tree.earned.boss += count(bossPoints);
  saveTree(tree);
}

/* ---------- Estado da tela ---------- */

let root = null;
let refs = {};
let callbacks = {};
let selected = null;
let view = { x: 0, y: 0, scale: 0.5 };
const nodeEls = new Map();
const linkEls = new Map();
const pointers = new Map();
let gesture = null;
let suppressClick = false;

const isDebug = () => new URLSearchParams(location.search).get('debug') === '1';

function template() {
  const legend = Object.values(TREE_ZONES)
    .map((z) => `<span class="st-legend__item" data-zone="${z.id}">${z.label}</span>`)
    .join('');
  const links = SKILL_TREE_NODES.filter((n) => n.parent)
    .map((n) => {
      const p = SKILL_TREE_MAP[n.parent];
      const at = (v) => (v / 100) * WORLD;
      return `<line class="st-link" data-link="${n.id}" data-zone="${n.zone}" x1="${at(p.x)}" y1="${at(p.y)}" x2="${at(n.x)}" y2="${at(n.y)}"/>`;
    })
    .join('');
  const nodes = SKILL_TREE_NODES
    .map((n) => `<button type="button" class="st-node" data-id="${n.id}" data-zone="${n.zone}" data-tier="${n.tier}" style="left:${n.x}%;top:${n.y}%" aria-label="${n.name}"></button>`)
    .join('');

  return `
    <header class="st-header">
      <h1 class="st-title">ÁRVORE DE HABILIDADES</h1>
      <div class="st-points">
        <span class="st-point">Profundidade<strong data-ref="depth"></strong></span>
        <span class="st-point st-point--boss">Chefe<strong data-ref="boss"></strong></span>
      </div>
      <div class="st-actions">
        ${isDebug() ? '<button type="button" class="st-btn" data-act="grant">+10 Pts</button>' : ''}
        <button type="button" class="st-btn" data-act="reset">Resetar</button>
        <button type="button" class="st-btn" data-act="back">Voltar</button>
      </div>
    </header>
    <div class="st-legend">${legend}</div>
    <div class="st-viewport" data-ref="viewport">
      <div class="st-world" data-ref="world">
        <img class="st-bg" src="${BG}" alt="" draggable="false">
        <svg class="st-links" viewBox="0 0 ${WORLD} ${WORLD}" aria-hidden="true">
          <defs>
            <filter id="st-glow" filterUnits="userSpaceOnUse" x="0" y="0" width="${WORLD}" height="${WORLD}">
              <feGaussianBlur stdDeviation="5" result="blur"/>
              <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
            </filter>
          </defs>
          ${links}
        </svg>
        ${nodes}
      </div>
      <aside class="st-tooltip" data-ref="card" hidden></aside>
      <div class="st-controls">
        <button type="button" class="st-btn" data-act="in" aria-label="Aproximar">+</button>
        <button type="button" class="st-btn" data-act="out" aria-label="Afastar">−</button>
        <button type="button" class="st-btn" data-act="center" aria-label="Centralizar">◎</button>
      </div>
    </div>`;
}

/* ---------- Câmera ---------- */

const fitScale = () => {
  const { clientWidth: w, clientHeight: h } = refs.viewport;
  return Math.min(w, h) / WORLD || 0.3;
};

function applyView(duration) {
  refs.world.style.transitionDuration = duration ?? '';
  refs.world.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
}

// Mantém ao menos o centro da tela sobre a árvore
function clampView() {
  const { clientWidth: w, clientHeight: h } = refs.viewport;
  const size = WORLD * view.scale;
  view.x = clamp(view.x, w / 2 - size, w / 2);
  view.y = clamp(view.y, h / 2 - size, h / 2);
}

function center() {
  const { clientWidth: w, clientHeight: h } = refs.viewport;
  view.scale = fitScale();
  view.x = (w - WORLD * view.scale) / 2;
  view.y = (h - WORLD * view.scale) / 2;
  applyView('0.45s');
}

// Zoom mantendo fixo o ponto (px, py) do viewport
function zoomAt(factor, px = refs.viewport.clientWidth / 2, py = refs.viewport.clientHeight / 2) {
  const next = clamp(view.scale * factor, fitScale() * 0.8, MAX_SCALE);
  const ratio = next / view.scale;
  view.x = px - (px - view.x) * ratio;
  view.y = py - (py - view.y) * ratio;
  view.scale = next;
  clampView();
  applyView();
}

// Aproxima no nó, centrado na área que o card não cobre (sem clamp: nós da borda também centralizam)
function focusNode(node) {
  const { clientWidth: w, clientHeight: h } = refs.viewport;
  const { card } = refs;
  const narrow = window.matchMedia('(max-width: 600px)').matches;
  const side = node.x > 50 ? 'left' : 'right';
  let cx = w / 2;
  let cy = h / 2;

  if (narrow) {
    card.style.left = '';
    card.style.right = '';
    cy = Math.max(40, (h - card.offsetHeight - 8) / 2);
  } else {
    // à esquerda, o card não pode cobrir os botões de zoom
    card.style.left = side === 'left' ? '68px' : 'auto';
    card.style.right = side === 'right' ? '12px' : 'auto';
    const used = card.offsetWidth + (side === 'left' ? 68 : 12);
    cx = side === 'left' ? used + (w - used) / 2 : (w - used) / 2;
  }

  view.scale = 2.45 - (node.tier - 1) * 0.075;
  view.x = cx - (node.x / 100) * WORLD * view.scale;
  view.y = cy - (node.y / 100) * WORLD * view.scale;
  applyView('0.45s');
}

/* ---------- Estado visual ---------- */

function renderCard() {
  const { card } = refs;
  const node = SKILL_TREE_MAP[selected];
  card.hidden = !node;
  if (!node) return;

  const tree = loadTree();
  const left = availablePoints(tree)[node.costType];
  const unlocked = isNodeUnlocked(node.id, tree.unlocked);
  const reachable = isNodeReachable(node.id, tree.unlocked);
  const stats = formatNodeStats(node)
    .map((s) => `<li class="is-${s.type}">${s.text}</li>`)
    .join('');
  let label = 'Desbloquear';
  if (unlocked) label = 'Desbloqueado';
  else if (!reachable) label = `Requer: ${SKILL_TREE_MAP[node.parent].name}`;
  else if (left < node.cost) label = 'Pontos insuficientes';

  card.dataset.zone = node.zone;
  card.innerHTML = `
    <h2 class="st-tooltip__name">${node.name}</h2>
    <p class="st-tooltip__meta">${TREE_ZONES[node.zone].label} · Nível ${node.tier} · ${node.cost ? `${node.cost} pt ${COST_LABELS[node.costType]}` : 'Inicial'}</p>
    <ul class="st-tooltip__stats">${stats || '<li>Origem de todos os ramos.</li>'}</ul>
    <button type="button" class="st-btn" data-act="unlock" ${label === 'Desbloquear' ? '' : 'disabled'}>${label}</button>
    <button type="button" class="st-btn" data-act="close">Fechar</button>`;
}

function refresh() {
  const tree = loadTree();
  const left = availablePoints(tree);
  refs.depth.textContent = left.depth;
  refs.boss.textContent = left.boss;

  for (const node of SKILL_TREE_NODES) {
    const unlocked = isNodeUnlocked(node.id, tree.unlocked);
    const reachable = isNodeReachable(node.id, tree.unlocked);
    for (const el of [nodeEls.get(node.id), linkEls.get(node.id)]) {
      if (!el) continue;
      el.classList.toggle('is-unlocked', unlocked);
      el.classList.toggle('is-available', reachable);
      el.classList.toggle('is-locked', !unlocked && !reachable);
    }
    nodeEls.get(node.id).classList.toggle('is-selected', node.id === selected);
  }
  renderCard();
}

function select(id) {
  selected = id;
  refresh();
  if (id) focusNode(SKILL_TREE_MAP[id]);
}

/* ---------- Ações ---------- */

function unlock() {
  const node = SKILL_TREE_MAP[selected];
  const tree = loadTree();
  if (!node || !isNodeReachable(node.id, tree.unlocked)) return;
  if (availablePoints(tree)[node.costType] < node.cost) return;
  tree.unlocked.push(node.id);
  saveTree(tree);
  refresh();
}

const ACTIONS = {
  unlock,
  close: () => select(null),
  in: () => zoomAt(1.3),
  out: () => zoomAt(1 / 1.3),
  center: () => { select(null); center(); },
  back: () => callbacks.onBack?.(),
  grant: () => { awardTreePoints({ depthPoints: 10, bossPoints: 10 }); refresh(); },
  reset: () => {
    const tree = loadTree();
    if (!tree.unlocked.length || !window.confirm('Resetar a árvore e reembolsar todos os pontos?')) return;
    saveTree({ ...tree, unlocked: [] });
    refresh();
  },
};

function onClick(event) {
  if (suppressClick) {
    suppressClick = false;
    return;
  }
  const node = event.target.closest('.st-node');
  if (node) {
    select(node.dataset.id);
    return;
  }
  ACTIONS[event.target.closest('[data-act]')?.dataset.act]?.();
}

/* ---------- Arrastar, pinça e rodinha ---------- */

const isOverlay = (target) => Boolean(target.closest('.st-tooltip, .st-controls'));

function local(event) {
  const rect = refs.viewport.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function measure() {
  const [a, b = a] = [...pointers.values()];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, dist: Math.hypot(a.x - b.x, a.y - b.y) };
}

function onPointerDown(event) {
  if (event.button > 0 || isOverlay(event.target)) return;
  if (!pointers.size) suppressClick = false;
  pointers.set(event.pointerId, local(event));
  gesture = { ...measure(), moved: suppressClick };
}

function onPointerMove(event) {
  if (!pointers.has(event.pointerId)) return;
  pointers.set(event.pointerId, local(event));
  const now = measure();
  if (!gesture.moved && pointers.size === 1 && Math.hypot(now.x - gesture.x, now.y - gesture.y) < DRAG_THRESHOLD) return;
  // captura só depois de arrastar, para não engolir o clique nos nós
  if (!refs.viewport.hasPointerCapture(event.pointerId)) refs.viewport.setPointerCapture(event.pointerId);
  refs.viewport.classList.add('is-dragging');
  view.x += now.x - gesture.x;
  view.y += now.y - gesture.y;
  if (gesture.dist && now.dist) zoomAt(now.dist / gesture.dist, now.x, now.y);
  else {
    clampView();
    applyView();
  }
  gesture = { ...now, moved: true };
  suppressClick = true;
}

function onPointerEnd(event) {
  if (!pointers.delete(event.pointerId)) return;
  if (pointers.size) gesture = { ...measure(), moved: true };
  else refs.viewport.classList.remove('is-dragging');
}

function onWheel(event) {
  if (event.target.closest('.st-tooltip')) return;
  event.preventDefault();
  const { x, y } = local(event);
  zoomAt(event.deltaY < 0 ? 1.15 : 1 / 1.15, x, y);
}

function onResize() {
  if (selected) focusNode(SKILL_TREE_MAP[selected]);
  else center();
}

export const SkillTreeUI = {
  // callbacks: { onBack() }
  mount(el, handlers = {}) {
    root = el;
    callbacks = handlers;
    // a visibilidade é controlada pelo screenManager (atributo hidden)
    root.classList.remove('hidden');
    root.innerHTML = template();

    for (const name of ['depth', 'boss', 'viewport', 'world', 'card']) {
      refs[name] = root.querySelector(`[data-ref="${name}"]`);
    }
    root.querySelectorAll('.st-node').forEach((n) => nodeEls.set(n.dataset.id, n));
    root.querySelectorAll('.st-link').forEach((l) => linkEls.set(l.dataset.link, l));

    root.onclick = onClick;
    const { viewport } = refs;
    viewport.addEventListener('pointerdown', onPointerDown);
    viewport.addEventListener('pointermove', onPointerMove);
    viewport.addEventListener('pointerup', onPointerEnd);
    viewport.addEventListener('pointercancel', onPointerEnd);
    viewport.addEventListener('wheel', onWheel, { passive: false });
    // o foco em um nó fora da tela não pode rolar o viewport
    viewport.addEventListener('scroll', () => { viewport.scrollLeft = 0; viewport.scrollTop = 0; });
  },

  onEnter() {
    if (!root) return;
    pointers.clear();
    refs.viewport.classList.remove('is-dragging');
    select(null);
    center();
    window.addEventListener('resize', onResize);
  },

  onLeave() {
    window.removeEventListener('resize', onResize);
  },
};
