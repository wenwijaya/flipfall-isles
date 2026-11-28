// Screenshot staging. `?shot=start|play|flip|end&seed=7` builds one fixed,
// hand-arranged moment of the game so the four renders in screenshots/ are
// repeatable: a title screen, a mid-run build, the gravity flip at work, and
// the win screen. The scenes use the game's own blocks, physics positions and
// renderer; nothing is drawn twice or faked.

import { BLOCK, FLIP, GAME_ZOOM, MIRROR_Y, PALETTE, TILE, TITLE_ZOOM, WORLD_H, WORLD_W } from './config.js';
import { hash2 } from './random.js';

function placePlayer(game, col, gravity, face) {
  const world = game.world;
  const p = game.player;
  p.gravity = gravity;
  if (gravity > 0) {
    const row = world.lowerSurface(col);
    p.x = col * TILE + TILE / 2 - p.w / 2;
    p.y = row * TILE - p.h;
  } else {
    const row = world.upperUnderside(col);
    p.x = col * TILE + TILE / 2 - p.w / 2;
    p.y = (row + 1) * TILE;
  }
  p.vx = 0;
  p.vy = 0;
  p.onGround = true;
  p.face = face;
  p.invuln = 0;
  p.anim = 0.6;
}

function zoomOf(game) {
  return game.state === 'title' ? TITLE_ZOOM : GAME_ZOOM;
}

function setCam(game, x, y) {
  const r = game.renderer;
  const zoom = zoomOf(game);
  const halfW = r.w / 2 / zoom;
  const halfH = r.h / 2 / zoom;
  const worldW = WORLD_W * TILE;
  const worldH = WORLD_H * TILE;
  game.cam.x = worldW <= halfW * 2 ? worldW / 2 : Math.max(halfW, Math.min(worldW - halfW, x));
  game.cam.y = worldH <= halfH * 2 ? worldH / 2 : Math.max(halfH, Math.min(worldH - halfH, y));
  game.camGoal.x = game.cam.x;
  game.camGoal.y = game.cam.y;
}

function aimCursor(game, tx, ty) {
  const zoom = zoomOf(game);
  const cos = Math.cos(Math.PI * game.flipAnim);
  game.hover = { x: tx, y: ty };
  game.input.mouse.inside = true;
  game.input.mouse.x = ((tx + 0.5) * TILE - game.cam.x) * zoom + game.renderer.w / 2;
  game.input.mouse.y = ((ty + 0.5) * TILE - game.cam.y) * zoom * cos + game.renderer.h / 2;
}

function sparkle(game, x, y, color, life = 1.6) {
  game.particles.push({
    x,
    y,
    vx: (hash2(x, y, 3) - 0.5) * 12,
    vy: -12 - hash2(x, y, 5) * 16,
    life,
    max: life,
    size: 2,
    color,
    gravity: 0,
    glow: true,
  });
}

function takeOre(world, n) {
  const list = world.ore.slice(0, n);
  for (const o of list) world.takeOre(o.x, o.y);
  return list;
}

/** The mid-run scene: a leaf-roofed hut, a dug shaft with a sunstone in the
 *  wall, a cellared pit, and three of the six stones already pocketed. */
