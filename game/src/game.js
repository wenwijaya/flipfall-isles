// The referee: owns the state machine (title / play / paused / won / lost), the
// clock, the camera, mining and building, the gravity flip, the portal, lives,
// and the little particle system. One update + one draw per animation frame.

import {
  BLOCK,
  BLOCKS,
  GAME_ZOOM,
  HOTBAR,
  PALETTE,
  STORM_HIGH,
  STORM_LOW,
  SUNSTONES_NEEDED,
  TILE,
  TITLE_ZOOM,
  WORLD_H,
  WORLD_W,
  baseId,
} from './config.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { Player } from './player.js';
import { Renderer } from './render.js';
import { World } from './world.js';
import { approach, clamp } from './random.js';

export class Game {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.seed = options.seed ?? 7;
    this.renderer = new Renderer(canvas);
    this.audio = new Audio();
    this.world = new World(this.seed);
    this.player = new Player(this.world);
    this.input = new Input(canvas, this);

    this.state = 'title';
    this.sunstones = 0;
    this.time = 0;
    this.clock = 0;
    this.flipAnim = 0;
    this.flipTarget = 0;
    this.selected = 0;
    this.particles = [];
    this.toast = null;
    this.flash = 0;
    this.shake = 0;
    this.hover = null;
    this.mineTimer = 0;
    this.placeTimer = 0;
    this.shotMode = false;
    this.lastFrame = 0;
    this.portalGlow = 0;
    this.winTime = 0;

