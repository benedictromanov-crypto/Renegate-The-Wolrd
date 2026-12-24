// Combo QTE: barra com zona boa/perfeita, um toque por golpe
import { GAME_CONFIG } from '../config/gameConfig.js';

const FEEDBACK = { perfect: 'PERFEITO!', good: 'BOM!', miss: 'QUEBROU!' };
const PARRY_FEEDBACK = { perfect: 'CONTRA-ATAQUE!', good: 'APARADO!', miss: 'ATINGIDO!' };
const FEEDBACK_MS = 320;

function outcome(result) {
  return {
    result,
    dmgMult: result === 'perfect' ? 1.05 : result === 'good' ? 0.70 : 0,
    critBonus: result === 'perfect' ? 15 : 0,
    resourceGain: result === 'perfect' ? 8 : result === 'good' ? 4 : 0,
  };
}

function parryOutcome(result) {
  const cfg = GAME_CONFIG.qte;
  return {
    result,
    dmgMult: result === 'perfect' ? cfg.parryPerfectDmgMult : result === 'good' ? cfg.parryGoodDmgMult : 1,
    counter: result === 'perfect',
    resourceGain: result === 'perfect' ? 8 : result === 'good' ? 4 : 0,
  };
}

function buildOverlay({ title, aria, variant }, left, goodWidth, perfectWidth, center) {
  const pct = (v) => `${(v * 100).toFixed(2)}%`;
  const el = document.createElement('div');
  el.id = 'qte-overlay';
  if (variant) el.classList.add(variant);
  el.innerHTML = `
    <div class="qte-box" role="dialog" aria-label="${aria}">
      <div class="qte-label">${title}</div>
      <div class="qte-bar">
        <div class="qte-good" style="left:${pct(left)};width:${pct(goodWidth)}"></div>
        <div class="qte-perfect" style="left:${pct(center - perfectWidth / 2)};width:${pct(perfectWidth)}"></div>
        <div class="qte-cursor"></div>
      </div>
      <div class="qte-feedback" aria-live="assertive"></div>
      <div class="qte-hint">TOQUE / ESPAÇO</div>
    </div>`;

  document.body.appendChild(el);

  // Centraliza sobre o palco, sem sair da tela
  const rect = document.getElementById('combat-stage')?.getBoundingClientRect();
  if (rect?.width) {
    const box = el.querySelector('.qte-box');
    const halfW = box.offsetWidth / 2;
    const halfH = box.offsetHeight / 2;
    const x = Math.min(Math.max(rect.left + rect.width / 2, halfW), window.innerWidth - halfW);
    const y = Math.min(Math.max(rect.top + rect.height * 0.65, halfH), window.innerHeight - halfH);
    box.style.left = `${x}px`;
    box.style.top = `${y}px`;
  }
  return el;
}