function stagePlay(game) {
  const world = game.world;
  const cx = world.island.center;
  game.state = 'play';
  game.flipAnim = 0;
  game.flipTarget = 0;
  game.time = 83;
  game.sunstones = 3;
  game.selected = 2;
  game.player.lives = 3;
  game.shotClock = 2.8;

  // Three stones are already aboard.
  takeOre(world, 3);

  // A stone-and-timber shelter, its roof made of leaves.
  const bx = cx + 6;
  const base = world.lowerSurface(bx);
  for (let dx = -1; dx <= 4; dx++) {
    for (let dy = -1; dy <= 4; dy++) {
      const id = world.get(bx + dx, base + dy);
      if (id === BLOCK.LEAVES || id === BLOCK.WOOD) world.set(bx + dx, base + dy, BLOCK.AIR);
    }
  }
  for (const px of [bx, bx + 3]) {
    world.set(px, base - 1, BLOCK.WOOD);
    world.set(px, base - 2, BLOCK.WOOD);
  }
  world.set(bx + 1, base - 3, BLOCK.WOOD);
  world.set(bx + 2, base - 3, BLOCK.WOOD);
  for (let dx = -1; dx <= 4; dx++) {
    world.set(bx + dx, base - 4, BLOCK.LEAVES);
    if (dx === -1 || dx === 4) world.set(bx + dx, base - 3, BLOCK.LEAVES);
  }
  world.set(bx + 1, base - 5, BLOCK.LEAVES);
  world.set(bx + 2, base - 5, BLOCK.LEAVES);
  // a placed turf step and two cloud blocks on the watch post
  world.set(bx - 2, base - 1, BLOCK.TURF);
  world.set(bx + 5, base - 1, BLOCK.WOOD);
  world.set(bx + 5, base - 2, BLOCK.WOOD);
  world.set(bx + 5, base - 3, BLOCK.WOOD);
  world.set(bx + 5, base - 4, BLOCK.CLOUD);
  world.set(bx + 4, base - 4, BLOCK.CLOUD);
  // a squat slate hearth beside the door, with smoke rising from it
  world.set(bx - 1, base - 1, BLOCK.STONE);
  world.set(bx - 1, base - 2, BLOCK.STONE);
  world.set(bx - 2, base - 1, BLOCK.STONE);
  world.set(bx - 2, base - 2, BLOCK.SOIL);
  // path of slate leading to the door
  for (let i = 1; i <= 4; i++) world.set(bx - 3 - i, base - 1, BLOCK.STONE);

  // The open dig: a shaft down to a remaining sunstone, left exposed in the wall.
  const exposed = world.ore.find((o) => o.y > world.lowerSurface(o.x) + 1) ?? world.ore[0];
  if (exposed) {
    const top = world.lowerSurface(exposed.x);
    for (let y = top; y < exposed.y; y++) world.set(exposed.x, y, BLOCK.AIR);
    world.set(exposed.x + 1, exposed.y, BLOCK.AIR);
    world.set(exposed.x - 1, exposed.y, BLOCK.AIR);
    for (let i = 0; i < 4; i++) {
      sparkle(game, (exposed.x + 0.3 + i * 0.1) * TILE, exposed.y * TILE + 4, PALETTE.sunCore, 2.2);
    }
  }

  // A shallow pit on the other side, with slate walls.
  for (let dx = -2; dx <= 0; dx++) {
    for (let dy = 0; dy <= 2; dy++) world.set(cx - 7 + dx, base + dy, BLOCK.AIR);
  }

  placePlayer(game, cx + 3, 1, 1);
  setCam(game, (bx - 1) * TILE, 41 * TILE);
  game.toast = null;
  aimCursor(game, bx, base - 2);
  for (let i = 0; i < 8; i++) sparkle(game, (bx + 2) * TILE + i, (base - 5) * TILE, PALETTE.turfLight, 1.8);
}

/** The gravity flipped: standing on the mirrored isle's underside, the view
 *  turned over, a dug pocket in the ceiling showing sunstone. */
