// The run: world + miner + inventory + lives, the mining and placing rules, the gravity flip, the
// sunstone and portal logic, particles and the camera. `step` advances one fixed tick of play.

import {
  AIR, BLOCKS, FLIP_TIME, HOTBAR, LIVES, PORTAL, REACH, STORM_TOP, SUNSTONE, TILE, VIEW, WORLD,
} from './config.js';
import { createPlayer, playerCenter, respawn, stepPlayer } from './player.js';
import { createWorld } from './world.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_WON = 'won';
export const MODE_LOST = 'lost';

const HALF_W = VIEW.width / 2 / TILE;
const HALF_H = VIEW.height / 2 / TILE;

export function createGame(seed, audio) {
  const game = {
    seed,
    audio,
    world: null,
    player: null,
    mode: MODE_TITLE,
    hotbar: HOTBAR,
    run: null,
    gravity: 1,
    flipAnim: 0,
    flipTarget: 0,
    flipFlash: 0,
    camera: { x: 0, y: 0 },
    shake: 0,
    shakeX: 0,
    shakeY: 0,
    particles: [],
    mining: { tx: -1, ty: -1, progress: 0 },
    target: null,
    pointer: null,
    settleTimer: 0,
    walkSound: 0,
  };

  game.reset = function reset() {
    game.world = createWorld(game.seed);
    game.player = createPlayer(game.world);
    game.run = {
      time: 0,
      mined: 0,
      gems: 0,
      lives: LIVES,
      slot: 0,
      inventory: Object.fromEntries(HOTBAR.map((k) => [k, 0])),
      portalOpen: false,
      message: '',
      messageTime: 0,
    };
    game.gravity = 1;
    game.flipAnim = 0;
    game.flipTarget = 0;
    game.flipFlash = 0;
    game.particles.length = 0;
    game.mining.tx = -1;
    game.mining.progress = 0;
    game.mode = MODE_TITLE;
    game.camera.x = game.player.x + game.player.w / 2;
    game.camera.y = game.player.y + game.player.h / 2;
    clampCamera();
    game.pointer = { x: game.player.x + 1.5, y: game.player.y + 1 };
  };

  function clampCamera() {
    game.camera.x = Math.min(WORLD.width - HALF_W, Math.max(HALF_W, game.camera.x));
    // Above the world's middle the sky is open, so the camera may drift up to the islands
    // themselves when gravity is flipped.
    game.camera.y = Math.min(WORLD.height - HALF_H, Math.max(7, game.camera.y));
  }

  game.snapCamera = function snapCamera() {
    game.camera.x = game.player.x + game.player.w / 2;
    game.camera.y = game.player.y + game.player.h / 2;
    clampCamera();
  };

  function say(text, seconds = 2.2) {
    game.run.message = text;
    game.run.messageTime = seconds;
  }

  function spawnParticles(tx, ty, color, count, speed = 3.4) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.9);
      const life = 0.35 + Math.random() * 0.55;
      game.particles.push({
        x: tx + 0.2 + Math.random() * 0.6,
        y: ty + 0.2 + Math.random() * 0.6,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        life,
        maxLife: life,
        size: 3 + Math.random() * 4,
        color,
      });
    }
  }

  /** Break one tile, with all the bookkeeping: inventory, sunstones, portal, sound, particles. */
  game.breakTile = function breakTile(tx, ty) {
    const kind = game.world.mine(tx, ty);
    if (!kind) return false;
    game.run.mined += 1;
    if (kind === SUNSTONE) {
      const gem = game.world.sunstoneAt(tx, ty);
      if (gem) {
        gem.found = true;
        game.run.gems += 1;
        spawnParticles(tx, ty, '#ffd75e', 14, 4.4);
        if (game.audio) game.audio.gem();
        if (game.run.gems >= game.world.sunstones.length && !game.run.portalOpen) {
          game.run.portalOpen = true;
          say('The sky portal is open!', 3.4);
          if (game.audio) game.audio.open();
        } else {
          say(`Sunstone ${game.run.gems} of ${game.world.sunstones.length}`);
        }
      }
    } else {
      const drop = BLOCKS[kind].drop;
      if (drop) game.run.inventory[drop] = (game.run.inventory[drop] ?? 0) + 1;
      spawnParticles(tx, ty, BLOCKS[kind].base, 8);
      if (game.audio) game.audio.mine(BLOCKS[kind].mine / 0.9);
    }
    game.player.pick = 1;
    return true;
  };

  function overlapsPlayer(tx, ty) {
    const p = game.player;
    return tx + 1 > p.x + 0.06 && tx < p.x + p.w - 0.06 && ty + 1 > p.y + 0.06 && ty < p.y + p.h - 0.06;
  }

  /** Place the selected block at a tile, if the pack has one and nothing is in the way. */
  game.placeBlock = function placeBlock(tx, ty) {
    const kind = game.hotbar[game.run.slot];
    if (!kind) return false;
    const owned = game.run.inventory[kind] ?? 0;
    if (owned <= 0) return false;
    if (game.world.get(tx, ty) !== AIR) return false;
    if (!game.world.inside(tx, ty)) return false;
    if (overlapsPlayer(tx, ty)) return false;
    if (!game.world.place(tx, ty, kind)) return false;
    game.run.inventory[kind] = owned - 1;
    spawnParticles(tx, ty, BLOCKS[kind].base, 4, 1.6);
    if (game.audio) game.audio.place();
    return true;
  };

  game.flipGravity = function flipGravity() {
    game.gravity *= -1;
    game.flipTarget = game.gravity < 0 ? 1 : 0;
    game.player.vy += 3.4 * game.gravity;
    game.player.coyote = 0;
    game.flipFlash = 1;
    game.shake = 9;
    if (game.audio) game.audio.flip();
    spawnParticles(game.player.x + game.player.w / 2, game.player.y + game.player.h / 2, '#dff1ff', 16, 5);
    say(game.gravity < 0 ? 'Gravity flipped - fall up!' : 'Gravity restored', 1.6);
  };

  function hurt() {
    game.run.lives -= 1;
    game.shake = 16;
    game.flipFlash = 0.6;
    if (game.audio) game.audio.hurt();
    if (game.run.lives <= 0) {
      game.mode = MODE_LOST;
      return;
    }
    respawn(game.player);
    game.gravity = 1;
    game.flipAnim = 0;
    game.flipTarget = 0;
    game.mode = MODE_PLAY;
    game.snapCamera();
    say('Lost a life - back on the isle', 2.2);
  }

  function updateTarget() {
    const p = game.pointer;
    if (!p) {
      game.target = null;
      return;
    }
    const tx = Math.floor(p.x);
    const ty = Math.floor(p.y);
    const c = playerCenter(game.player);
    const dist = Math.hypot(tx + 0.5 - c.x, ty + 0.5 - c.y);
    const kind = game.world.get(tx, ty);
    const inReach = dist <= REACH;
    game.target = {
      x: tx,
      y: ty,
      kind,
      inReach,
      breakable: BLOCKS[kind].solid && kind !== PORTAL,
      placeable: kind === AIR && inReach,
    };
  }

  game.updateTarget = updateTarget;

  /**
   * One tick of play. `controls`: { move: -1|0|1, jump: bool, dig: bool (held), place: bool (edge),
   * slot: number (-1 for none), pointer: {x,y} in tiles or null }.
   */
  game.step = function step(dt, controls) {
    if (game.mode !== MODE_PLAY) return;
    const { run, player } = game;

    if (controls.slot >= 0 && controls.slot < game.hotbar.length) run.slot = controls.slot;
    if (controls.pointer) game.pointer = controls.pointer;
    updateTarget();

    // Flip animation and the flash it leaves behind.
    const target = game.flipTarget;
    if (game.flipAnim !== target) {
      const dir = Math.sign(target - game.flipAnim);
      game.flipAnim += dir * (dt / FLIP_TIME);
      if ((dir > 0 && game.flipAnim > target) || (dir < 0 && game.flipAnim < target)) game.flipAnim = target;
    }
    game.flipFlash = Math.max(0, game.flipFlash - dt * 2.4);
    game.shake = Math.max(0, game.shake - dt * 40);
    game.shakeX = (Math.random() * 2 - 1) * game.shake;
    game.shakeY = (Math.random() * 2 - 1) * game.shake;

    stepPlayer(player, game.world, dt, { move: controls.move, jump: controls.jump }, game.gravity);

    // Mining: hold the button on one tile until it gives.
    const m = game.mining;
    if (controls.dig && game.target && game.target.inReach && game.target.breakable) {
      if (m.tx !== game.target.x || m.ty !== game.target.y) {
        m.tx = game.target.x;
        m.ty = game.target.y;
        m.progress = 0;
      }
      const hardness = BLOCKS[game.target.kind].mine || 0.4;
      m.progress += dt / hardness;
      player.pick = (run.time * 4) % 1;
      if (m.progress >= 1) {
        const broke = game.breakTile(m.tx, m.ty);
        m.progress = 0;
        if (!broke) m.tx = -1;
      }
    } else {
      m.progress = 0;
      m.tx = -1;
      m.ty = -1;
    }

    // Placing on the right click, one block per click.
    if (controls.place && game.target) {
      if (game.target.placeable) game.placeBlock(game.target.x, game.target.y);
      else if (game.target.inReach && (run.inventory[game.hotbar[run.slot]] ?? 0) <= 0) say('No blocks in that slot - mine some', 1.4);
    }

    // Sand settles in whichever direction gravity points.
    game.settleTimer += dt;
    while (game.settleTimer >= 0.11) {
      game.settleTimer -= 0.11;
      game.world.settle(game.gravity, (x, y) => overlapsPlayer(x, y));
    }

    // Particles.
    for (let i = game.particles.length - 1; i >= 0; i -= 1) {
      const p = game.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        game.particles.splice(i, 1);
        continue;
      }
      p.vy += 16 * game.gravity * dt;
      p.vx *= 1 - 1.4 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // Footfall sound.
    if (player.onGround && Math.abs(player.vx) > 0.5 && game.audio) {
      game.walkSound += dt * Math.abs(player.vx) * 1.1;
      if (game.walkSound > 0.42) {
        game.walkSound = 0;
        game.audio.step();
      }
    }

    // Camera follows, a little softly.
    const k = 1 - Math.exp(-9 * dt);
    game.camera.x += (player.x + player.w / 2 - game.camera.x) * k;
    game.camera.y += (player.y + player.h / 2 - game.camera.y) * k;
    clampCamera();

    // Losing: the storm clouds below (or the sky's edge once flipped).
    if (game.gravity > 0 && player.y + player.h > STORM_TOP + 0.1) hurt();
    else if (game.gravity < 0 && player.y + player.h < -0.2) hurt();

    // Winning: step into the open portal.
    if (game.mode === MODE_PLAY && run.portalOpen) {
      const portal = game.world.portal;
      const overlap = player.x + player.w > portal.x + 0.1
        && player.x < portal.x + 0.9
        && player.y + player.h > portal.y
        && player.y < portal.y + portal.h;
      if (overlap) {
        game.mode = MODE_WON;
        if (game.audio) game.audio.win();
      }
    }

    run.time += dt;
    if (run.messageTime > 0) run.messageTime = Math.max(0, run.messageTime - dt);
  };

  game.reset();
  return game;
}
