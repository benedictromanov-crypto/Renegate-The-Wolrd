// Gerencia a troca de telas com fade. Controller opcional: { onEnter(payload), onLeave() }
const FADE_MS = 280;
const screens = new Map();
let current = null;
let queue = Promise.resolve();

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

// Um erro no controller não pode travar a navegação
function runHook(controller, hook, payload) {
  try {
    controller?.[hook]?.(payload);
  } catch (error) {
    console.error(`[screenManager] erro em ${hook}:`, error);
  }
}

async function transition(name, payload) {
  const next = screens.get(name);

  // Mesma tela: apenas reentrega o payload
  if (current === name) {
    runHook(next.controller, 'onEnter', payload);
    return;
  }

  const prev = screens.get(current);
  if (prev) {
    prev.el.style.pointerEvents = 'none';
    prev.el.style.opacity = '0';
    await wait(FADE_MS);
    runHook(prev.controller, 'onLeave');
    prev.el.hidden = true;
    prev.el.classList.remove('is-active');
  }

  current = name;
  next.el.style.opacity = '0';
  next.el.hidden = false;
  next.el.classList.add('is-active');
  runHook(next.controller, 'onEnter', payload);
  await nextFrame();
  next.el.style.opacity = '1';
  await wait(FADE_MS);
  next.el.style.pointerEvents = '';
}

export const screenManager = {
  register(name, el, controller = null) {
    if (!el) throw new Error(`[screenManager] elemento ausente para a tela "${name}"`);
    el.hidden = true;
    el.classList.remove('is-active');
    el.style.opacity = '0';
    el.style.transition = `opacity ${FADE_MS}ms ease`;
    screens.set(name, { el, controller });
  },

  // Chamadas seguidas são enfileiradas para os fades não se atropelarem
  show(name, payload) {
    if (!screens.has(name)) {
      return Promise.reject(new Error(`[screenManager] tela não registrada: "${name}"`));
    }
    queue = queue.then(() => transition(name, payload)).catch((error) => console.error(error));
    return queue;
  },

  get current() {
    return current;
  },
};