export const qteManager = {
  active: false,

  async runComboStep(comboStep, { zoneBonusPct = 0, speedPenaltyPct = 0 } = {}) {
    const cfg = GAME_CONFIG.qte;
    // Desligado ou já em execução: não concede golpe extra
    if (!cfg.enabled || this.active) return outcome('miss');
    this.active = true;

    const speed = cfg.baseSpeed * (cfg.speedMultPerHit ** comboStep) * (1 + speedPenaltyPct / 100);
    const goodWidth = Math.min(1, Math.max(
      cfg.minGoodZone,
      (cfg.baseGoodZone - comboStep * cfg.zoneDecayPerHit) * (1 + zoneBonusPct / 100),
    ));
    const perfectWidth = goodWidth * cfg.perfectFraction;
    const half = goodWidth / 2;
    const rawCenter = comboStep === 0 ? 0.5 : 0.18 + Math.random() * 0.64;
    const center = Math.min(1 - half, Math.max(half, rawCenter));

    const overlay = buildOverlay(
      { title: `COMBO x${comboStep + 1}!`, aria: 'Combo' },
      center - half, goodWidth, perfectWidth, center,
    );
    return this.runBar(overlay, { speed, center, half, perfectWidth, feedback: FEEDBACK, toOutcome: outcome });
  },

  async runParryStep(parryStreak = 0, { zoneBonusPct = 0, speedPenaltyPct = 0, enemySpd = 5 } = {}) {
    const cfg = GAME_CONFIG.qte;
    // Desligado ou já em execução: golpe inimigo segue com dano cheio
    if (!cfg.enabled || !cfg.parryEnabled || this.active) return parryOutcome('miss');
    this.active = true;

    const speed = Math.min(cfg.parrySpeedMax, cfg.parryBaseSpeed
      * (cfg.parrySpeedMultPerStreak ** parryStreak)
      * (1 + speedPenaltyPct / 100)
      * (1 + Math.max(0, enemySpd - 5) * 0.02));
    const goodWidth = Math.min(1, Math.max(
      cfg.parryMinGoodZone,
      (cfg.parryBaseGoodZone - parryStreak * cfg.parryZoneDecayPerStreak) * (1 + zoneBonusPct / 100),
    ));
    const perfectWidth = goodWidth * cfg.parryPerfectFraction;
    const half = goodWidth / 2;
    const rawCenter = parryStreak >= 1 ? 0.3 + Math.random() * 0.52 : 0.6;
    const center = Math.min(1 - half, Math.max(half, rawCenter));

    const title = parryStreak >= 1 ? `DEFENDER x${parryStreak + 1}!` : 'APARAR!';
    const overlay = buildOverlay(
      { title, aria: 'Aparar', variant: 'qte-parry' },
      center - half, goodWidth, perfectWidth, center,
    );
    return this.runBar(overlay, { speed, center, half, perfectWidth, feedback: PARRY_FEEDBACK, toOutcome: parryOutcome });
  },

  // Loop comum: cursor, entrada (toque/clique/Espaço/Enter) e resultado
  runBar(overlay, { speed, center, half, perfectWidth, feedback, toOutcome }) {
    const cfg = GAME_CONFIG.qte;
    const cursor = overlay.querySelector('.qte-cursor');

    return new Promise((resolve) => {
      const armedAt = performance.now() + cfg.armDelayMs;
      let pos = 0;
      let last = null;
      let raf = 0;
      let done = false;

      const finish = (result) => {
        if (done) return;
        done = true;
        cancelAnimationFrame(raf);
        overlay.dataset.result = result;
        overlay.querySelector('.qte-feedback').textContent = feedback[result];
        // Listeners ficam até o fim do feedback para a tecla não vazar pro combate
        setTimeout(() => {
          window.removeEventListener('keydown', onKey, true);
          window.removeEventListener('keyup', onKeyUp, true);
          overlay.remove();
          this.active = false;
          resolve(toOutcome(result));
        }, FEEDBACK_MS);
      };

      const press = () => {
        if (done || performance.now() < armedAt) return;
        const dist = Math.abs(pos - center);
        finish(dist <= perfectWidth / 2 ? 'perfect' : dist <= half ? 'good' : 'miss');
      };

      const isQteKey = (e) => e.code === 'Space' || e.key === 'Enter';
      const onKey = (e) => {
        if (!isQteKey(e)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) press();
      };
      // keyup do Espaço dispara clique em botão focado
      const onKeyUp = (e) => {
        if (!isQteKey(e)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
      };

      const frame = (now) => {
        // dt limitado: aba em segundo plano não pula a barra
        const dt = last === null ? 0 : Math.min(0.05, Math.max(0, (now - last) / 1000));
        last = now;
        pos += speed * dt;
        cursor.style.left = `${Math.min(pos, 1) * 100}%`;
        if (pos > 1) finish('miss');
        else raf = requestAnimationFrame(frame);
      };

      document.activeElement?.blur?.();
      window.addEventListener('keydown', onKey, true);
      window.addEventListener('keyup', onKeyUp, true);
      overlay.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        press();
      });
      overlay.addEventListener('click', (e) => e.stopPropagation());
      raf = requestAnimationFrame(frame);
    });
  },
};
