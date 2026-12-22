// Códice de mortes (monta em #screen-codex)
import { ENEMIES } from '../data/enemies.js';
import { ASSETS } from '../config/assetsManifest.js';
import { loadSave } from '../engine/storage.js';

const ENEMY_LIST = Array.isArray(ENEMIES)
  ? ENEMIES
  : Object.entries(ENEMIES).map(([id, enemy]) => ({ id, ...enemy }));

let root = null;
let refs = {};
let callbacks = {};
let lastFocus = null;

// Cria elemento com classe e texto (textContent evita injeção de HTML vindo do save)
function h(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function image(src, alt, className) {
  const img = h('img', className);
  img.alt = alt;
  img.decoding = 'async';
  img.src = src;
  return img;
}

function openZoom(src, name, trigger) {
  lastFocus = trigger;
  refs.zoomImg.src = src;
  refs.zoomImg.alt = `Arte de morte: ${name}`;
  refs.zoomCaption.textContent = name;
  refs.modal.hidden = false;
  refs.close.focus();
}

function closeZoom() {
  if (!refs.modal || refs.modal.hidden) return;
  refs.modal.hidden = true;
  lastFocus?.focus();
  lastFocus = null;
}

function onKeyDown(event) {
  if (refs.modal.hidden) return;
  if (event.key === 'Escape') closeZoom();
  // O botão fechar é o único controle do modal: o foco fica nele
  if (event.key === 'Tab') {
    event.preventDefault();
    refs.close.focus();
  }
}

function lockedEntry(enemy) {
  const item = h('li', 'codex-entry is-locked');
  const floor = Math.abs(enemy.minAbsFloor ?? 1);
  const info = h('div', 'codex-info');
  info.append(
    h('h2', 'codex-name', '???'),
    h('p', 'codex-hint', `Surge a partir do andar -${floor}.`),
  );
  const mark = h('span', 'codex-thumb codex-thumb--locked', '?');
  mark.setAttribute('aria-hidden', 'true');
  item.append(mark, info);
  return item;
}

function unlockedEntry(enemy, record) {
  const item = h('li', 'codex-entry is-unlocked');
  const name = record.name ?? enemy.name;
  const art = ASSETS.deaths[enemy.id] ?? record.image;

  if (art) {
    const thumb = h('button', 'codex-thumb');
    thumb.type = 'button';
    thumb.setAttribute('aria-label', `Ampliar arte de morte: ${name}`);
    thumb.append(image(art, '', 'codex-art'));
    thumb.addEventListener('click', () => openZoom(art, name, thumb));
    item.append(thumb);
  }

  const floor = Number.isFinite(record.worstFloor) ? `-${Math.abs(record.worstFloor)}` : '—';
  const info = h('div', 'codex-info');
  info.append(
    h('h2', 'codex-name', name),
    h('p', 'codex-stat', `Abates sofridos: ${record.count ?? 1}`),
    h('p', 'codex-stat', `Pior andar: ${floor}`),
  );

  const quotes = Array.isArray(record.quotes) ? record.quotes : [];
  if (quotes.length) {
    const list = h('ul', 'codex-quotes');
    list.append(...quotes.map((quote) => h('li', '', `“${quote}”`)));
    info.append(list);
  }

  item.append(info);
  return item;
}

function refresh() {
  const { codex } = loadSave();
  refs.list.replaceChildren(
    ...ENEMY_LIST.map((enemy) =>
      Object.hasOwn(codex, enemy.id) ? unlockedEntry(enemy, codex[enemy.id] ?? {}) : lockedEntry(enemy),
    ),
  );
  const found = ENEMY_LIST.filter((enemy) => Object.hasOwn(codex, enemy.id)).length;
  refs.count.textContent = `${found}/${ENEMY_LIST.length} descobertos`;
}

export const CodexUI = {
  mount(el, { onBack } = {}) {
    root?.removeEventListener('keydown', onKeyDown);
    root = el;
    callbacks = { onBack };

    const back = h('button', 'btn-back');
    back.type = 'button';
    back.append(image(ASSETS.ui.icon_chevron_up, '', 'btn-back-icon'), h('span', '', 'VOLTAR'));
    back.addEventListener('click', () => callbacks.onBack?.());

    const divider = h('div', 'divider');
    divider.setAttribute('aria-hidden', 'true');

    const modal = h('div', 'codex-modal');
    modal.hidden = true;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', 'Arte de morte ampliada');
    const figure = h('figure', 'codex-zoom');
    const zoomImg = h('img', 'codex-zoom-art');
    const zoomCaption = h('figcaption', 'codex-zoom-caption');
    figure.append(zoomImg, zoomCaption);
    const close = h('button', 'codex-close', '✕');
    close.type = 'button';
    close.setAttribute('aria-label', 'Fechar');
    modal.append(figure, close);
    // Qualquer clique no modal fecha
    modal.addEventListener('click', closeZoom);

    const count = h('p', 'codex-count');
    const list = h('ul', 'codex-list');
    refs = { list, count, modal, zoomImg, zoomCaption, close };

    root.replaceChildren(h('h1', 'game-title', 'CÓDICE DE MORTES'), divider, count, list, back, modal);
    root.addEventListener('keydown', onKeyDown);
    refresh();
  },

  onEnter() {
    if (!root) return;
    closeZoom();
    refresh();
    root.scrollTop = 0;
  },

  onLeave() {
    closeZoom();
  },
};