    this.cam = { x: this.player.cx, y: this.player.cy };
    this.camGoal = { x: this.cam.x, y: this.cam.y };
    this.frameTitleCamera();
    this.loop = this.loop.bind(this);
    this.lastFrame = performance.now();
    requestAnimationFrame(this.loop);
  }

  /* ------------------------------------------------------------------ loop */

  loop(ts) {
    const dt = Math.min(0.05, Math.max(0.0001, (ts - this.lastFrame) / 1000));
    this.lastFrame = ts;
    this.update(dt);
    this.renderer.draw(this);
    requestAnimationFrame(this.loop);
  }

  update(dt) {
    this.clock += dt;
    this.flash = Math.max(0, this.flash - dt * 2.6);
    this.shake = Math.max(0, this.shake - dt * 2.8);
    if (this.toast) {
      this.toast.time -= dt;
      if (this.toast.time <= 0) this.toast = null;
    }
    this.flipAnim = approach(this.flipAnim, this.flipTarget, dt * 2.8);
    this.updateParticles(dt);

    if (this.state === 'play' && !this.shotMode) {
      this.time += dt;
      this.updatePlay(dt);
      this.updateCamera(dt);
    } else if (this.state === 'play' && this.shotMode) {
      // A staged screenshot keeps its pose; only sparkles keep breathing.
      this.updateHover();
      this.ambientParticles(dt);
    } else if (this.state === 'title') {
      this.camTitleDrift(dt);
    }
  }

  updatePlay(dt) {
    const wasGrounded = this.player.onGround;
    const axis = this.input.axis();
    this.player.update(dt, this.world, axis, this.input.consumeJump());
    if (this.player.events.jumped) this.audio.jump();
    if (!wasGrounded && this.player.onGround) this.dust(this.player.cx, this.player.y + (this.player.gravity > 0 ? this.player.h : 0), 4);

    this.updateHover();
    this.mineTimer -= dt;
    this.placeTimer -= dt;
    const m = this.input.mouse;
    const clicks = this.input.consumeClicks();
    if (m.inside && this.hover) {
      if (clicks.left || (m.left && this.mineTimer <= 0)) {
        this.mineTile(this.hover.x, this.hover.y);
        this.mineTimer = 0.15;
      }
      if (clicks.right || (m.right && this.placeTimer <= 0)) {
        this.placeTile(this.hover.x, this.hover.y);
        this.placeTimer = 0.2;
      }
    }

    this.ambientParticles(dt);
    this.checkLives();
    this.checkPortal();
  }

  updateHover() {
    const m = this.input.mouse;
    if (!m.inside) {
      this.hover = null;
      return;
    }
    const p = this.screenToWorld(m.x, m.y);
    this.hover = { x: Math.floor(p.x / TILE), y: Math.floor(p.y / TILE) };
  }

  updateCamera(dt) {
    const r = this.renderer;
    const targetX = this.player.cx + clamp(this.player.vx * 0.1, -18, 18);
    const targetY = this.player.cy + this.player.gravity * 34;
    this.camGoal.x = this.clampCameraX(targetX, r.w);
    this.camGoal.y = this.clampCameraY(targetY, r.h);
    const k = 1 - Math.exp(-8 * dt);
    this.cam.x += (this.camGoal.x - this.cam.x) * k;
    this.cam.y += (this.camGoal.y - this.cam.y) * k;
  }

  get zoom() {
    return this.state === 'title' ? TITLE_ZOOM : GAME_ZOOM;
  }

  clampCameraX(x, viewW) {
    const worldW = WORLD_W * TILE;
    const half = viewW / 2 / this.zoom;
    if (worldW <= half * 2) return worldW / 2;
    return clamp(x, half, worldW - half);
  }

  clampCameraY(y, viewH) {
    const worldH = WORLD_H * TILE;
    const half = viewH / 2 / this.zoom;
    if (worldH <= half * 2) return worldH / 2;
    return clamp(y, half, worldH - half);
  }

  snapCamera() {
    this.camGoal.x = this.clampCameraX(this.player.cx, this.renderer.w);
    this.camGoal.y = this.clampCameraY(this.player.cy + this.player.gravity * 34, this.renderer.h);
    this.cam.x = this.camGoal.x;
    this.cam.y = this.camGoal.y;
  }

  frameTitleCamera() {
    this.cam.x = this.world.island.center * TILE;
    this.cam.y = 32.5 * TILE;
  }

  camTitleDrift(dt) {
    if (this.shotMode) return;
    // a slow breath so the title sky is never quite still
    const base = this.world.island.center * TILE;
    this.cam.x = base + Math.sin(this.clock * 0.18) * 14;
    this.cam.y = 32.5 * TILE + Math.sin(this.clock * 0.13) * 4;
  }

  screenToWorld(sx, sy) {
    const cos = Math.cos(Math.PI * this.flipAnim);
    const scaleY = Math.abs(cos) < 0.045 ? (cos < 0 ? -0.045 : 0.045) : cos;
    const zoom = this.zoom;
    const dx = (sx - this.renderer.w / 2) / zoom;
    const dy = (sy - this.renderer.h / 2) / (zoom * scaleY);
    return { x: this.cam.x + dx, y: this.cam.y + dy };
  }

  /* -------------------------------------------------------------- controls */

  onKey(code) {
    if (code === 'Enter') {
      if (this.state === 'title') this.startRun();
      else if (this.state === 'won' || this.state === 'lost') this.restart();
      return;
    }
    if (code === 'KeyG') {
      if (this.state === 'play') this.flipGravity();
      return;
    }
    if (code === 'KeyP' || code === 'Escape') {
      if (this.state === 'play') {
        this.state = 'paused';
      } else if (this.state === 'paused') {
        this.state = 'play';
      }
      return;
    }
    if (code === 'KeyR') {
      if (this.state === 'title') this.startRun();
      else this.restart();
      return;
    }
    if (code.startsWith('Digit')) {
      const n = Number(code.slice(5));
      if (n >= 1 && n <= HOTBAR.length) this.selected = n - 1;
    }
  }

  onPointerDown(button) {
    if (this.state === 'title') {
      this.startRun();
    } else if ((this.state === 'won' || this.state === 'lost') && button === 0) {
      this.restart();
    }
  }

  startRun() {
    this.audio.unlock();
    this.state = 'play';
    this.time = 0;
    this.sunstones = 0;
    this.particles.length = 0;
    this.flipAnim = 0;
    this.flipTarget = 0;
    this.toast = { text: 'MINE SIX SUNSTONES — PRESS G TO FLIP GRAVITY', time: 3.6 };
    this.input.clear();
    this.snapCamera();
    this.audio.collect(0);
  }

  restart() {
    this.world = new World(this.seed);
    this.player = new Player(this.world);
    this.state = 'play';
    this.sunstones = 0;
    this.time = 0;
    this.particles.length = 0;
    this.flipAnim = 0;
    this.flipTarget = 0;
    this.selected = 0;
    this.toast = { text: 'THE ISLES ARE NEW AGAIN — SIX SUNSTONES AWAIT', time: 3.2 };
    this.input.clear();
    this.snapCamera();
    this.audio.unlock();
  }

  flipGravity() {
    this.player.flip();
    this.flipTarget = this.player.gravity < 0 ? 1 : 0;
    this.audio.flip();
    this.shake = 0.4;
    this.flash = 0.18;
    this.toast = { text: this.player.gravity < 0 ? 'GRAVITY FLIPPED — THE SKY IS FLOOR' : 'GRAVITY FLIPPED — THE ISLES ARE FLOOR', time: 2.1 };
    const px = this.player.cx;
    const py = this.player.cy;
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      this.particles.push({
        x: px + Math.cos(a) * 8,
        y: py + Math.sin(a) * 8,
        vx: Math.cos(a) * 90,
        vy: Math.sin(a) * 90,
        life: 0.6,
        max: 0.6,
        size: 2,
        color: i % 2 ? PALETTE.portal : PALETTE.sun,
        gravity: 0,
        glow: true,
      });
    }
  }

  /* --------------------------------------------------------- mine and build */

  mineTile(tx, ty) {
    if (!this.world.inside(tx, ty)) return;
    const id = this.world.get(tx, ty);
    if (id === BLOCK.AIR) return;
    const cx = (tx + 0.5) * TILE;
    const cy = (ty + 0.5) * TILE;
    if (!this.player.withinReach(cx, cy)) return;

    const kind = baseId(id);
    const def = BLOCKS[kind];
    const color = this.blockColor(kind);
    this.burst(cx, cy, color, kind === BLOCK.SUNSTONE ? 16 : 9, kind === BLOCK.SUNSTONE ? 140 : 80);

    if (kind === BLOCK.SUNSTONE) {
      this.world.takeOre(tx, ty);
      this.sunstones += 1;
      this.audio.collect(Math.min(this.sunstones - 1, 6));
      this.flash = 0.22;
      this.shake = 0.2;
      for (let i = 0; i < 10; i++) {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 8,
          y: cy + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 60,
          vy: -30 - Math.random() * 50,
          life: 0.9 + Math.random() * 0.5,
          max: 1.4,
          size: 2,
          color: PALETTE.sunCore,
          gravity: this.player.gravity * 30,
          glow: true,
        });
      }
      if (this.sunstones >= SUNSTONES_NEEDED) {
        this.world.openPortal();
        this.audio.portal();
        this.flash = 0.5;
        this.toast = { text: 'THE SKY PORTAL OPENS — STEP INTO IT', time: 4.2 };
      } else {
        this.toast = { text: `SUNSTONE ${this.sunstones} / ${SUNSTONES_NEEDED}`, time: 1.6 };
      }
      return;
    }

    this.world.set(tx, ty, BLOCK.AIR);
    this.audio.mine(def?.mineSound ?? 'stone');
    this.shake = Math.max(this.shake, 0.08);
  }

  placeTile(tx, ty) {
    if (!this.world.inside(tx, ty)) return;
    if (this.world.isSolid(tx, ty)) return;
    const id = HOTBAR[this.selected];
    const cx = (tx + 0.5) * TILE;
    const cy = (ty + 0.5) * TILE;
    if (!this.player.withinReach(cx, cy)) return;
    const portal = this.world.portal;
    if (portal && tx >= portal.x && tx < portal.x + portal.w && ty >= portal.y && ty < portal.y + portal.h) return;
    const box = { x: tx * TILE, y: ty * TILE, w: TILE, h: TILE };
    if (this.player.overlapsRect(box)) return;
    const neighbours =
      this.world.isSolid(tx - 1, ty) ||
      this.world.isSolid(tx + 1, ty) ||
      this.world.isSolid(tx, ty - 1) ||
      this.world.isSolid(tx, ty + 1);
    if (!neighbours) return;

    this.world.set(tx, ty, id);
    this.audio.place();
    this.burst(cx, cy, this.blockColor(id), 5, 50);
  }

  blockColor(kind) {
    switch (kind) {
      case BLOCK.TURF:
        return PALETTE.turf;
      case BLOCK.SOIL:
        return PALETTE.soil;
      case BLOCK.WOOD:
        return PALETTE.wood;
      case BLOCK.LEAVES:
        return PALETTE.leaves;
      case BLOCK.CLOUD:
        return PALETTE.cloud;
      case BLOCK.SUNSTONE:
        return PALETTE.sun;
      default:
        return PALETTE.stone;
    }
  }

  /* ------------------------------------------------------------- particles */

  burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.9);
      this.particles.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 20,
        life: 0.35 + Math.random() * 0.45,
        max: 0.8,
        size: Math.random() > 0.6 ? 3 : 2,
        color,
        gravity: this.player.gravity * 260,
        glow: false,
      });
    }
  }

  dust(x, y, count) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y,
        vx: (Math.random() - 0.5) * 34,
        vy: -Math.random() * 20,
        life: 0.3 + Math.random() * 0.25,
        max: 0.55,
        size: 2,
        color: 'rgba(220, 210, 240, 0.85)',
        gravity: 0,
        glow: false,
      });
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 1 - 1.2 * dt;
    }
  }

  ambientParticles(dt) {
    this.portalGlow += dt;
    const portal = this.world.portal;
    if (portal && this.portalGlow > 0.09) {
      this.portalGlow = 0;
      this.particles.push({
        x: (portal.x + Math.random() * portal.w) * TILE,
        y: (portal.y + portal.h) * TILE,
        vx: (Math.random() - 0.5) * 14,
        vy: -30 - Math.random() * 30,
        life: 1.4,
        max: 1.4,
        size: Math.random() > 0.5 ? 2 : 1,
        color: Math.random() > 0.5 ? PALETTE.portal : PALETTE.portalRune,
        gravity: 0,
        glow: true,
      });
    }
  }

  /* --------------------------------------------------------- lives + portal */

  checkLives() {
    const p = this.player;
    const fellBelow = p.gravity > 0 && p.y > STORM_LOW * TILE + 6;
    const fellAbove = p.gravity < 0 && p.y + p.h < STORM_HIGH * TILE - 6;
    const offside = p.x < -48 || p.x > WORLD_W * TILE + 48;
    if (fellBelow || fellAbove || offside) this.loseLife();
  }

  loseLife() {
    const p = this.player;
    if (p.invuln > 0 || this.state !== 'play') return;
    p.lives -= 1;
    this.audio.hurt();
    this.flash = 0.7;
    this.shake = 1;
    this.burst(clamp(p.cx, 0, WORLD_W * TILE), clamp(p.cy, 0, WORLD_H * TILE), PALETTE.stormLight, 18, 140);
    if (p.lives <= 0) {
      this.state = 'lost';
      this.input.clear();
      this.audio.lose();
      return;
    }
    p.respawn(this.world, p.gravity, p.cx);
    this.snapCamera();
    this.toast = { text: 'THE STORM SPAT YOU BACK — MIND THE EDGE', time: 2.8 };
  }

  checkPortal() {
    const portal = this.world.portal;
    if (!portal) return;
    const box = { x: portal.x * TILE, y: portal.y * TILE, w: portal.w * TILE, h: portal.h * TILE };
    if (this.player.overlapsRect(box)) this.win();
  }

  win() {
    if (this.state !== 'play') return;
    this.state = 'won';
    this.winTime = this.time;
    this.audio.win();
    this.flash = 0.8;
    this.input.clear();
    const portal = this.world.portal;
    if (portal) {
      for (let i = 0; i < 40; i++) {
        const a = Math.random() * Math.PI * 2;
        this.particles.push({
          x: (portal.x + portal.w / 2) * TILE + Math.cos(a) * 26,
          y: (portal.y + portal.h / 2) * TILE + Math.sin(a) * 26,
          vx: Math.cos(a) * 110,
          vy: Math.sin(a) * 110,
          life: 1.2 + Math.random(),
          max: 2.2,
          size: 2,
          color: i % 3 === 0 ? PALETTE.sun : PALETTE.portal,
          gravity: 0,
          glow: true,
        });
      }
    }
  }
}
