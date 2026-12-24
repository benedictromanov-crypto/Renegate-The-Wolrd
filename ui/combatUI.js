// Tela de combate (monta em #screen-combat)
import { ASSETS, SPRITE_META } from '../config/assetsManifest.js';
import { HEROES } from '../data/heroes.js';
import { SKILLS } from '../data/skills.js';
import { ENEMIES } from '../data/enemies.js';
import { gameState } from '../engine/gameState.js';
import { SpriteInstance, TorchAnimator } from '../engine/spriteAnimator.js';
import { VfxManager } from '../engine/vfxManager.js';
import { getBiomePanelCanvas } from '../engine/biomeSlicer.js';
import { audioManager } from '../engine/audioManager.js';
import { statusManager } from '../engine/statusManager.js';
import { getLight, getCharges, getLightTier, useTorch } from '../engine/lightStress.js';

// Coordenadas lógicas do palco (4:3); o canvas é escalado para o tamanho exibido
const STAGE_W = 600;
const STAGE_H = 450;
const GROUND_Y = 378;
const BODY_H = 200;
const POS_X = { hero: 160, enemy: 440 };
const LOG_LINES = 4;
const SKILL = SKILLS.perfurar;

let root = null;
let refs = {};
let callbacks = {};
let sprites = { hero: null, enemy: null };
let actors = { hero: null, enemy: null };
let vfx = new VfxManager();
let torch = null;
let panel = null;
let rafId = null;
let lastTime = 0;
let active = false;
let activeRole = null;
let acting = false;
let token = 0; // descarta cargas de encontros antigos
let lawMods = {};

const stat = (actor, key) => actor?.[key] ?? actor?.stats?.[key] ?? 0;

function template() {
  const locked = `
    <span class="skill-slot skill-slot--locked" title="Disponível na v2" aria-label="Habilidade travada (v2)">
      <span aria-hidden="true">🔒</span><small>v2</small>
    </span>`.repeat(3);
  const equips = SPRITE_META.icons_equip_slots.order
    .map((id) => `<button type="button" class="equip-slot equip-slot--${id}" data-slot="${id}"></button>`)
    .join('');

  return `
    <header class="combat-top">
      <button type="button" data-ref="torchBtn"
        style="display:inline-flex;align-items:center;gap:4px;background:none;border:0;padding:0;color:inherit;font:inherit;cursor:pointer">
        <canvas class="combat-torch" width="64" height="80" aria-hidden="true"></canvas>
        <span class="combat-sun" aria-hidden="true">☀</span>
        <span data-ref="torchInfo" style="white-space:nowrap;font-size:0.8em"></span>
      </button>
      <strong class="combat-floor" data-ref="floor"></strong>
      <span class="combat-biome" data-ref="biome"></span>
      <span class="combat-chevrons" data-ref="chevrons" aria-hidden="true"></span>
      <button type="button" class="combat-btn" data-ref="sound"></button>
      <button type="button" class="combat-btn" data-ref="menu">Menu</button>
    </header>
    <div class="combat-arena">
      <div id="combat-stage">
        <canvas class="stage-bg" data-ref="bg" aria-hidden="true"></canvas>
        <canvas class="stage-fx" data-ref="fx" role="img" aria-label="Combate"></canvas>
        <div class="stage-vignette" aria-hidden="true"></div>
        <div data-ref="darkness" aria-hidden="true"
          style="position:absolute;inset:0;pointer-events:none;transition:opacity .6s;opacity:0;background:radial-gradient(ellipse at center,transparent 15%,rgba(0,0,0,.75) 60%,#000 100%)"></div>
        ${['hero', 'enemy'].map((role) => `
          <img class="turn-marker turn-marker--${role}" data-ref="${role}Marker" src="${ASSETS.ui.icon_chevron_up}" alt="Turno ativo" hidden>
          <div class="hp-bar hp-bar--${role}">
            <span class="hp-name" data-ref="${role}Name"></span>
            <span class="hp-track"><span class="hp-fill" data-ref="${role}Fill"></span></span>
            <img class="hp-frame" src="${ASSETS.ui.bar_frame_hollow}" alt="">
            <span class="hp-text" data-ref="${role}Hp"></span>
            <span data-ref="${role}Dots" style="position:absolute;top:100%;left:0;display:flex;gap:4px;margin-top:2px;white-space:nowrap;font-size:0.75rem"></span>
          </div>`).join('')}
      </div>
    </div>
    <footer class="combat-dock">
      <section class="dock-hero">
        <div class="dock-portrait">
          <img class="dock-art" data-ref="portrait" alt="">
          <img class="dock-frame" src="${ASSETS.ui.frame_square_hollow}" alt="">
        </div>
        <ul class="dock-stats" data-ref="stats"></ul>
      </section>
      <section class="dock-skills">
        <button type="button" class="skill-slot skill-slot--main" data-ref="skill"
          aria-keyshortcuts="1 Space" aria-describedby="skill-tip" disabled>
          <img class="skill-icon" src="${SKILL.icon}" alt="">
          <img class="skill-frame" src="${ASSETS.ui.slot_square_ornate}" alt="">
          <span class="skill-name">${SKILL.name}</span>
        </button>
        <div class="skill-tip" id="skill-tip" role="tooltip">
          <img src="${SKILL.altIcon}" alt="">
          <p><strong>${SKILL.name}</strong><br>${SKILL.description}<br>
          Ignora ${Math.round(SKILL.armorPiercing * 100)}% da proteção · +${SKILL.critBonus}% crítico<br>
          <small>Atalhos: 1 ou Espaço</small></p>
        </div>
        ${locked}
      </section>
      <section class="dock-side">
        <ul class="combat-log" data-ref="log" aria-live="polite"></ul>
        <div class="dock-equips">${equips}</div>
        <div class="relic-tip" data-ref="relicTip" role="tooltip" hidden></div>
      </section>
    </footer>
  `;
}

