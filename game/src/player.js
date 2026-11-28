// The little sky-delver. A small axis-aligned box with snappy horizontal
// movement, buffered jumps, and a gravity sign that the whole world obeys.
// Collision is resolved one axis at a time against the tile grid.

import {
  COYOTE_TIME,
  GRAVITY,
  JUMP_BUFFER,
  JUMP_SPEED,
  LIVES,
  MAX_FALL,
  MOVE_SPEED,
  TILE,
} from './config.js';

export class Player {
  constructor(world) {
    this.w = 11;
    this.h = 26;
    this.lives = LIVES;
    this.reset(world);
  }

  reset(world) {
    const spot = world.findSpawn(world.island.center * TILE, 1, this.w, this.h);
    this.x = spot.x;
    this.y = spot.y;
    this.vx = 0;
    this.vy = 0;
    this.gravity = 1;
    this.onGround = false;
    this.face = 1;
    this.anim = 0;
    this.coyote = 0;
    this.buffer = 0;
    this.invuln = 0;
    this.hurtFlash = 0;
    this.lives = LIVES;
    this.events = { jumped: false, landed: false };
  }

  get cx() {
    return this.x + this.w / 2;
  }

  get cy() {
    return this.y + this.h / 2;
  }

  rect() {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  overlapsRect(r) {
    return this.x < r.x + r.w && this.x + this.w > r.x && this.y < r.y + r.h && this.y + this.h > r.y;
  }

  respawn(world, gravity = this.gravity, px = world.island.center * TILE) {
    const spot = world.findSpawn(px, gravity, this.w, this.h);
    this.gravity = gravity;
    this.x = spot.x;
    this.y = spot.y;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.invuln = 1.15;
  }

  /** Flips the pull of the world: the drop direction, the view and the pose. */
  flip() {
    this.gravity *= -1;
    this.onGround = false;
    this.coyote = 0;
    this.vy = -this.gravity * 84;
  }

  update(dt, world, axis, jumpPressed) {
    this.events.jumped = false;
    this.events.landed = false;
    this.invuln = Math.max(0, this.invuln - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);

    if (jumpPressed) this.buffer = JUMP_BUFFER;
    this.buffer = Math.max(0, this.buffer - dt);
    this.coyote = Math.max(0, this.coyote - dt);

    const g = this.gravity;
    if (axis !== 0) this.face = axis;

    // Horizontal motion is instant and frictionless in the air too: the little
    // delver answers the very first frame a key goes down.
    this.vx = axis * MOVE_SPEED;
    if (this.vx !== 0) this.anim += dt * 9;
    else this.anim += dt * 1.4;

    if (this.onGround) this.coyote = COYOTE_TIME;
    if (this.buffer > 0 && this.coyote > 0) {
      this.vy = -g * JUMP_SPEED;
      this.buffer = 0;
      this.coyote = 0;
      this.onGround = false;
      this.events.jumped = true;
    }

    this.vy += g * GRAVITY * dt;
    this.vy = Math.max(-MAX_FALL, Math.min(MAX_FALL, this.vy));

    this.onGround = false;
    this.moveHorizontal(world, this.vx * dt);
    this.moveVertical(world, this.vy * dt);
  }

  moveHorizontal(world, dx) {
    if (dx === 0) return;
    this.x += dx;
    const y0 = Math.floor((this.y + 0.5) / TILE);
    const y1 = Math.floor((this.y + this.h - 0.5) / TILE);
    if (dx > 0) {
      const col = Math.floor((this.x + this.w) / TILE);
      for (let y = y0; y <= y1; y++) {
        if (world.isSolid(col, y)) {
          this.x = col * TILE - this.w - 0.01;
          this.vx = 0;
          break;
        }
      }
    } else {
      const col = Math.floor(this.x / TILE);
      for (let y = y0; y <= y1; y++) {
        if (world.isSolid(col, y)) {
          this.x = (col + 1) * TILE + 0.01;
          this.vx = 0;
          break;
        }
      }
    }
  }

  moveVertical(world, dy) {
    if (dy === 0) return;
    this.y += dy;
    const x0 = Math.floor((this.x + 0.5) / TILE);
    const x1 = Math.floor((this.x + this.w - 0.5) / TILE);
    if (dy > 0) {
      const row = Math.floor((this.y + this.h) / TILE);
      for (let x = x0; x <= x1; x++) {
        if (world.isSolid(x, row)) {
          this.y = row * TILE - this.h - 0.01;
          this.vy = 0;
          if (this.gravity > 0) this.onGround = true;
          break;
        }
      }
    } else {
      const row = Math.floor(this.y / TILE);
      for (let x = x0; x <= x1; x++) {
        if (world.isSolid(x, row)) {
          this.y = (row + 1) * TILE + 0.01;
          this.vy = 0;
          if (this.gravity < 0) this.onGround = true;
          break;
        }
      }
    }
  }

  /** Point a ray at the tile under a world pixel, within reach. */
  withinReach(wx, wy) {
    const dx = wx - this.cx;
    const dy = wy - this.cy;
    return dx * dx + dy * dy <= (7.5 * TILE) * (7.5 * TILE);
  }
}