function stageFlip(game) {
  const world = game.world;
  const cx = world.island.center;
  game.state = 'play';
  game.flipAnim = 1;
  game.flipTarget = 1;
  game.time = 134;
  game.sunstones = 4;
  game.selected = 3;
  game.player.lives = 2;
  game.shotClock = 3.4;

  // Four stones pulled from the pair: the three lower seams and one mirror seam.
  const lower = takeOre(world, 3);
  const first = lower[0];
  if (first) world.takeOre(first.x, MIRROR_Y - first.y);

  const col = cx - 7;
  const underside = world.upperUnderside(col);
  if (underside < 0) return;
  const row = underside;

  // A dug pocket in the underside, revealing amber in the stone.
  for (let dx = 1; dx <= 4; dx++) {
    for (let dy = 1; dy <= 2; dy++) world.set(col + dx, row - dy, BLOCK.AIR);
  }
  world.set(col + 3, row - 3, BLOCK.SUNSTONE + FLIP);
  world.set(col + 2, row - 3, BLOCK.STONE + FLIP);
  world.set(col + 4, row - 3, BLOCK.STONE + FLIP);
  for (let i = 0; i < 6; i++) {
    sparkle(game, (col + 3.2) * TILE + i, (row - 3) * TILE + 6, PALETTE.sun, 2.6);
  }

  // A hanging jetty of wood and cloud, placed by the player from underneath.
  world.set(col + 5, row + 1, BLOCK.WOOD + FLIP);
  world.set(col + 6, row + 1, BLOCK.WOOD + FLIP);
  world.set(col + 6, row + 2, BLOCK.CLOUD + FLIP);
  world.set(col + 7, row + 1, BLOCK.CLOUD + FLIP);
  world.set(col + 2, row + 1, BLOCK.WOOD + FLIP);
  world.set(col + 1, row + 1, BLOCK.WOOD + FLIP);
  world.set(col + 1, row + 2, BLOCK.CLOUD + FLIP);

  placePlayer(game, col, -1, 1);
  game.player.anim = 0.9;
  setCam(game, game.player.cx - 40, 470);
  game.toast = { text: 'GRAVITY FLIPPED — THE SKY IS FLOOR', time: 2.4 };
  aimCursor(game, col + 3, row - 3);
  for (let i = 0; i < 10; i++) {
    sparkle(game, (col - 2 + i) * TILE, (row - 1) * TILE + i * 2, PALETTE.mint, 2.2);
  }
}

export function applyShot(game, name) {
  game.shotMode = true;
  game.shotClock = 2.8;
  game.particles.length = 0;
  game.toast = null;
  game.flash = 0;
  game.shake = 0;
  game.input.mouse.inside = false;
  game.input.clear();

  if (name === 'start') {
    game.state = 'title';
    game.shotClock = 2.35;
    game.flipAnim = 0;
    game.flipTarget = 0;
    game.player.gravity = 1;
    game.sunstones = 0;
    game.time = 0;
    placePlayer(game, game.world.island.center - 8, 1, 1);
    setCam(game, game.world.island.center * TILE, 32.5 * TILE);
    return;
  }

  if (name === 'play') {
    stagePlay(game);
    return;
  }

  if (name === 'flip') {
    stageFlip(game);
    return;
  }

  if (name === 'end') {
    const world = game.world;
    game.state = 'won';
    game.flipAnim = 0;
    game.flipTarget = 0;
    game.time = 232;
    game.sunstones = 6;
    game.player.lives = 3;
    game.selected = 5;
    game.shotClock = 5.1;
    takeOre(world, 6);
    const portal = world.openPortal();
    placePlayer(game, portal.cx, 1, 1);
    game.player.x = (portal.cx + 0.5) * TILE - game.player.w / 2;
    game.player.y = (portal.y + portal.h) * TILE - game.player.h - 1;
    setCam(game, portal.cx * TILE, 39 * TILE);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      sparkle(
        game,
        (portal.cx + 0.5) * TILE + Math.cos(a) * (22 + (i % 4) * 9),
        (portal.y + 2) * TILE + Math.sin(a) * (26 + (i % 3) * 8),
        i % 2 ? PALETTE.portal : PALETTE.sun,
        2.6,
      );
    }
    game.toast = null;
  }
}

/** The four scenes listed in shots.json. */
export const SHOT_NAMES = ['start', 'play', 'flip', 'end'];

/** A tiny parse of the query string, so main.js does not reach for URLSearchParams. */
export function shotFromSearch(search) {
  const params = {};
  for (const part of search.replace(/^\?/, '').split('&')) {
    if (!part) continue;
    const [k, v = ''] = part.split('=');
    params[decodeURIComponent(k)] = decodeURIComponent(v);
  }
  const shot = params.shot;
  const seed = Number(params.seed);
  return {
    shot: SHOT_NAMES.includes(shot) ? shot : null,
    seed: Number.isFinite(seed) && seed > 0 ? Math.floor(seed) : 7,
  };
}

