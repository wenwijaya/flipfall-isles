// The sky-miner: a small box body with tile collisions, a walk cycle, a jump with a little coyote
// time, and gravity that can point either way. Coordinates are tiles, in world space.

import { BLOCKS, COYOTE, PLAYER, WORLD } from './config.js';

function solidAt(world, tx, ty) {
  return BLOCKS[world.get(tx, ty)].solid;
}

/** Does the miner's whole box sit in free air at its current position? */
function fits(player, world) {
  const x0 = Math.floor(player.x + 0.02);
  const x1 = Math.floor(player.x + player.w - 0.02);
  const y0 = Math.floor(player.y + 0.02);
  const y1 = Math.floor(player.y + player.h - 0.02);
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) if (solidAt(world, x, y)) return false;
  }
  return true;
}

export function createPlayer(world) {
  const p = {
    x: world.spawn.x,
    y: world.spawn.y,
    w: PLAYER.width,
    h: PLAYER.height,
    vx: 0,
    vy: 0,
    face: 1,
    onGround: false,
    coyote: 0,
    walk: 0,
    swing: 0,
    gravity: 1,
    spawn: { x: world.spawn.x, y: world.spawn.y },
    /** 0..1: how far the pickaxe is through a swing, driven by the game while mining. */
    pick: 0,
  };
  return p;
}

/** Put the miner back on its spawn, at rest, gravity down. */
export function respawn(player) {
  player.x = player.spawn.x;
  player.y = player.spawn.y;
  player.vx = 0;
  player.vy = 0;
  player.gravity = 1;
  player.onGround = false;
  player.coyote = 0;
}

function moveX(player, world, dx) {
  player.x += dx;
  const top = Math.floor(player.y + 0.03);
  const bottom = Math.floor(player.y + player.h - 0.03);
  if (dx > 0) {
    const tx = Math.floor(player.x + player.w - 0.001);
    for (let ty = top; ty <= bottom; ty += 1) {
      if (solidAt(world, tx, ty)) {
        player.x = tx - player.w;
        player.vx = 0;
        break;
      }
    }
  } else if (dx < 0) {
    const tx = Math.floor(player.x + 0.001);
    for (let ty = top; ty <= bottom; ty += 1) {
      if (solidAt(world, tx, ty)) {
        player.x = tx + 1;
        player.vx = 0;
        break;
      }
    }
  }
}

function moveY(player, world, dy) {
  player.y += dy;
  player.onGround = false;
  const left = Math.floor(player.x + 0.03);
  const right = Math.floor(player.x + player.w - 0.03);
  if (dy > 0) {
    const ty = Math.floor(player.y + player.h - 0.001);
    for (let tx = left; tx <= right; tx += 1) {
      if (solidAt(world, tx, ty)) {
        player.y = ty - player.h;
        player.vy = 0;
        if (player.gravity > 0) player.onGround = true;
        break;
      }
    }
  } else if (dy < 0) {
    const ty = Math.floor(player.y + 0.001);
    for (let tx = left; tx <= right; tx += 1) {
      if (solidAt(world, tx, ty)) {
        player.y = ty + 1;
        player.vy = 0;
        if (player.gravity < 0) player.onGround = true;
        break;
      }
    }
  }
}

/**
 * Advance the miner by `dt` seconds. `controls.move` is -1, 0 or 1; `controls.jump` is held;
 * `gravity` is 1 (down) or -1 (up). Movement is resolved one axis at a time against solid tiles.
 */
export function stepPlayer(player, world, dt, controls, gravity) {
  player.gravity = gravity;
  const target = controls.move * PLAYER.speed;
  const accel = player.onGround ? 60 : 32;
  const delta = target - player.vx;
  const grip = Math.min(1, accel * dt);
  player.vx += delta * grip;
  if (Math.abs(player.vx) < 0.02) player.vx = 0;
  if (controls.move !== 0) player.face = controls.move > 0 ? 1 : -1;

  // Gravity, capped so a long fall stays readable.
  player.vy += PLAYER.gravity * gravity * dt;
  const cap = PLAYER.maxFall;
  if (gravity > 0) player.vy = Math.min(player.vy, cap);
  else player.vy = Math.max(player.vy, -cap);

  if (player.onGround) player.coyote = COYOTE;
  else player.coyote = Math.max(0, player.coyote - dt);
  if (controls.jump && player.coyote > 0) {
    player.vy = -PLAYER.jump * gravity;
    player.onGround = false;
    player.coyote = 0;
  }

  moveX(player, world, player.vx * dt);
  // A one-block lip should not stop a walk: lift the miner over it if there is room.
  if (controls.move !== 0 && player.vx === 0 && player.onGround) {
    const restY = player.y;
    player.y += gravity > 0 ? -1 : 1;
    if (!fits(player, world)) player.y = restY;
    else {
      const restX = player.x;
      moveX(player, world, controls.move * PLAYER.speed * dt * 1.4);
      if (player.x === restX) player.y = restY;
    }
  }
  moveY(player, world, player.vy * dt);

  // Keep the miner inside the world's sides.
  player.x = Math.min(WORLD.width - player.w, Math.max(0, player.x));

  if (player.onGround && Math.abs(player.vx) > 0.4) player.walk += dt * (6 + Math.abs(player.vx));
  else player.walk += dt * 1.2;
  player.pick = player.pick > 0 ? Math.max(0, player.pick - dt * 3.2) : 0;
}

/** The miner's box in tiles, as the game and the world need it. */
export function playerBox(player) {
  return { x: player.x, y: player.y, w: player.w, h: player.h };
}

/** Centre of the miner, in tiles. */
export function playerCenter(player) {
  return { x: player.x + player.w / 2, y: player.y + player.h / 2 };
}
