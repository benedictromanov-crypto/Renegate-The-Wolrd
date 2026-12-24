import { loadSave, updatePrefs } from './storage.js';

const MAX_GAIN = 0.32;

let ctx = null;
let master = null;
let noiseBuffer = null;
let muted = readMuted();

function readMuted() {
  try {
    return Boolean(loadSave()?.prefs?.muted);
  } catch {
    return false;
  }
}

function createContext() {
  const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioCtx) return false;
  try {
    ctx = new AudioCtx();
    // compressor evita clipping quando vários efeitos se sobrepõem
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.ratio.value = 12;
    limiter.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(limiter);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return true;
  } catch {
    ctx?.close?.()?.catch?.(() => {});
    ctx = master = noiseBuffer = null;
    return false;
  }
}

function envelope(start, duration, gain, attack) {
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(Math.min(gain, MAX_GAIN), start + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  amp.connect(master);
  return amp;
}

function tone({ freq, to = freq, dur, gain = 0.2, type = 'sine', at = 0, attack = 0.008 }) {
  const start = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + dur);
  osc.connect(envelope(start, dur, gain, attack));
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

function noise({ freq, to = freq, dur, gain = 0.2, filter = 'bandpass', q = 1, at = 0, attack = 0.005 }) {
  const start = ctx.currentTime + at;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer;
  source.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = filter;
  band.Q.value = q;
  band.frequency.setValueAtTime(freq, start);
  band.frequency.exponentialRampToValueAtTime(to, start + dur);
  source.connect(band);
  band.connect(envelope(start, dur, gain, attack));
  source.start(start);
  source.stop(start + dur + 0.02);
}

const SFX = {
  swordThrust() {
    noise({ freq: 900, to: 4200, dur: 0.16, gain: 0.28, q: 2, attack: 0.03 });
    tone({ freq: 1800, to: 900, dur: 0.12, gain: 0.08, type: 'triangle', at: 0.08 });
  },
  slimeHit() {
    tone({ freq: 260, to: 70, dur: 0.18, gain: 0.3 });
    noise({ freq: 700, to: 180, dur: 0.14, gain: 0.18, filter: 'lowpass', q: 6 });
  },
  ghoulHit() {
    tone({ freq: 150, to: 62, dur: 0.24, gain: 0.22, type: 'sawtooth' });
    noise({ freq: 500, to: 250, dur: 0.18, gain: 0.16 });
  },
  wraithHit() {
    tone({ freq: 620, to: 210, dur: 0.45, gain: 0.14, attack: 0.08 });
    tone({ freq: 637, to: 222, dur: 0.45, gain: 0.14, attack: 0.08 });
    noise({ freq: 2500, to: 800, dur: 0.4, gain: 0.08, q: 5, attack: 0.1 });
  },
  skeletonHit() {
    [0, 0.045, 0.095].forEach((at, i) => {
      noise({ freq: 1900 - i * 300, dur: 0.05, gain: 0.28, q: 9, at });
      tone({ freq: 420 - i * 60, dur: 0.05, gain: 0.1, type: 'square', at });
    });
  },
  armorHit() {
    noise({ freq: 3000, dur: 0.07, gain: 0.24, filter: 'highpass' });
    [523, 1244, 1975].forEach((freq) => tone({ freq, dur: 0.32, gain: 0.09, type: 'triangle' }));
  },
  critHit() {
    noise({ freq: 2400, to: 300, dur: 0.22, gain: 0.3 });
    tone({ freq: 180, to: 45, dur: 0.3, gain: 0.32 });
    tone({ freq: 880, to: 1760, dur: 0.18, gain: 0.12, type: 'square', at: 0.05 });
  },
  heartbeat() {
    // tum-tum: segunda batida mais fraca
    tone({ freq: 72, to: 42, dur: 0.16, gain: 0.3, attack: 0.02 });
    tone({ freq: 62, to: 36, dur: 0.2, gain: 0.22, at: 0.22, attack: 0.02 });
  },
  parryClang() {
    noise({ freq: 5200, dur: 0.05, gain: 0.3, filter: 'highpass', attack: 0.002 });
    [1480, 2217, 3520].forEach((freq, i) => {
      tone({ freq, dur: 0.28 - i * 0.05, gain: 0.14 - i * 0.03, type: 'triangle', attack: 0.002 });
    });
  },
  miss() {
    noise({ freq: 1400, to: 350, dur: 0.22, gain: 0.14, attack: 0.07 });
  },
  uiClick() {
    tone({ freq: 740, to: 520, dur: 0.05, gain: 0.14, type: 'triangle', attack: 0.003 });
  },
  descend() {
    tone({ freq: 220, to: 55, dur: 0.9, gain: 0.22, type: 'triangle', attack: 0.05 });
    noise({ freq: 600, to: 90, dur: 0.9, gain: 0.14, filter: 'lowpass', attack: 0.15 });
  },
  deathBell() {
    // parciais inarmônicos dão o timbre de sino
    [[98, 0.3, 3.2], [196, 0.18, 2.6], [233, 0.13, 2.2], [294, 0.08, 1.6], [392, 0.07, 1.2]]
      .forEach(([freq, gain, dur]) => tone({ freq, gain, dur }));
    noise({ freq: 1200, dur: 0.08, gain: 0.1 });
  },
  victoryChord() {
    [261.63, 329.63, 392, 523.25].forEach((freq, i) => {
      tone({ freq, dur: 1.4 - i * 0.09, gain: 0.14, type: 'triangle', at: i * 0.09, attack: 0.03 });
    });
  },
};

export const audioManager = {
  unlock() {
    if (!ctx && !createContext()) return false;
    if (ctx.state !== 'running') ctx.resume?.()?.catch?.(() => {});
    return true;
  },

  setMuted(value) {
    muted = Boolean(value);
    if (master) master.gain.setValueAtTime(muted ? 0 : 1, ctx.currentTime);
    try {
      updatePrefs({ muted });
    } catch {
      // armazenamento indisponível: mantém só em memória
    }
  },

  isMuted() {
    return muted;
  },

  toggleMute() {
    this.setMuted(!muted);
    return muted;
  },

  play(sfxName) {
    if (muted || !ctx || !Object.hasOwn(SFX, sfxName)) return false;
    try {
      SFX[sfxName]();
      return true;
    } catch {
      return false;
    }
  },
};
