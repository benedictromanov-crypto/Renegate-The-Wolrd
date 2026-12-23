// Tela cheia e trava de orientação horizontal
let landscapeLocked = false;

const fullscreenElement = () => document.fullscreenElement ?? document.webkitFullscreenElement ?? null;

export const isFullscreen = () => Boolean(fullscreenElement());
export const isLandscapeLocked = () => landscapeLocked;

// Sair da tela cheia solta a trava de orientação no navegador
function syncLock() {
  if (!isFullscreen()) landscapeLocked = false;
}
document.addEventListener('fullscreenchange', syncLock);
document.addEventListener('webkitfullscreenchange', syncLock);

export async function toggleFullscreen() {
  const el = document.documentElement;
  const unsupported = { ok: false, message: 'Tela cheia não suportada neste navegador.' };
  try {
    if (isFullscreen()) {
      const exit = document.exitFullscreen ?? document.webkitExitFullscreen;
      if (!exit) return unsupported;
      await exit.call(document);
    } else {
      const request = el.requestFullscreen ?? el.webkitRequestFullscreen;
      if (!request) return unsupported;
      await request.call(el);
    }
    return { ok: true };
  } catch (error) {
    console.warn('[displayControls] tela cheia:', error);
    return { ok: false, message: 'O navegador bloqueou a tela cheia.' };
  }
}

export async function toggleLandscape() {
  const orientation = window.screen?.orientation;
  const unsupported = { ok: false, message: 'Modo horizontal não suportado neste aparelho.' };

  if (landscapeLocked) {
    try {
      orientation.unlock();
    } catch (error) {
      console.warn('[displayControls] unlock:', error);
    }
    landscapeLocked = false;
    return { ok: true };
  }

  if (!orientation?.lock) return unsupported;

  // O Android Chrome só permite travar a orientação em tela cheia
  const enteredHere = !isFullscreen();
  if (enteredHere) {
    const result = await toggleFullscreen();
    if (!result.ok) return result;
  }
  try {
    await orientation.lock('landscape');
    landscapeLocked = true;
    return { ok: true };
  } catch (error) {
    console.warn('[displayControls] lock:', error);
    if (enteredHere && isFullscreen()) await toggleFullscreen();
    return unsupported;
  }
}