function refreshSound() {
  const muted = audioManager.isMuted();
  refs.sound.textContent = muted ? 'Som: não' : 'Som: sim';
  refs.sound.setAttribute('aria-pressed', String(!muted));
}

function refreshControls() {
  if (!root) return;
  refs.skill.disabled = acting || activeRole !== 'hero';
  refs.heroMarker.hidden = activeRole !== 'hero';
  refs.enemyMarker.hidden = activeRole !== 'enemy';
}

function refreshHp() {
  for (const role of ['hero', 'enemy']) {
    const actor = actors[role];
    if (!actor) continue;
    const hp = Math.max(0, stat(actor, 'hp'));
    const max = stat(actor, 'maxHp') || hp || 1;
    const text = `${hp}/${max}`;
    if (refs[`${role}Hp`].textContent === text) continue;
    refs[`${role}Hp`].textContent = text;
    refs[`${role}Fill`].style.width = `${Math.min(100, (hp / max) * 100)}%`;
  }
}

const DOT_ICONS = { bleed: '🩸', blight: '☠' };
const DOT_COLORS = { bleed: '#8e1020', blight: '#4f6b1e' };
let doorState = false;

// Pílulas de DoT e moldura da Porta da Morte
function refreshStatus() {
  for (const role of ['hero', 'enemy']) {
    const box = refs[`${role}Dots`];
    const dots = actors[role]?.dots ?? [];
    const key = dots.map((d) => `${d.type}:${d.dmgPerTurn}:${d.turns}`).join('|');
    if (!box || box.dataset.key === key) continue;
    box.dataset.key = key;
    box.replaceChildren(...dots.map((d) => {
      const pill = document.createElement('span');
      pill.textContent = `${DOT_ICONS[d.type]} ${d.dmgPerTurn}×${d.turns}`;
      pill.title = `${d.type}: ${d.dmgPerTurn} de dano por ${d.turns} turno(s)`;
      pill.style.cssText = `padding:0 5px;border-radius:8px;color:#f0e6d8;background:${DOT_COLORS[d.type]}`;
      return pill;
    }));
  }
  const hero = actors.hero;
  const door = hero?.deathsDoor === true && stat(hero, 'hp') <= 0;
  refs.stage.classList.toggle('deaths-door-active', door);
  if (hero && door !== doorState) {
    doorState = door;
    refreshStats(hero);
  }
}

