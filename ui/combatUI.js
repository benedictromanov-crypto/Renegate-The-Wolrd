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
import { getLight, getCharges, getLightTier, useTorch, resolveMods } from '../engine/lightStress.js';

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

const stat = (actor, key) => actor?.[key] ?? actor?.stats?.[key] ?? 0;

function stressHud() {
  return `
    <div style="position:absolute;left:8%;right:8%;bottom:100%;margin-bottom:2px;pointer-events:none;font-size:11px;line-height:1.3;text-align:center">
      <div style="height:5px;background:#17121c;border:1px solid #4a3f55">
        <div data-ref="stressFill" style="height:100%;width:0;background:linear-gradient(90deg,#5b5366,#8a5fa8)"></div>
      </div>
      <span data-ref="stressText" style="color:#c4b5d0;text-shadow:0 1px 2px #000"></span>
      <strong data-ref="resolveBadge" hidden style="margin-left:4px;padding:0 4px;border:1px solid;background:#120c10"></strong>
    </div>`;
}

function template() {
  const locked = `
    <span class="skill-slot skill-slot--locked" title="Disponível na v2" aria-label="Habilidade travada (v2)">
      <span aria-hidden="true">🔒</span><small>v2</small>
    </span>`.repeat(3);
  const equips = SPRITE_META.icons_equip_slots.order
    .map((id) => `<span class="equip-slot equip-slot--${id}" title="Equipamento disponível na v2"><small>v2</small></span>`)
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
            ${role === 'hero' ? stressHud() : ''}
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

function refreshStats(hero) {
  const range = hero.dmgRange ?? hero.stats?.dmgRange;
  const tier = getLightTier();
  const mods = resolveMods(hero);
  const rows = [
    ['DMG', range ? range.join('–') : stat(hero, 'dmg')],
    ['ACC', stat(hero, 'acc') + (mods.acc ?? 0)],
    ['CRIT', stat(hero, 'crit') + tier.heroCrit + (mods.crit ?? 0)],
    ['DODGE', Math.min(80, stat(hero, 'dodge') + tier.heroDodge + (mods.dodge ?? 0))],
    ['PROT', Math.min(85, Math.max(0, stat(hero, 'prot') + (mods.prot ?? 0)))],
    ['SPD', stat(hero, 'spd')],
  ];
  if (mods.dmgPct) rows[0][1] = `${rows[0][1]} (${mods.dmgPct > 0 ? '+' : ''}${Math.round(mods.dmgPct * 100)}%)`;
  refs.stats.replaceChildren(...rows.map(([label, value]) => {
    const li = document.createElement('li');
    li.textContent = `${label} ${value}`;
    return li;
  }));
}

let lightKey = '';

// Só toca no DOM quando luz, cargas, estresse ou resolução mudam
function refreshLightStress() {
  const hero = actors.hero;
  if (!hero) return;
  const light = getLight();
  const charges = getCharges();
  const state = hero.resolveState;
  const key = `${light}|${charges}|${hero.stress ?? 0}|${state?.name ?? ''}`;
  if (key === lightKey) return;
  lightKey = key;

  const tier = getLightTier();
  refs.torchInfo.textContent = `${light} · 🔥 ${charges}`;
  refs.torchBtn.title = `Luz ${light}/100 (${tier.name}). Clique para gastar 1 carga: +35 de luz.`;
  refs.torchBtn.setAttribute('aria-label', refs.torchBtn.title);
  refs.torchBtn.disabled = charges <= 0 || light >= 100;
  refs.darkness.style.opacity = String(tier.dark);

  refs.stressFill.style.width = `${hero.stress ?? 0}%`;
  refs.stressText.textContent = `Estresse ${hero.stress ?? 0}/100`;
  refs.resolveBadge.hidden = !state;
  if (state) {
    refs.resolveBadge.textContent = state.name;
    refs.resolveBadge.style.color = state.type === 'virtue' ? '#f0d27a' : '#e0695c';
  }
  refreshStats(hero);
}

function onTorch() {
  if (!active || !useTorch()) return;
  audioManager.unlock();
  onLog(`A tocha reacende: luz ${getLight()}.`);
  refreshLightStress();
}

let bannerTimer = null;

function clearBanner() {
  clearTimeout(bannerTimer);
  root?.querySelector('.resolve-banner')?.remove();
}

function onResolve(state) {
  if (!root) return;
  clearBanner();
  const virtue = state.type === 'virtue';
  const color = virtue ? '#f0d27a' : '#d3453a';
  const banner = document.createElement('div');
  banner.className = 'resolve-banner';
  banner.setAttribute('role', 'alert');
  banner.style.cssText = 'position:fixed;left:0;right:0;top:32%;z-index:50;padding:18px 12px;text-align:center;'
    + 'pointer-events:none;font-family:Georgia,serif;background:linear-gradient(90deg,transparent,#000 20%,#000 80%,transparent);'
    + `border-block:2px solid ${color};color:${color}`;
  const lines = [
    ['A SUA DETERMINAÇÃO É TESTADA...', 'font-size:14px;letter-spacing:4px;color:#c9bfae'],
    [`${virtue ? 'VIRTUDE' : 'AFLIÇÃO'}: ${state.name.toUpperCase()}`, 'font-size:clamp(24px,6vw,44px);font-weight:bold;letter-spacing:3px'],
    [`"${state.quote}"`, 'font-size:16px;font-style:italic;color:#e4d8c3'],
  ];
  for (const [text, style] of lines) {
    const p = document.createElement('div');
    p.style.cssText = style;
    p.textContent = text;
    banner.append(p);
  }
  root.append(banner);
  banner.animate?.([{ opacity: 0, transform: 'scale(1.3)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 350 });
  bannerTimer = setTimeout(() => banner.remove(), 2800);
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
  refreshLightStress();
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
  if (skill?.vfxKey && ASSETS.vfx?.[skill.vfxKey]) {
    vfx.playSpriteVfx(skill.vfxKey, x, y, 1, targetRole === 'hero');
  } else {
    vfx.playProceduralHit(x, y, skill?.vfxColor);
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

const hooks = { playAttackAnim, playHitEffects, setActiveActor, onLog, onResolve };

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
    refs.chevrons.classList.toggle('is-milestone', Boolean(enemy.isMilestone));
    refs.heroName.textContent = hero.name;
    refs.enemyName.textContent = enemy.title ? `${enemy.title} · ${enemy.name}` : enemy.name;
    refs.heroHp.textContent = '';
    refs.enemyHp.textContent = '';
    refs.portrait.src = hero.sprites.portrait;
    refs.portrait.alt = `Retrato: ${hero.name}`;
    clearBanner();
    lightKey = '';
    refreshStats(hero);
    refreshHp();
    refreshLightStress();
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
    window.removeEventListener('keydown', onKey);
    for (const [target, type] of DISPLAY_EVENTS) target.removeEventListener(type, onDisplayChange);
    stopLoop();
    clearBanner();
    torch?.stop();
    if (refs.stage) refs.stage.style.transform = '';
  },

  showWaveBanner(text) {
    vfx.spawnFloatingText(STAGE_W / 2, STAGE_H * 0.35, text, 'crit');
    onLog(text, 'crit');
  },

  getCombatHooks() {
    return hooks;
  },
};
