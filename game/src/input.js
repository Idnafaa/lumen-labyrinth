// Hands on the controls.
//
// Steering keys (WASD and the arrows) are tracked as a held set so the
// world can poll "which way right now?" each tick; one-shot keys (Enter,
// R, N, M, P) accumulate into an action bitmask the shell drains per
// frame. Pointer presses on the canvas are translated into logical
// 1280x720 coordinates and handed to the shell, which decides what a
// click means on the current screen.

export const ACT_CONFIRM = 1;
export const ACT_RESTART = 2;
export const ACT_NEW = 4;
export const ACT_MUTE = 8;
export const ACT_PAUSE = 16;

const STEER = {
  ArrowUp: { dx: 0, dy: -1 },
  KeyW: { dx: 0, dy: -1 },
  ArrowRight: { dx: 1, dy: 0 },
  KeyD: { dx: 1, dy: 0 },
  ArrowDown: { dx: 0, dy: 1 },
  KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  KeyA: { dx: -1, dy: 0 },
};

const ONE_SHOT = {
  Enter: ACT_CONFIRM,
  Space: ACT_CONFIRM,
  KeyR: ACT_RESTART,
  KeyN: ACT_NEW,
  KeyM: ACT_MUTE,
  KeyP: ACT_PAUSE,
  Escape: ACT_PAUSE,
};

export function makeInput(canvas, onPointer) {
  const down = new Set(); // steering codes currently held, in press order
  let pending = 0;

  window.addEventListener('keydown', (event) => {
    if (STEER[event.code]) {
      down.add(event.code);
      event.preventDefault();
    } else if (ONE_SHOT[event.code]) {
      pending |= ONE_SHOT[event.code];
      if (event.code === 'Enter' || event.code === 'Space') event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => down.delete(event.code));
  window.addEventListener('blur', () => down.clear());

  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    onPointer(
      (event.clientX - rect.left) * (canvas.width / rect.width),
      (event.clientY - rect.top) * (canvas.height / rect.height),
    );
  });

  /** Steering direction held right now; the most recent press wins. */
  function heldDir() {
    const codes = [...down].reverse();
    for (const code of codes) if (STEER[code]) return STEER[code];
    return null;
  }

  /** Take (and clear) the one-shot actions pressed since last frame. */
  function drainActions() {
    const taken = pending;
    pending = 0;
    return taken;
  }

  return { heldDir, drainActions };
}