let cutInTimer = null;

function hideCutIn() {
  clearTimeout(cutInTimer);
  refs.stage?.classList.remove('cutin');
  refs.stage?.querySelector('.cutin-banner')?.remove();
}

// variant: 'crit' | 'parry' | 'door'
function showCutIn(text, variant = 'crit') {
  if (!root) return;
  hideCutIn();
  const banner = document.createElement('div');
  banner.className = `cutin-banner cutin-banner--${variant}`;
  banner.textContent = text;
  refs.stage.append(banner);
  void refs.stage.offsetWidth; // reinicia a animação
  refs.stage.classList.add('cutin');
  cutInTimer = setTimeout(hideCutIn, 600);
}

function showFloating(role, text) {
  vfx.spawnFloatingText(POS_X[role], GROUND_Y - BODY_H * 0.9, text, 'crit');
}

function playSfx(name) {
  audioManager.play(name);
}

function refreshStats(hero) {
  const stats = statusManager.getEffectiveStats(hero);
  const range = stats.dmgRange;
  const tier = getLightTier();
  const rows = [
    ['DMG', range ? range.join('–') : stat(hero, 'dmg')],
    ['ACC', stats.acc],
    ['CRIT', Math.min(95, stats.crit + tier.heroCrit + (lawMods.critBonusAll ?? 0))],
    ['DODGE', Math.min(80, stats.dodge + tier.heroDodge) + (lawMods.dodgeBonusAll ?? 0)],
    ['PROT', stats.prot],
    ['SPD', stats.spd + (lawMods.spdModHero ?? 0)],
  ];
  refs.stats.replaceChildren(...rows.map(([label, value]) => {
    const li = document.createElement('li');
    li.textContent = `${label} ${value}`;
    return li;
  }));
}

const SLOT_NAMES = { weapon: 'Arma', armor: 'Armadura', ring: 'Anel' };

function hideRelicTip() {
  if (refs.relicTip) refs.relicTip.hidden = true;
}

function showRelicTip(slot) {
  const item = actors.hero?.equipment?.[slot];
  const line = (tag, className, text) => {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
  };
  refs.relicTip.className = `relic-tip relic-tip--${item?.rarity ?? 'empty'}`;
  refs.relicTip.replaceChildren(
    line('strong', '', item?.name ?? `${SLOT_NAMES[slot]}: vazio`),
    ...(item?.buffs ?? []).map((text) => line('div', 'relic-buffs', text)),
    ...(item?.curses ?? []).map((text) => line('div', 'relic-curses', text)),
  );
  refs.relicTip.hidden = false;
}

function refreshEquips(hero) {
  hideRelicTip();
  for (const button of root.querySelectorAll('.equip-slot')) {
    const item = hero.equipment?.[button.dataset.slot];
    button.className = `equip-slot equip-slot--${button.dataset.slot}${item ? ` is-equipped is-${item.rarity}` : ''}`;
    button.setAttribute('aria-label', `${SLOT_NAMES[button.dataset.slot]}: ${item?.name ?? 'vazio'}`);
  }
}

let lightKey = '';

// Só toca no DOM quando luz ou cargas mudam
function refreshLight() {
  const hero = actors.hero;
  if (!hero) return;
  const light = getLight();
  const charges = getCharges();
  const key = `${light}|${charges}`;
  if (key === lightKey) return;
  lightKey = key;

  const tier = getLightTier();
  refs.torchInfo.textContent = `${light} · 🔥 ${charges}`;
  refs.torchBtn.title = `Luz ${light}/100 (${tier.name}). Clique para gastar 1 carga: +35 de luz.`;
  refs.torchBtn.setAttribute('aria-label', refs.torchBtn.title);
  refs.torchBtn.disabled = charges <= 0 || light >= 100;
  refs.darkness.style.opacity = String(tier.dark);
  refreshStats(hero);
}

function onTorch() {
  if (!active || !useTorch()) return;
  audioManager.unlock();
  onLog(`A tocha reacende: luz ${getLight()}.`);
  refreshLight();
}

function useSkill() {
  if (!active || acting || activeRole !== 'hero') return;
  audioManager.unlock();
  callbacks.onSkill?.(SKILL.id);
}

