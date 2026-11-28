// The screenshot scenes behind ?shot=start|play|flip|end. Each one starts a fresh world from the
// seed and drives the real rules forward - mining, placing, falling - so the same seed always gives
// the same frame.

import { AIR, CLOUD, DEEPSTONE, DIRT, GRASS, SAND, STONE } from './config.js';
import { MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

/** Hold the controls for `seconds` of play. */
function play(game, seconds, controls = {}) {
  const dt = 1 / 60;
  const full = { move: 0, jump: false, dig: false, place: false, slot: -1, pointer: null, ...controls };
  for (let t = 0; t < seconds; t += dt) game.step(dt, full);
}

/**
 * Put the miner's feet on the first solid tile at or below `fromY` in a column (the main isle, not
 * the mirrored one overhead), and let the camera settle.
 */
const GROUND = new Set([GRASS, DIRT, STONE, SAND, DEEPSTONE, CLOUD]);

function standAt(game, tx, fromY = 16) {
  for (let y = fromY; y < game.world.height; y += 1) {
    if (GROUND.has(game.world.get(tx, y))) {
      game.player.x = tx + 0.1;
      game.player.y = y - game.player.h;
      game.player.vx = 0;
      game.player.vy = 0;
      break;
    }
  }
  for (let i = 0; i < 12; i += 1) play(game, 1 / 60);
  game.snapCamera();
}

/** Mine a tile as if the miner had aimed at it, if it is worth mining. */
function mineTile(game, tx, ty) {
  const kind = game.world.get(tx, ty);
  if (kind === AIR) return;
  game.breakTile(tx, ty);
}

/** The two sunstones the staged run has already found. */
function collectTwo(game) {
  const spots = game.world.sunstones;
  for (const index of [0, 2]) {
    const gem = spots[index];
    if (gem && !gem.found) mineTile(game, gem.x, gem.y);
  }
  game.run.messageTime = 0;
}

/** A short mined patch beside the miner, plus one block placed back down. */
function stageDigging(game) {
  const p = game.player;
  const tx = Math.floor(p.x + p.w / 2);
  let groundY = Math.round(p.y + p.h);
  for (let i = 0; i < 3; i += 1) {
    mineTile(game, tx + 1, groundY - i);
    mineTile(game, tx + 2, groundY - i);
  }
  mineTile(game, tx + 1, groundY);
  mineTile(game, tx + 2, groundY);
  mineTile(game, tx + 3, groundY - 1);
  mineTile(game, tx + 3, groundY);
  // And build a two-block step back up, so the pack is not empty and a block shows in the world.
  game.run.inventory[DIRT] = Math.max(4, game.run.inventory[DIRT] ?? 0);
  game.run.slot = 0;
  game.placeBlock(tx + 3, groundY - 2);
  game.run.inventory[STONE] = Math.max(3, game.run.inventory[STONE] ?? 0);
  game.run.slot = 1;
  game.placeBlock(tx + 3, groundY - 3);
  game.run.slot = 0;
}

/**
 * Set `game` to the named scene (start, play, flip or end; anything else is start). Returns the best
 * time to show, kept for the renderer's signature.
 */
export function stageShot(name, game) {
  game.reset();
  if (name !== 'play' && name !== 'flip' && name !== 'end') {
    game.mode = MODE_TITLE;
    game.snapCamera();
    return 0;
  }
  game.mode = MODE_PLAY;
  game.snapCamera();
  collectTwo(game);

  if (name === 'flip') {
    standAt(game, 54);
    game.flipGravity();
    game.flipAnim = 1;
    game.flipFlash = 0;
    game.shake = 0;
    game.player.x = 54.4;
    game.player.y = 17.4;
    game.player.vy = -5.5;
    game.player.vx = 1.6;
    for (let i = 0; i < 18; i += 1) {
      game.player.y += game.player.vy / 60;
      game.player.x += game.player.vx / 60;
    }
    game.camera.x = game.player.x + game.player.w / 2;
    game.camera.y = game.player.y + game.player.h / 2 + 0.6;
    game.snapCamera();
    game.snapCamera();
    game.run.messageTime = 0;
    game.pointer = { x: 57.5, y: 13.5 };
    game.updateTarget();
    return 0;
  }

  if (name === 'end') {
    for (const gem of game.world.sunstones) gem.found = true;
    game.run.gems = game.world.sunstones.length;
    game.run.portalOpen = true;
    game.run.time = 214.4;
    game.run.mined = 63;
    game.run.lives = 2;
    standAt(game, game.world.portal.x - 2);
    game.player.x = game.world.portal.x - 1.4;
    game.snapCamera();
    // Frame the lit portal to the left of the win panel rather than beneath it.
    game.camera.x = game.world.portal.x + 13;
    game.shake = 0;
    game.flipFlash = 0;
    game.mode = MODE_WON;
    game.pointer = { x: game.world.portal.x + 0.5, y: game.world.portal.y + 0.5 };
    game.updateTarget();
    return 0;
  }

  standAt(game, 56);
  stageDigging(game);
  game.pointer = { x: game.player.x + 2.6, y: game.player.y + 2.2 };
  game.updateTarget();
  game.run.time = 96.3;
  game.run.messageTime = 0;
  return 0;
}
