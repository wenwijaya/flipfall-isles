// Keyboard and mouse collection. The Input object owns no game rules: it keeps
// the held keys, the pointer's canvas position and its buttons, and hands the
// discrete presses (flip, pause, restart, hotbar) straight to the game.

const MOVE_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD']);
const NOT_HELD = new Set(['KeyG', 'KeyP', 'KeyR', 'Enter', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6']);

export class Input {
  constructor(canvas, game) {
    this.canvas = canvas;
    this.game = game;
    this.keys = new Set();
    this.jumpQueued = false;
    this.mouse = { x: 0, y: 0, left: false, right: false, inside: false };
    // A quick click can go down and up between two frames; these keep it.
    this.clickedLeft = false;
    this.clickedRight = false;
    this.attached = false;
    this.attach();
  }

  attach() {
    if (this.attached) return;
    this.attached = true;

    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.clear());

    this.canvas.addEventListener('mousemove', (e) => this.trackPointer(e));
    this.canvas.addEventListener('mousedown', (e) => this.onPointerDown(e));
    window.addEventListener('mouseup', (e) => this.onPointerUp(e));
    this.canvas.addEventListener('mouseleave', () => {
      this.mouse.inside = false;
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('pointerdown', () => this.game.audio.unlock());
  }

  onKeyDown(e) {
    if (MOVE_KEYS.has(e.code)) e.preventDefault();
    if (NOT_HELD.has(e.code)) e.preventDefault();
    this.keys.add(e.code);
    if (e.repeat) return;
    if (e.code === 'Space' || e.code === 'KeyW') this.jumpQueued = true;
    this.game.audio.unlock();
    this.game.onKey(e.code);
  }

  trackPointer(e) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouse.x = e.clientX - rect.left;
    this.mouse.y = e.clientY - rect.top;
    this.mouse.inside = true;
  }

  onPointerDown(e) {
    e.preventDefault();
    this.trackPointer(e);
    this.game.audio.unlock();
    if (e.button === 0) {
      this.mouse.left = true;
      this.clickedLeft = true;
    }
    if (e.button === 2) {
      this.mouse.right = true;
      this.clickedRight = true;
    }
    this.game.onPointerDown(e.button);
  }

  onPointerUp(e) {
    if (e.button === 0) this.mouse.left = false;
    if (e.button === 2) this.mouse.right = false;
  }

  axis() {
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft');
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight');
    return (right ? 1 : 0) - (left ? 1 : 0);
  }

  consumeJump() {
    const queued = this.jumpQueued;
    this.jumpQueued = false;
    return queued;
  }

  /** The mouse buttons pressed since the last frame, held or not. */
  consumeClicks() {
    const clicks = { left: this.clickedLeft, right: this.clickedRight };
    this.clickedLeft = false;
    this.clickedRight = false;
    return clicks;
  }

  clear() {
    this.keys.clear();
    this.mouse.left = false;
    this.mouse.right = false;
    this.clickedLeft = false;
    this.clickedRight = false;
    this.jumpQueued = false;
  }
}
