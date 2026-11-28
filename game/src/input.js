// Keyboard and mouse. Held keys walk, jump and mine; the mouse aims at a tile; digits 1 to 6 pick
// a hotbar block. One-shot presses (start, pause, restart, flip, mute) are queued as flags and
// taken once by the loop.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_FLIP = 8;
export const ACTION_MUTE = 16;

export function createInput(canvas, view) {
  const held = new Set();
  const mouse = { x: view.width / 2, y: view.height / 2, dig: false, place: false };
  let actions = 0;
  let slot = -1;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) {
      if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
      return;
    }
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
    if (event.code === 'KeyG') actions |= ACTION_FLIP;
    if (event.code === 'KeyM') actions |= ACTION_MUTE;
    if (/^Digit[1-6]$/.test(event.code)) slot = Number(event.code.slice(5)) - 1;
    held.add(event.code);
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
    mouse.dig = false;
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('pointermove', (event) => {
    const box = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - box.left) / box.width) * view.width;
    mouse.y = ((event.clientY - box.top) / box.height) * view.height;
  });
  canvas.addEventListener('pointerdown', (event) => {
    canvas.focus?.();
    actions |= ACTION_CONFIRM;
    if (event.button === 0) mouse.dig = true;
    if (event.button === 2) mouse.place = true;
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) mouse.dig = false;
  });
  canvas.addEventListener('pointerleave', () => {
    mouse.dig = false;
  });

  return {
    mouse,
    move() {
      const left = held.has('KeyA') || held.has('ArrowLeft');
      const right = held.has('KeyD') || held.has('ArrowRight');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    jump() {
      return held.has('KeyW') || held.has('ArrowUp') || held.has('Space');
    },
    /** True while the left button is down: hold to mine. */
    digging() {
      return mouse.dig;
    },
    takePlace() {
      const placed = mouse.place;
      mouse.place = false;
      return placed;
    },
    takeSlot() {
      const taken = slot;
      slot = -1;
      return taken;
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    clearMouse() {
      mouse.dig = false;
      mouse.place = false;
    },
  };
}