function onKey(event) {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  const isSpace = event.code === 'Space';
  if (!isSpace && event.key !== '1') return;
  // não rouba teclas de campos nem o Espaço de outros botões
  if (event.target.closest?.('input, select, textarea')) return;
  const button = event.target.closest?.('button');
  if (isSpace && button && button !== refs.skill) return;
  event.preventDefault();
  useSkill();
}

// Ajusta o buffer ao tamanho exibido (DPR) e devolve o contexto em coordenadas lógicas
function prepare(canvas) {
  const { clientWidth: width, clientHeight: height } = canvas;
  if (!width || !height) return null;
  const dpr = window.devicePixelRatio || 1;
  const bufferW = Math.round(width * dpr);
  const bufferH = Math.round(height * dpr);
  const resized = canvas.width !== bufferW || canvas.height !== bufferH;
  if (resized) {
    canvas.width = bufferW;
    canvas.height = bufferH;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(bufferW / STAGE_W, 0, 0, bufferH / STAGE_H, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  return { ctx, resized };
}

let bgDirty = true;

function drawBackground() {
  const target = prepare(refs.bg);
  if (!target || (!target.resized && !bgDirty)) return;
  bgDirty = false;
  const { ctx } = target;
  ctx.clearRect(0, 0, STAGE_W, STAGE_H);
  if (!panel) return;
  // "contain": o painel aparece inteiro, sem cortar teto nem chão
  const scale = Math.min(STAGE_W / panel.width, STAGE_H / panel.height);
  const w = panel.width * scale;
  const h = panel.height * scale;
  ctx.drawImage(panel, (STAGE_W - w) / 2, (STAGE_H - h) / 2, w, h);
}

function tick(now) {
  const dt = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  const frozen = vfx.isInHitstop();
  vfx.update(dt);
  if (!frozen) {
    sprites.hero?.update(dt);
    sprites.enemy?.update(dt);
  }
  drawBackground();
  const target = prepare(refs.fx);
  if (target) {
    const { ctx } = target;
    ctx.clearRect(0, 0, STAGE_W, STAGE_H);
    // o atacante é desenhado por último, à frente do alvo
    const order = activeRole === 'hero' ? ['enemy', 'hero'] : ['hero', 'enemy'];
    for (const role of order) sprites[role]?.draw(ctx, POS_X[role], GROUND_Y, BODY_H);
    vfx.draw(ctx);
  }
  refreshHp();
  refreshStatus();
  refreshLight();
  rafId = requestAnimationFrame(tick);
}

// Redimensiona os canvas após girar o aparelho ou alternar tela cheia
function onDisplayChange() {
  bgDirty = true;
  requestAnimationFrame(() => {
    if (!active) return;
    drawBackground();
    prepare(refs.fx);
  });
}

const DISPLAY_EVENTS = [
  [window, 'orientationchange'],
  [window, 'resize'],
  [document, 'fullscreenchange'],
  [document, 'webkitfullscreenchange'],
];

function stopLoop() {
  if (rafId !== null) cancelAnimationFrame(rafId);
  rafId = null;
}

function startLoop() {
  if (rafId !== null) return;
  lastTime = performance.now();
  rafId = requestAnimationFrame(tick);
}

function createSprite(entries, facing) {
  const animations = {};
  for (const [key, path, metaKey] of entries) {
    const meta = SPRITE_META[metaKey];
    if (path && meta) animations[key] = { path, meta };
    else console.warn(`[combatUI] sprite ausente: ${metaKey}`);
  }
  return animations.idle ? new SpriteInstance({ animations, facing, nativeFacing: facing }) : null;
}

function playAttackAnim(role, skill, onStrike, onDone) {
  const sprite = sprites[role];
  acting = true;
  refreshControls();
  if (!sprite) {
    onStrike?.();
    onDone?.();
    return;
  }
  if (role === 'hero') audioManager.unlock();
  const direction = role === 'hero' ? 1 : -1;
  const total = skill.totalFrames || 32;
  const strikeFrame = skill.strikeFrame ?? Math.floor(total / 2);
  let struck = false;
  const strike = () => {
    if (struck) return;
    struck = true;
    onStrike?.();
  };
  sprite.play(skill.animKey, {
    loop: false,
    fps: skill.fps,
    onFrame: (frame) => {
      const progress = Math.min(1, frame / Math.max(1, total - 1));
      sprite.setOffset(direction * (skill.lungePx || 0) * Math.sin(Math.PI * progress), 0);
      if (frame >= strikeFrame) strike();
    },
    onComplete: () => {
      strike();
      sprite.setOffset(0, 0);
      sprite.play('idle');
      onDone?.();
    },
  });
}

function playHitEffects(targetRole, result, skill) {
  const x = POS_X[targetRole];
  const y = GROUND_Y - BODY_H * 0.55;
  if (!result.hit) {
    vfx.spawnFloatingText(x, y - 40, 'ERROU', 'miss');
    return;
  }
  vfx.spawnFloatingText(x, y - 40, result.crit ? `${result.damage}!` : result.damage, result.crit ? 'crit' : 'dmg');
  sprites[targetRole]?.triggerFlash();
  vfx.triggerHitstop(result.crit ? 120 : 75);
  vfx.triggerShake(refs.stage, result.crit ? 11 : 6, result.crit ? 260 : 180);
}

function setActiveActor(role) {
  activeRole = role;
  acting = role === null;
  refreshControls();
}

function onLog(message, type = 'info') {
  if (!root) return;
  const li = document.createElement('li');
  li.className = `log-${type}`;
  li.textContent = message;
  refs.log.append(li);
  while (refs.log.children.length > LOG_LINES) refs.log.firstElementChild.remove();
}

let comboTimer = null;

function hideCombo() {
  clearTimeout(comboTimer);
  refs.stage?.querySelector('.combo-badge')?.remove();
}

// result: 'good' | 'perfect' | 'miss'
function showCombo(result, count) {
  if (!root) return;
  hideCombo();
  const miss = result === 'miss';
  const badge = document.createElement('div');
  badge.className = `combo-badge combo-badge--${result}`;
  badge.textContent = miss ? 'COMBO QUEBRADO!' : `COMBO x${count}`;
  refs.stage.append(badge);
  comboTimer = setTimeout(hideCombo, 900);

  const x = miss ? POS_X.hero : POS_X.enemy;
  const text = miss ? 'EXPOSTO!' : result === 'perfect' ? 'PERFEITO!' : `COMBO x${count}!`;
  vfx.spawnFloatingText(x, GROUND_Y - BODY_H * 0.9, text, miss ? 'miss' : 'crit');
  vfx.triggerShake(refs.stage, miss ? 9 : result === 'perfect' ? 8 : 4, 160);
}

const hooks = { playAttackAnim, playHitEffects, setActiveActor, onLog, showCombo, showCutIn, showFloating, playSfx };

export const CombatUI = {
  // handlers: { onSkill(skillId), onMenu() }
  mount(el, handlers = {}) {
    this.onLeave();
    root = el;
    callbacks = handlers;
    root.innerHTML = template();
    refs = { torch: root.querySelector('.combat-torch'), stage: root.querySelector('#combat-stage') };
    root.querySelectorAll('[data-ref]').forEach((node) => { refs[node.dataset.ref] = node; });
    torch = new TorchAnimator(refs.torch);

    refs.skill.addEventListener('click', useSkill);
    refs.sound.addEventListener('click', () => {
      audioManager.unlock();
      audioManager.toggleMute();
      refreshSound();
    });
    refs.menu.addEventListener('click', () => callbacks.onMenu?.());
    refs.torchBtn.addEventListener('click', onTorch);
    for (const button of root.querySelectorAll('.equip-slot')) {
      const open = () => showRelicTip(button.dataset.slot);
      button.addEventListener('click', open);
      button.addEventListener('focus', open);
      button.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') open(); });
      button.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hideRelicTip(); });
      button.addEventListener('blur', hideRelicTip);
    }
    refreshSound();
  },

  // data: retorno de TowerManager.prepareCurrentFloor() (+ hero opcional).
  // Chamar ANTES de CombatEngine.startCombat(data.enemy).
  async startEncounter({ floor, biomeInfo, enemy, hero = gameState.hero }) {
    if (!root) return;
    const current = ++token;
    actors = { hero, enemy };
    vfx = new VfxManager();
    refs.stage.style.transform = '';
    refs.log.replaceChildren();
    hideCombo();
    hideCutIn();
    doorState = false;
    activeRole = null;
    acting = false;
    panel = null;
    bgDirty = true;

    const { biome, variant, isFinalThrone } = biomeInfo;
    refs.floor.textContent = `ANDAR -${Math.abs(floor)}`;
    const { waveIndex = 1, waveTotal = 1 } = gameState.tower;
    if (waveTotal > 1) {
      const badge = document.createElement('span');
      badge.textContent = `INIMIGO ${waveIndex}/${waveTotal}`;
      badge.style.cssText = 'margin-left:8px;padding:1px 6px;border:1px solid #a3342c;border-radius:3px;'
        + 'background:#5a1612;color:#f0d9d0;font-size:0.7em;vertical-align:middle';
      refs.floor.append(badge);
    }
    refs.biome.textContent = (isFinalThrone && biome.throneName) || biome.name;
    const law = biome?.law;
    lawMods = law?.mods ?? {};
    if (law) {
      const pill = document.createElement('span');
      pill.textContent = `${law.icon} ${law.name}`;
      pill.title = law.desc;
      pill.style.cssText = 'display:block;width:fit-content;margin:2px auto 0;padding:0 8px;border:1px solid #c9a44c66;'
        + 'border-radius:8px;background:#0b090899;color:#e4d8c3;font-size:0.65em;cursor:help';
      refs.biome.append(pill);
    }
    refs.chevrons.classList.toggle('is-milestone', Boolean(enemy.isMilestone));
    refs.heroName.textContent = hero.name;
    refs.enemyName.textContent = enemy.title ? `${enemy.title} · ${enemy.name}` : enemy.name;
    refs.heroHp.textContent = '';
    refs.enemyHp.textContent = '';
    refs.portrait.src = hero.sprites.portrait;
    refs.portrait.alt = `Retrato: ${hero.name}`;
    lightKey = '';
    refreshStats(hero);
    refreshEquips(hero);
    refreshHp();
    refreshLight();
    refreshControls();

    // Sprites sempre do template: saves antigos guardam o caminho da folha velha
    const { idle, attack_perfurar: thrust } = HEROES[hero.id]?.sprites ?? hero.sprites;
    const enemyArt = ENEMIES[enemy.id]?.sprites ?? enemy.sprites;
    sprites = {
      hero: createSprite([
        ['idle', idle, 'bastardo_idle'],
        ['attack_perfurar', thrust, 'bastard_skill_perfurar'],
      ], 'right'),
      enemy: createSprite([
        ['idle', enemyArt.idle, enemy.id],
        ['attack', enemyArt.attack, `${enemy.id}_attack`],
      ], 'left'),
    };

    const [image] = await Promise.all([
      getBiomePanelCanvas(biome.id, variant).catch((error) => {
        console.warn('[combatUI] fundo indisponível', error);
        return null;
      }),
      sprites.hero?.load(),
      sprites.enemy?.load(),
    ]);
    if (current !== token) return;
    panel = image;
    bgDirty = true;
  },

  onEnter() {
    if (!root || active) return;
    active = true;
    bgDirty = true;
    refreshSound();
    window.addEventListener('keydown', onKey);
    for (const [target, type] of DISPLAY_EVENTS) target.addEventListener(type, onDisplayChange);
    torch.start();
    startLoop();
  },

  onLeave() {
    active = false;
    hideCombo();
    hideCutIn();
    window.removeEventListener('keydown', onKey);
    for (const [target, type] of DISPLAY_EVENTS) target.removeEventListener(type, onDisplayChange);
    stopLoop();
    torch?.stop();
    if (refs.stage) refs.stage.style.transform = '';
  },

  showWaveBanner(text) {
    vfx.spawnFloatingText(STAGE_W / 2, STAGE_H * 0.35, text, 'crit');
    onLog(text, 'crit');
  },

  showCutIn,

  getCombatHooks() {
    return hooks;
  },
};
