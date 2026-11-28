// The painter of Flipfall Isles. One canvas, one pass: sky, moon and stars,
// distant isles, drifting cloud, the world itself through a camera that mirrors
// around the screen centre when gravity flips, then the HUD and the screens.
// Every pixel is drawn from the palette; no images are loaded.

import {
  BLOCK,
  BLOCKS,
  FONTS,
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
  isMirrored,
} from './config.js';
import { clamp, hash2 } from './random.js';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

/* ------------------------------------------------------------------ helpers */

function rr(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function pixelText(ctx, text, x, y, size, color, align = 'left', weight = '700', font = FONTS.pixel, spacing = 0) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  if (spacing) ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function spacedWidth(ctx, text, size, weight, font, spacing) {
  ctx.save();
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.letterSpacing = `${spacing}px`;
  const w = ctx.measureText(text).width;
  ctx.restore();
  return w;
}

/** A chunky 3D title, extruded downward with darker violet copies. */
function drawExtrudedTitle(ctx, text, cx, baseline, size, stops) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 ${size}px ${FONTS.pixel}`;
  ctx.letterSpacing = '4px';
  const depth = Math.round(size * 0.075);
  for (let k = depth; k >= 1; k--) {
    ctx.fillStyle = k > depth * 0.55 ? '#2a1245' : '#160b2a';
    ctx.fillText(text, cx, baseline + k);
  }
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(6, size * 0.1);
  ctx.strokeStyle = '#0d0719';
  ctx.strokeText(text, cx, baseline);
  const grad = ctx.createLinearGradient(0, baseline - size * 0.9, 0, baseline + size * 0.1);
  for (const [at, color] of stops) grad.addColorStop(at, color);
  ctx.fillStyle = grad;
  ctx.fillText(text, cx, baseline);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = 'rgba(255, 250, 235, 0.85)';
  ctx.fillText(text, cx, baseline - 2);
  ctx.restore();
}

function drawHeart(ctx, x, y, size, filled, pulse = 0) {
  const u = size / 9;
  const rows = [
    '.##...##.',
    '#########'.replace(/#/g, 'x'),
    'XXXXXXXXX',
    'XXXXXXXXX',
    '.XXXXXXX.',
    '..XXXXX..',
    '...XXX...',
    '....X....',
  ];
  ctx.save();
  ctx.translate(x, y);
  if (pulse) ctx.scale(1 + pulse * 0.12, 1 + pulse * 0.12);
  for (let ry = 0; ry < rows.length; ry++) {
    const row = rows[ry];
    for (let rx = 0; rx < row.length; rx++) {
      const ch = row[rx];
      if (ch === '.') continue;
      ctx.fillStyle = filled ? (ry === 2 ? '#ff9d94' : ry >= 4 ? '#e04a5f' : '#ff6e78') : 'rgba(58, 43, 82, 0.9)';
      ctx.fillRect(rx * u, ry * u, u + 0.4, u + 0.4);
    }
  }
  ctx.strokeStyle = filled ? '#3a1220' : 'rgba(20, 12, 28, 0.7)';
  ctx.lineWidth = Math.max(1, u * 0.8);
  rr(ctx, 0.4, 0.4, size - 0.8, size * 0.88, u);
  ctx.stroke();
  if (filled) {
    ctx.fillStyle = 'rgba(255, 245, 230, 0.75)';
    ctx.fillRect(u * 1.6, u * 1.4, u * 1.3, u * 1.1);
  }
  ctx.restore();
}

function drawGem(ctx, x, y, size, lit = true, t = 0) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 16;
  if (lit) {
    const glow = ctx.createRadialGradient(8 * s, 8 * s, 0, 8 * s, 8 * s, 15 * s);
    glow.addColorStop(0, 'rgba(255, 190, 80, 0.55)');
    glow.addColorStop(1, 'rgba(255, 130, 40, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-8 * s, -8 * s, 32 * s, 32 * s);
  }
  ctx.beginPath();
  ctx.moveTo(8 * s, 1 * s);
  ctx.lineTo(14 * s, 6 * s);
  ctx.lineTo(11 * s, 14 * s);
  ctx.lineTo(8 * s, 15.5 * s);
  ctx.lineTo(5 * s, 14 * s);
  ctx.lineTo(2 * s, 6 * s);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, 0, 0, 16 * s);
  g.addColorStop(0, lit ? PALETTE.sunCore : '#736a7d');
  g.addColorStop(0.45, lit ? PALETTE.sun : '#5a5266');
  g.addColorStop(1, lit ? '#d9802f' : '#463f52');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = lit ? '#5b3410' : '#2b2438';
  ctx.lineWidth = Math.max(1, s * 1.6);
  ctx.stroke();
  if (lit) {
    ctx.fillStyle = 'rgba(255, 255, 240, 0.9)';
    ctx.beginPath();
    ctx.moveTo(7 * s, 3 * s);
    ctx.lineTo(10 * s, 5 * s);
    ctx.lineTo(7 * s, 7 * s);
    ctx.closePath();
    ctx.fill();
    const flick = 0.6 + 0.4 * Math.sin(t * 3.1 + x * 0.1);
    ctx.globalAlpha = 0.35 * flick;
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(7 * s, 8 * s, 2 * s, 4 * s);
  }
  ctx.restore();
}

/* ------------------------------------------------------------- block art */

function drawBlockArt(ctx, id, flags, t, sx, sy, seed = 7) {
  const kind = baseId(id);
  const mir = isMirrored(id);
  const r = (k) => hash2(sx * 3 + k, sy * 5 - k, seed + k * 17);
  ctx.save();
  ctx.translate(0, 0);
  if (mir) {
    ctx.translate(TILE / 2, TILE / 2);
    ctx.rotate(Math.PI);
    ctx.translate(-TILE / 2, -TILE / 2);
  }

  if (kind === BLOCK.TURF) {
    ctx.fillStyle = PALETTE.soil;
    ctx.fillRect(0, 0, TILE, TILE);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = r(i) > 0.5 ? PALETTE.soilDark : PALETTE.soilLight;
      ctx.fillRect(Math.floor(r(i + 9) * 13) + 1, 8 + Math.floor(r(i + 3) * 7), 2, 1);
    }
    const cap = [5, 7, 6, 8, 5, 7, 6, 5];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(TILE, 0);
    ctx.lineTo(TILE, cap[7]);
    for (let i = 7; i >= 0; i--) ctx.lineTo(i * 2, cap[i]);
    ctx.closePath();
    ctx.fillStyle = PALETTE.turf;
    ctx.fill();
    ctx.fillStyle = PALETTE.turfLight;
    ctx.fillRect(0, 0, TILE, 2);
    ctx.fillRect(1, 2, 5, 1);
    ctx.fillRect(9, 2, 3, 1);
    ctx.fillStyle = PALETTE.turfDark;
    ctx.fillRect(3, 5, 4, 1);
    ctx.fillRect(10, 4, 3, 1);
    if (flags.openTop) {
      for (const bx of [2, 6, 10, 13]) {
        const h = 1 + Math.floor(hash2(sx + bx, sy, seed + 5) * 3);
        ctx.fillStyle = hash2(sx + bx, sy, seed + 6) > 0.5 ? PALETTE.turfLight : PALETTE.turf;
        ctx.fillRect(bx, -h, 1, h + 1);
      }
    }
  } else if (kind === BLOCK.SOIL) {
    ctx.fillStyle = PALETTE.soil;
    ctx.fillRect(0, 0, TILE, TILE);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = r(i) > 0.55 ? PALETTE.soilDark : PALETTE.soilLight;
      const w = r(i + 20) > 0.7 ? 2 : 1;
      ctx.fillRect(Math.floor(r(i + 7) * 14), Math.floor(r(i + 13) * 14), w, 1);
    }
    ctx.fillStyle = PALETTE.soilDark;
    ctx.fillRect(3, 11, 4, 2);
    ctx.fillStyle = PALETTE.soilLight;
    ctx.fillRect(4, 11, 2, 1);
  } else if (kind === BLOCK.STONE) {
    // Broad, overlapping patches instead of a busy per-tile pattern: a cliff
    // of slate reads as rock, not as cobblestones.
    const zone = hash2(Math.floor(sx / 3), Math.floor(sy / 2), seed + 61);
    ctx.fillStyle = zone > 0.69 ? PALETTE.stoneLight : zone < 0.3 ? PALETTE.stoneDark : PALETTE.stone;
    ctx.fillRect(0, 0, TILE, TILE);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = zone > 0.5 ? PALETTE.stoneDark : PALETTE.stoneLight;
    ctx.fillRect(Math.floor(r(1) * 7), Math.floor(r(2) * 8), 4 + Math.floor(r(3) * 5), 2 + Math.floor(r(4) * 3));
    ctx.fillRect(Math.floor(r(5) * 9), Math.floor(r(6) * 10), 2 + Math.floor(r(7) * 3), 2);
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = PALETTE.stoneDark;
    ctx.fillRect(0, 12 + Math.floor(r(8) * 3), TILE, 1);
    ctx.globalAlpha = 1;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = r(i + 11) > 0.5 ? PALETTE.stoneLight : PALETTE.stoneDark;
      ctx.fillRect(Math.floor(r(i + 14) * 14), Math.floor(r(i + 18) * 14), 1, 1);
    }
    if (r(21) > 0.62) {
      ctx.strokeStyle = 'rgba(34, 30, 52, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(4 + Math.floor(r(22) * 4), 2);
      ctx.lineTo(7 + Math.floor(r(23) * 3), 8);
      ctx.lineTo(6 + Math.floor(r(24) * 3), 14);
      ctx.stroke();
    }
    if (flags.oreNear) {
      ctx.fillStyle = PALETTE.sun;
      ctx.globalAlpha = 0.75;
      ctx.fillRect(4, 7, 1, 1);
      ctx.fillRect(12, 12, 1, 1);
      ctx.globalAlpha = 1;
    }
  } else if (kind === BLOCK.WOOD) {
    ctx.fillStyle = PALETTE.wood;
    ctx.fillRect(0, 0, TILE, TILE);
    ctx.fillStyle = PALETTE.woodDark;
    ctx.fillRect(0, 0, 2, TILE);
    ctx.fillRect(13, 0, 3, TILE);
    ctx.fillStyle = PALETTE.woodLight;
    ctx.fillRect(2, 0, 2, TILE);
    ctx.fillStyle = PALETTE.woodDark;
    ctx.fillRect(6, 1, 1, 14);
    ctx.fillRect(10, 0, 1, 12);
    ctx.fillStyle = PALETTE.woodLight;
    ctx.fillRect(7, 3, 1, 5);
    ctx.fillStyle = PALETTE.woodDark;
    ctx.fillRect(9, 8, 3, 3);
    ctx.fillStyle = PALETTE.woodLight;
    ctx.fillRect(10, 9, 1, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, 14, TILE, 2);
  } else if (kind === BLOCK.LEAVES) {
    ctx.fillStyle = PALETTE.leaves;
    ctx.fillRect(0, 0, TILE, TILE);
    for (let i = 0; i < 8; i++) {
      const x = Math.floor(r(i + 2) * 13);
      const y = Math.floor(r(i + 12) * 13);
      ctx.fillStyle = r(i + 22) > 0.55 ? PALETTE.leavesLight : PALETTE.leavesDark;
      ctx.fillRect(x, y, 2 + Math.floor(r(i + 32) * 2), 1 + Math.floor(r(i + 42) * 2));
    }
    ctx.fillStyle = PALETTE.leavesLight;
    ctx.fillRect(2, 2, 3, 1);
    ctx.fillRect(10, 11, 2, 1);
    ctx.fillStyle = 'rgba(15, 40, 28, 0.45)';
    ctx.fillRect(6, 5, 2, 2);
  } else if (kind === BLOCK.CLOUD) {
    ctx.fillStyle = PALETTE.cloudDark;
    rr(ctx, 0, 1, 16, 14, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.cloud;
    rr(ctx, 0, 0, 16, 13, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.cloudLight;
    ctx.fillRect(2, 1, 8, 3);
    ctx.fillRect(10, 2, 4, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(3, 1, 3, 1);
    ctx.fillStyle = PALETTE.cloudDark;
    ctx.fillRect(1, 12, 14, 2);
  } else if (kind === BLOCK.SUNSTONE) {
    ctx.fillStyle = PALETTE.stone;
    ctx.fillRect(0, 0, TILE, TILE);
    ctx.fillStyle = PALETTE.stoneDark;
    ctx.fillRect(1, 1, 4, 3);
    ctx.fillRect(11, 12, 4, 3);
    ctx.fillStyle = PALETTE.stoneLight;
    ctx.fillRect(2, 1, 2, 1);
    const pulse = 0.72 + 0.28 * Math.sin(t * 2.6 + sx * 0.7 + sy * 0.4);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(8, 8, 1, 8, 8, 13);
    glow.addColorStop(0, `rgba(255, 170, 60, ${0.55 * pulse})`);
    glow.addColorStop(1, 'rgba(255, 120, 30, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-5, -5, 26, 26);
    ctx.restore();
    ctx.beginPath();
    ctx.moveTo(8, 3);
    ctx.lineTo(12, 6);
    ctx.lineTo(12, 10);
    ctx.lineTo(8, 13);
    ctx.lineTo(4, 10);
    ctx.lineTo(4, 6);
    ctx.closePath();
    const g = ctx.createLinearGradient(4, 3, 12, 13);
    g.addColorStop(0, PALETTE.sunCore);
    g.addColorStop(0.5, PALETTE.sun);
    g.addColorStop(1, '#dc7a24');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#6a3e12';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,245,0.95)';
    ctx.fillRect(7, 5, 2, 2);
    ctx.fillStyle = '#b45d1a';
    ctx.fillRect(7, 9, 2, 1);
  }

  // Rim light where the block meets open air, so islands read from far away.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
  if (flags.openLeft) ctx.fillRect(0, 0, 1, TILE);
  if (flags.openTop) ctx.fillRect(0, 0, TILE, 1);
  ctx.fillStyle = 'rgba(10, 6, 22, 0.22)';
  if (flags.openRight) ctx.fillRect(TILE - 1, 0, 1, TILE);
  if (flags.openBottom) ctx.fillRect(0, TILE - 1, TILE, 1);
  ctx.restore();
}

/* ----------------------------------------------------------------- renderer */

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.w = 1280;
    this.h = 720;
    this.dpr = 1;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(240, window.innerHeight);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
  }

  draw(game) {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    this.drawSky(game);
    this.drawMoon(game);
    this.drawStars(game);
    this.drawDistantIsles(game);
    this.drawSkyClouds(game);

    const shake = game.shake > 0 ? game.shake : 0;
    const shakeX = shake ? Math.sin(game.clock * 143) * shake * 6 : 0;
    const shakeY = shake ? Math.cos(game.clock * 121) * shake * 5 : 0;
    ctx.save();
    this.applyWorldTransform(game, shakeX, shakeY);
    this.drawWorld(game);
    ctx.restore();

    if (game.flash > 0) {
      ctx.fillStyle = `rgba(255, 234, 190, ${Math.min(0.5, game.flash * 0.5)})`;
      ctx.fillRect(0, 0, this.w, this.h);
    }

    this.drawVignette();

    if (game.state === 'title') this.drawTitle(game);
    if (game.state === 'play' || game.state === 'paused') this.drawHUD(game);
    if (game.state === 'paused') this.drawPause(game);
    if (game.state === 'won') this.drawWin(game);
    if (game.state === 'lost') this.drawLose(game);
    this.drawToasts(game);
  }

  applyWorldTransform(game, shakeX, shakeY) {
    const ctx = this.ctx;
    const cos = Math.cos(Math.PI * game.flipAnim);
    const scaleY = Math.abs(cos) < 0.045 ? (cos < 0 ? -0.045 : 0.045) : cos;
    const zoom = game.state === 'title' ? TITLE_ZOOM : GAME_ZOOM;
    ctx.translate(this.w / 2 + shakeX, this.h / 2 + shakeY);
    ctx.scale(zoom, zoom * scaleY);
    ctx.translate(-game.cam.x, -game.cam.y);
    return scaleY;
  }

  /* ------------------------------------------------------------- background */

  drawSky(game) {
    const ctx = this.ctx;
    const g = ctx.createLinearGradient(0, 0, 0, this.h);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.3, PALETTE.skyMid);
    g.addColorStop(0.58, PALETTE.skyLow);
    g.addColorStop(0.82, PALETTE.skyWarm);
    g.addColorStop(1, PALETTE.skyHorizon);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.w, this.h);

    const haze = ctx.createRadialGradient(this.w * 0.5, this.h * 0.92, 20, this.w * 0.5, this.h * 0.92, this.w * 0.62);
    haze.addColorStop(0, 'rgba(255, 166, 112, 0.24)');
    haze.addColorStop(0.55, 'rgba(214, 110, 120, 0.08)');
    haze.addColorStop(1, 'rgba(120, 60, 140, 0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, this.w, this.h);
  }

  drawMoon(game) {
    const ctx = this.ctx;
    const x = this.w * 0.8;
    const y = this.h * 0.17;
    const r = Math.min(this.w, this.h) * 0.072;
    const halo = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 2.6);
    halo.addColorStop(0, 'rgba(246, 230, 214, 0.2)');
    halo.addColorStop(0.5, 'rgba(226, 190, 210, 0.07)');
    halo.addColorStop(1, 'rgba(200, 160, 200, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
    const disc = ctx.createLinearGradient(x, y - r, x, y + r);
    disc.addColorStop(0, '#fbf1df');
    disc.addColorStop(0.6, '#efdcc8');
    disc.addColorStop(1, '#cfb3ad');
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(170, 140, 150, 0.28)';
    ctx.beginPath();
    ctx.arc(x - r * 0.28, y - r * 0.2, r * 0.2, 0, TAU);
    ctx.arc(x + r * 0.34, y + r * 0.16, r * 0.13, 0, TAU);
    ctx.arc(x + r * 0.05, y + r * 0.45, r * 0.1, 0, TAU);
    ctx.arc(x - r * 0.05, y - r * 0.5, r * 0.09, 0, TAU);
    ctx.fill();
  }

  drawStars(game) {
    const ctx = this.ctx;
    const t = game.clock;
    for (let i = 0; i < 120; i++) {
      const bx = hash2(i, 1, 71);
      const by = hash2(i, 2, 71);
      if (by > 0.62) continue;
      const x = (bx * this.w * 1.4 - game.cam.x * 0.03 + this.w) % this.w;
      const y = by * this.h * 0.78;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.7 + hash2(i, 3, 71) * 1.8) + i));
      const size = hash2(i, 4, 71) > 0.94 ? 3 : hash2(i, 4, 71) > 0.75 ? 2 : 1;
      ctx.fillStyle = `rgba(246, 233, 255, ${0.22 + tw * 0.6})`;
      ctx.fillRect(x, y, size, size);
      if (size === 3) {
        ctx.fillStyle = `rgba(246, 233, 255, ${tw * 0.25})`;
        ctx.fillRect(x - 2, y + 1, 7, 1);
        ctx.fillRect(x + 1, y - 2, 1, 7);
      }
    }
  }

  drawDistantIsles(game) {
    const ctx = this.ctx;
    const off = -game.cam.x * 0.12;
    const isles = [
      { x: 140, y: 300, w: 190, h: 46, alpha: 0.42 },
      { x: 1060, y: 250, w: 150, h: 34, alpha: 0.32 },
      { x: 520, y: 170, w: 110, h: 22, alpha: 0.2 },
      { x: 890, y: 430, w: 70, h: 18, alpha: 0.16 },
    ];
    for (const [i, isle] of isles.entries()) {
      const x = isle.x + off * (0.5 + i * 0.18);
      const y = isle.y;
      ctx.save();
      ctx.globalAlpha = isle.alpha;
      ctx.fillStyle = '#3c2a63';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + isle.w * 0.5, y - isle.h * 0.9, x + isle.w, y);
      ctx.quadraticCurveTo(x + isle.w * 0.5, y + isle.h * 1.6, x, y);
      ctx.fill();
      ctx.fillStyle = '#57407f';
      ctx.fillRect(x + isle.w * 0.12, y - 2, isle.w * 0.76, 2);
      ctx.fillStyle = '#2c1e4a';
      ctx.beginPath();
      ctx.moveTo(x + isle.w * 0.3, y + 4);
      ctx.lineTo(x + isle.w * 0.5, y + isle.h * 0.9);
      ctx.lineTo(x + isle.w * 0.62, y + 4);
      ctx.fill();
      ctx.restore();
    }
  }

  drawSkyClouds(game) {
    const ctx = this.ctx;
    const t = game.clock;
    const puffs = [
      { x: 90, y: 420, s: 1.4, v: 5, a: 0.1 },
      { x: 420, y: 520, s: 2.1, v: -3, a: 0.07 },
      { x: 880, y: 380, s: 1.1, v: 7, a: 0.09 },
      { x: 1180, y: 500, s: 1.7, v: -4, a: 0.08 },
      { x: 660, y: 260, s: 0.9, v: 9, a: 0.06 },
    ];
    for (const p of puffs) {
      const span = this.w + 400;
      const x = ((p.x + t * p.v - game.cam.x * 0.16) % span + span) % span - 200;
      this.cloudPuffScreen(x, p.y, p.s, p.a);
    }
  }

  cloudPuffScreen(x, y, scale, alpha) {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = `rgba(216, 205, 240, ${alpha})`;
    const blobs = [
      [0, 0, 34],
      [28, -10, 26],
      [-30, -6, 24],
      [52, 2, 18],
      [-52, 4, 16],
      [10, 8, 30],
    ];
    for (const [dx, dy, r] of blobs) {
      ctx.beginPath();
      ctx.ellipse(x + dx * scale, y + dy * scale, r * scale, r * 0.55 * scale, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ----------------------------------------------------------------- world */

  drawWorld(game) {
    const ctx = this.ctx;
    const world = game.world;
    this.drawStorm(game);
    this.drawBlocks(game);
    this.drawPortal(game);
    this.drawParticles(game);
    this.drawPlayer(game);
    this.drawCursor(game);
  }

  visibleTiles(game) {
    const { cam, flipAnim } = game;
    const cos = Math.cos(Math.PI * flipAnim);
    const sy = Math.max(0.25, Math.abs(cos));
    const zoom = game.state === 'title' ? TITLE_ZOOM : GAME_ZOOM;
    const halfW = this.w / 2 / zoom;
    const halfH = this.h / 2 / (zoom * sy);
    const x0 = Math.max(0, Math.floor((cam.x - halfW) / TILE) - 2);
    const x1 = Math.min(WORLD_W - 1, Math.ceil((cam.x + halfW) / TILE) + 2);
    const y0 = Math.max(0, Math.floor((cam.y - halfH) / TILE) - 2);
    const y1 = Math.min(WORLD_H - 1, Math.ceil((cam.y + halfH) / TILE) + 2);
    return { x0, x1, y0, y1 };
  }

  drawBlocks(game) {
    const ctx = this.ctx;
    const world = game.world;
    const seed = world.seed;
    const view = this.visibleTiles(game);
    for (let y = view.y0; y <= view.y1; y++) {
      for (let x = view.x0; x <= view.x1; x++) {
        const id = world.get(x, y);
        if (id === BLOCK.AIR) continue;
        if (y >= STORM_LOW || y < STORM_HIGH) continue;
        const flags = {
          openTop: isMirrored(id) ? !world.isSolid(x, y + 1) : !world.isSolid(x, y - 1),
          openBottom: isMirrored(id) ? !world.isSolid(x, y - 1) : !world.isSolid(x, y + 1),
          openLeft: isMirrored(id) ? !world.isSolid(x + 1, y) : !world.isSolid(x - 1, y),
          openRight: isMirrored(id) ? !world.isSolid(x - 1, y) : !world.isSolid(x + 1, y),
          oreNear: baseId(id) === BLOCK.STONE && world.touchesOre(x, y),
        };
        ctx.save();
        ctx.translate(x * TILE, y * TILE);
        drawBlockArt(ctx, id, flags, game.clock, x, y, seed);
        ctx.restore();
      }
    }
  }

  drawStorm(game) {
    const ctx = this.ctx;
    const t = game.clock;
    const seed = game.world.seed;
    const wpx = WORLD_W * TILE;

    // Lower storm: a sea of cloud that swallows anyone who falls.
    const lowY = STORM_LOW * TILE;
    const lowGrad = ctx.createLinearGradient(0, lowY - 30, 0, WORLD_H * TILE);
    lowGrad.addColorStop(0, 'rgba(48, 34, 78, 0)');
    lowGrad.addColorStop(0.25, 'rgba(43, 30, 72, 0.88)');
    lowGrad.addColorStop(0.7, '#1d1535');
    lowGrad.addColorStop(1, '#0d0a1d');
    ctx.fillStyle = lowGrad;
    ctx.fillRect(0, lowY - 34, wpx, WORLD_H * TILE - lowY + 34);

    for (let i = 0; i < 34; i++) {
      const row = i % 4;
      const speed = 6 + row * 4;
      const x = ((hash2(i, 4, seed) * wpx + t * speed) % (wpx + 260)) - 130;
      const y = lowY + 6 + row * 26 + Math.sin(t * 0.9 + i * 1.7) * 5;
      const s = 0.8 + hash2(i, 6, seed) * 1.5;
      ctx.fillStyle = row % 2 === 0 ? 'rgba(74, 58, 106, 0.5)' : 'rgba(56, 43, 86, 0.55)';
      for (const [dx, dy, r] of [
        [0, 0, 22],
        [22, -6, 16],
        [-20, -4, 17],
        [8, 8, 20],
      ]) {
        ctx.beginPath();
        ctx.ellipse(x + dx * s, y + dy * s, r * s, r * 0.55 * s, 0, 0, TAU);
        ctx.fill();
      }
    }
    // A faint lightning shimmer deep in the storm.
    const cycle = t % 7.3;
    if (cycle < 0.14) {
      const lx = 260 + hash2(Math.floor(t / 7.3), 9, seed) * (wpx - 520);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(196, 208, 255, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lx, lowY + 8);
      ctx.lineTo(lx - 12, lowY + 44);
      ctx.lineTo(lx + 6, lowY + 60);
      ctx.lineTo(lx - 8, lowY + 96);
      ctx.stroke();
      ctx.restore();
    }

    // Upper storm: the same clouds seen over the other shoulder.
    const highY = STORM_HIGH * TILE;
    const highGrad = ctx.createLinearGradient(0, 0, 0, highY + 20);
    highGrad.addColorStop(0, '#0b0818');
    highGrad.addColorStop(0.55, 'rgba(36, 25, 62, 0.9)');
    highGrad.addColorStop(1, 'rgba(48, 34, 78, 0)');
    ctx.fillStyle = highGrad;
    ctx.fillRect(0, 0, wpx, highY + 24);
    for (let i = 0; i < 14; i++) {
      const x = ((hash2(i, 14, seed) * wpx - t * 5) % (wpx + 220) + wpx + 220) % (wpx + 220) - 110;
      const y = 30 + (i % 3) * 34 + Math.sin(t + i) * 4;
      ctx.fillStyle = i % 2 ? 'rgba(63, 49, 94, 0.55)' : 'rgba(45, 34, 70, 0.6)';
      ctx.beginPath();
      ctx.ellipse(x, y, 48, 20, 0, 0, TAU);
      ctx.ellipse(x + 38, y + 8, 34, 14, 0, 0, TAU);
      ctx.fill();
    }
  }

  drawPortal(game) {
    const portal = game.world.portal;
    if (!portal) return;
    const ctx = this.ctx;
    const t = game.clock;
    const px = portal.x * TILE;
    const py = portal.y * TILE;
    const pw = portal.w * TILE;
    const ph = portal.h * TILE;
    ctx.save();

    // Arch stones framing the doorway.
    ctx.fillStyle = '#37324f';
    ctx.fillRect(px - 6, py - 8, 6, ph + 8);
    ctx.fillRect(px + pw, py - 8, 6, ph + 8);
    ctx.fillRect(px - 6, py - 14, pw + 12, 8);
    ctx.fillStyle = '#4e486e';
    ctx.fillRect(px - 4, py - 6, 2, ph);
    ctx.fillRect(px + pw + 2, py - 6, 2, ph);
    ctx.fillStyle = PALETTE.sun;
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(px - 4, py + 10 + i * 18, 2, 2);
      ctx.fillRect(px + pw + 2, py + 10 + i * 18, 2, 2);
    }
    ctx.fillStyle = PALETTE.portalRune;
    ctx.beginPath();
    ctx.arc(px + pw / 2, py - 10, 3, 0, TAU);
    ctx.fill();

    // The shimmering sheet of sky inside.
    const swirl = ctx.createLinearGradient(px, py, px + pw, py + ph);
    swirl.addColorStop(0, 'rgba(142, 241, 255, 0.85)');
    swirl.addColorStop(0.45, 'rgba(96, 140, 255, 0.7)');
    swirl.addColorStop(1, 'rgba(200, 150, 255, 0.85)');
    ctx.fillStyle = swirl;
    ctx.fillRect(px, py, pw, ph);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const yy = py + ((t * 34 + i * 18) % ph);
      ctx.fillStyle = `rgba(230, 255, 255, ${0.18 + 0.1 * Math.sin(t * 3 + i)})`;
      ctx.fillRect(px + 3 + i * 6, yy, pw - 6 - i * 6, 2);
    }
    const aura = ctx.createRadialGradient(px + pw / 2, py + ph / 2, 4, px + pw / 2, py + ph / 2, 70);
    aura.addColorStop(0, 'rgba(150, 240, 255, 0.45)');
    aura.addColorStop(0.5, 'rgba(120, 140, 255, 0.16)');
    aura.addColorStop(1, 'rgba(90, 80, 200, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(px - 80, py - 80, pw + 160, ph + 160);
    ctx.restore();

    // Runes orbiting the frame.
    for (let i = 0; i < 5; i++) {
      const a = t * 0.9 + (i / 5) * TAU;
      const rx = px + pw / 2 + Math.cos(a) * (pw / 2 + 12);
      const ry = py + ph / 2 + Math.sin(a) * (ph / 2 + 10);
      ctx.fillStyle = i % 2 ? PALETTE.sun : PALETTE.portal;
      ctx.globalAlpha = 0.8;
      ctx.fillRect(rx - 1, ry - 1, 3, 3);
    }
    ctx.restore();
  }

  drawParticles(game) {
    const ctx = this.ctx;
    for (const p of game.particles) {
      const life = clamp(p.life / p.max, 0, 1);
      ctx.globalAlpha = life;
      if (p.glow) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.6 + life), 0, TAU);
        ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  drawPlayer(game) {
    const ctx = this.ctx;
    const p = game.player;
    const t = game.clock;
    const walking = Math.abs(p.vx) > 4 && p.onGround;
    const bob = walking ? Math.abs(Math.sin(p.anim)) * 1.2 : 0;
    const air = !p.onGround;
    const face = p.face >= 0 ? 1 : -1;
    const flicker = p.invuln > 0 ? (Math.sin(t * 34) > 0 ? 0.45 : 1) : 1;
    const legSwing = walking ? Math.sin(p.anim) * 3 : 0;

    ctx.save();
    ctx.globalAlpha = flicker;
    ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
    if (p.gravity < 0) ctx.rotate(Math.PI);
    ctx.scale(face * 1.22, 1.22);
    ctx.translate(-7, -14);

    // soft lantern glow behind the pack
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(4, 14, 0, 4, 14, 16);
    glow.addColorStop(0, 'rgba(255, 196, 92, 0.45)');
    glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-14, 0, 36, 32);
    ctx.restore();

    // scarf tail, streaming behind
    ctx.fillStyle = '#d99a3f';
    const wave = Math.sin(t * 8 + 1) * 1.4;
    ctx.fillRect(-2, 9 + wave, 4, 2);
    ctx.fillRect(-5, 10 + wave, 3, 2);
    ctx.fillStyle = '#f0b958';
    ctx.fillRect(-2, 9 + wave, 2, 1);

    // backpack
    ctx.fillStyle = '#3d3350';
    rr(ctx, 0, 11, 5, 8, 2);
    ctx.fill();
    ctx.fillStyle = '#2b2438';
    ctx.fillRect(1, 13, 3, 4);
    ctx.fillStyle = PALETTE.sun;
    ctx.fillRect(2, 14, 1, 1);

    // legs
    ctx.fillStyle = '#30485c';
    ctx.fillRect(3, 19 + (air ? -1 : 0), 3, 6);
    ctx.fillRect(8, 19 + (air ? 1 : 0), 3, 6);
    ctx.fillStyle = '#223548';
    ctx.fillRect(3, 22, 3, 3);
    ctx.fillRect(8, 22, 3, 3);
    // boots
    ctx.fillStyle = '#3d2c46';
    ctx.fillRect(2, 24 + legSwing * 0.4, 4, 3);
    ctx.fillRect(8, 24 - legSwing * 0.4, 4, 3);
    ctx.fillStyle = '#57405f';
    ctx.fillRect(2, 24 + legSwing * 0.4, 4, 1);
    ctx.fillRect(8, 24 - legSwing * 0.4, 4, 1);

    // cloak body
    ctx.fillStyle = '#2c7078';
    rr(ctx, 2, 9 - bob, 10, 11, 3);
    ctx.fill();
    ctx.fillStyle = '#235a63';
    ctx.fillRect(3, 16 - bob, 8, 4);
    ctx.fillStyle = '#3c8a8c';
    ctx.fillRect(3, 10 - bob, 2, 7);
    // belt
    ctx.fillStyle = '#d99a3f';
    ctx.fillRect(2, 17 - bob, 10, 2);
    ctx.fillStyle = '#ffd88a';
    ctx.fillRect(6, 17 - bob, 2, 1);

    // arm
    ctx.fillStyle = '#2c7078';
    ctx.fillRect(10, 11 - bob, 3, 5);
    ctx.fillStyle = '#e0a97f';
    ctx.fillRect(11, 15 - bob, 3, 3);

    // head + hood
    ctx.fillStyle = '#1f5560';
    rr(ctx, 3, 2 - bob, 9, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#e8b189';
    rr(ctx, 4, 4 - bob, 7, 6, 2);
    ctx.fill();
    ctx.fillStyle = '#3a2b39';
    ctx.fillRect(4, 3 - bob, 6, 2);
    ctx.fillRect(4, 4 - bob, 2, 3);
    // goggles
    ctx.fillStyle = '#2a1d2c';
    ctx.fillRect(4, 6 - bob, 7, 3);
    ctx.fillStyle = '#ffcf6b';
    ctx.fillRect(5, 6.6 - bob, 2, 2);
    ctx.fillRect(8, 6.6 - bob, 2, 2);
    ctx.fillStyle = '#fff3c2';
    ctx.fillRect(5, 6.6 - bob, 1, 1);
    ctx.fillRect(8, 6.6 - bob, 1, 1);
    // collar
    ctx.fillStyle = '#d99a3f';
    ctx.fillRect(4, 9.5 - bob, 7, 1.5);

    ctx.restore();
  }

  drawCursor(game) {
    if (game.state !== 'play' || !game.hover || !game.input.mouse.inside) return;
    const ctx = this.ctx;
    const { x, y } = game.hover;
    if (!game.world.inside(x, y)) return;
    const inReach = game.player.withinReach((x + 0.5) * TILE, (y + 0.5) * TILE);
    ctx.save();
    ctx.strokeStyle = inReach ? 'rgba(255, 231, 170, 0.9)' : 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x * TILE + 0.5, y * TILE + 0.5, TILE - 1, TILE - 1);
    const c = 4;
    ctx.fillStyle = inReach ? '#ffdf8a' : 'rgba(255,255,255,0.35)';
    ctx.fillRect(x * TILE, y * TILE, c, 1);
    ctx.fillRect(x * TILE, y * TILE, 1, c);
    ctx.fillRect((x + 1) * TILE - c, y * TILE, c, 1);
    ctx.fillRect((x + 1) * TILE - 1, y * TILE, 1, c);
    ctx.fillRect(x * TILE, (y + 1) * TILE - 1, c, 1);
    ctx.fillRect(x * TILE, (y + 1) * TILE - c, 1, c);
    ctx.fillRect((x + 1) * TILE - c, (y + 1) * TILE - 1, c, 1);
    ctx.fillRect((x + 1) * TILE - 1, (y + 1) * TILE - c, 1, c);
    ctx.restore();
  }

  /* ------------------------------------------------------------------- HUD */

  drawHUD(game) {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    const s = clamp(Math.min(w / 1280, h / 720), 0.62, 1.35);

    // top scrim
    const scrim = ctx.createLinearGradient(0, 0, 0, 120 * s);
    scrim.addColorStop(0, 'rgba(9, 6, 20, 0.55)');
    scrim.addColorStop(1, 'rgba(9, 6, 20, 0)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, 120 * s);

    // hearts
    for (let i = 0; i < 3; i++) {
      const filled = i < game.player.lives;
      const low = game.player.lives === 1 && filled;
      drawHeart(ctx, 26 * s + i * 30 * s, 24 * s, 22 * s, filled, low ? 0.5 + 0.5 * Math.sin(game.clock * 6) : 0);
    }
    pixelText(ctx, 'LIVES', 26 * s, 74 * s, 9 * s, 'rgba(236, 222, 250, 0.55)', 'left', '700', FONTS.pixel, 2 * s);

    // gravity badge
    const gy = 92 * s;
    ctx.save();
    rr(ctx, 24 * s, gy, 104 * s, 22 * s, 5 * s);
    ctx.fillStyle = 'rgba(18, 13, 34, 0.7)';
    ctx.fill();
    ctx.strokeStyle = game.player.gravity < 0 ? 'rgba(143, 240, 199, 0.6)' : 'rgba(120, 100, 170, 0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    const gLabel = game.player.gravity < 0 ? 'GRAVITY ↑' : 'GRAVITY ↓';
    pixelText(ctx, gLabel, 34 * s, gy + 15 * s, 10 * s, game.player.gravity < 0 ? PALETTE.mint : 'rgba(214, 202, 240, 0.8)', 'left', '700', FONTS.pixel, 1 * s);

    // sunstone counter, centre
    const cx = w / 2;
    const total = Math.max(SUNSTONES_NEEDED, game.sunstones);
    pixelText(ctx, 'SUNSTONES', cx, 26 * s, 10 * s, 'rgba(240, 224, 200, 0.66)', 'center', '700', FONTS.pixel, 3 * s);
    drawGem(ctx, cx - 52 * s, 34 * s, 24 * s, true, game.clock);
    pixelText(ctx, `${game.sunstones}`, cx + 4 * s, 58 * s, 26 * s, '#ffe6a8', 'right', '700', FONTS.pixel);
    pixelText(ctx, '/', cx + 10 * s, 56 * s, 20 * s, 'rgba(255, 230, 168, 0.55)', 'center');
    pixelText(ctx, `${total}`, cx + 16 * s, 58 * s, 26 * s, 'rgba(255, 230, 168, 0.55)', 'left');
    const open = game.sunstones >= SUNSTONES_NEEDED;
    const objective = open ? 'THE SKY PORTAL IS OPEN — STEP THROUGH' : 'DIG OUT SIX SUNSTONES TO WAKE THE SKY PORTAL';
    pixelText(ctx, objective, cx, 80 * s, 9 * s, open ? PALETTE.mint : 'rgba(226, 210, 246, 0.55)', 'center', '700', FONTS.pixel, 1.6 * s);
    if (open) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const a = 0.2 + 0.12 * Math.sin(game.clock * 4);
      ctx.fillStyle = `rgba(143, 240, 255, ${a})`;
      rr(ctx, cx - 150 * s, 88 * s, 300 * s, 3 * s, 2);
      ctx.fill();
      ctx.restore();
    }

    // timer, right
    pixelText(ctx, 'TIME', w - 28 * s, 26 * s, 10 * s, 'rgba(240, 224, 200, 0.66)', 'right', '700', FONTS.pixel, 3 * s);
    const mins = Math.floor(game.time / 60);
    const secs = Math.floor(game.time % 60);
    const clockText = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    pixelText(ctx, clockText, w - 28 * s, 54 * s, 24 * s, '#f6e8cf', 'right', '700', FONTS.pixel);
    // little clock ticks
    ctx.save();
    ctx.strokeStyle = 'rgba(246, 232, 207, 0.4)';
    ctx.lineWidth = 1.4 * s;
    const clx = w - 30 * s - spacedWidth(ctx, clockText, 24 * s, '700', FONTS.pixel, 0) - 14 * s;
    ctx.beginPath();
    ctx.arc(clx, 46 * s, 7 * s, 0, TAU);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(clx, 46 * s);
    ctx.lineTo(clx, 41 * s);
    ctx.moveTo(clx, 46 * s);
    ctx.lineTo(clx + 4 * s, 46 * s);
    ctx.stroke();
    ctx.restore();

    // hotbar
    const slot = 44 * s;
    const gap = 6 * s;
    const totalW = HOTBAR.length * slot + (HOTBAR.length - 1) * gap;
    const hx = cx - totalW / 2;
    const hy = h - slot - 18 * s;
    for (let i = 0; i < HOTBAR.length; i++) {
      const x = hx + i * (slot + gap);
      const active = i === game.selected;
      ctx.save();
      rr(ctx, x, hy - (active ? 4 * s : 0), slot, slot, 5 * s);
      ctx.fillStyle = active ? 'rgba(46, 34, 70, 0.94)' : 'rgba(20, 15, 38, 0.82)';
      ctx.fill();
      ctx.strokeStyle = active ? PALETTE.amber : 'rgba(129, 111, 173, 0.55)';
      ctx.lineWidth = active ? 2 * s : 1 * s;
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.translate(x + slot * 0.16, hy - (active ? 4 * s : 0) + slot * 0.14);
      ctx.scale((slot * 0.68) / TILE, (slot * 0.68) / TILE);
      drawBlockArt(
        ctx,
        HOTBAR[i],
        { openTop: false, openBottom: false, openLeft: false, openRight: false, oreNear: false },
        game.clock,
        i + 4,
        2,
        game.world.seed,
      );
      ctx.restore();
      pixelText(ctx, `${i + 1}`, x + 4 * s, hy + 12 * s - (active ? 4 * s : 0), 9 * s, active ? '#ffe6a8' : 'rgba(210, 196, 236, 0.5)', 'left', '700');
    }
    const activeName = BLOCKS[HOTBAR[game.selected]].name;
    pixelText(ctx, activeName.toUpperCase(), cx, hy - 12 * s, 10 * s, '#ffe6a8', 'center', '700', FONTS.pixel, 2 * s);

    // control hints
    pixelText(ctx, 'G  FLIP GRAVITY', 26 * s, h - 22 * s, 9 * s, 'rgba(230, 214, 250, 0.6)', 'left', '700', FONTS.pixel, 1.2 * s);
    pixelText(ctx, 'LMB MINE  ·  RMB BUILD  ·  P PAUSE', w - 26 * s, h - 22 * s, 9 * s, 'rgba(230, 214, 250, 0.6)', 'right', '700', FONTS.pixel, 1.2 * s);
  }

  drawToasts(game) {
    if (!game.toast) return;
    const ctx = this.ctx;
    const life = game.toast.time;
    const alpha = clamp(life / 0.5, 0, 1);
    const y = 126 * clamp(this.h / 720, 0.7, 1.3);
    ctx.save();
    ctx.globalAlpha = alpha;
    const width = Math.max(220, spacedWidth(ctx, game.toast.text, 12, '700', FONTS.pixel, 2) + 44);
    rr(ctx, this.w / 2 - width / 2, y - 17, width, 30, 8);
    ctx.fillStyle = 'rgba(18, 12, 34, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 199, 94, 0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = alpha;
    pixelText(ctx, game.toast.text, this.w / 2, y + 4, 12, '#ffdd97', 'center', '700', FONTS.pixel, 2);
    ctx.restore();
  }

  /* --------------------------------------------------------------- screens */

  drawTitle(game) {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    const s = clamp(Math.min(w / 1280, h / 720), 0.62, 1.35);
    const t = game.clock;

    const scrim = ctx.createLinearGradient(0, 0, 0, h);
    scrim.addColorStop(0, 'rgba(7, 5, 18, 0.8)');
    scrim.addColorStop(0.36, 'rgba(7, 5, 18, 0.2)');
    scrim.addColorStop(0.82, 'rgba(7, 5, 18, 0.55)');
    scrim.addColorStop(1, 'rgba(7, 5, 18, 0.94)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, w, h);

    // floating gems either side of the logo
    drawGem(ctx, w / 2 - 264 * s, 92 * s, 20 * s, true, t);
    drawGem(ctx, w / 2 + 246 * s, 92 * s, 20 * s, true, t + 1.4);

    drawExtrudedTitle(ctx, 'FLIPFALL', w / 2, 138 * s, 76 * s, [
      [0, '#fff6d6'],
      [0.45, '#ffd069'],
      [0.78, '#ff9a63'],
      [1, '#e2637a'],
    ]);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `700 ${30 * s}px ${FONTS.pixel}`;
    ctx.letterSpacing = `${12 * s}px`;
    ctx.fillStyle = '#ffdf9a';
    ctx.fillText('ISLES', w / 2, 178 * s);
    ctx.restore();

    const tagline = 'A GRAVITY-FLIPPING VOXEL SANDBOX';
    const tagW = spacedWidth(ctx, tagline, 10 * s, '700', FONTS.pixel, 3 * s) + 34 * s;
    ctx.save();
    rr(ctx, w / 2 - tagW / 2, 190 * s, tagW, 24 * s, 6 * s);
    ctx.fillStyle = 'rgba(9, 6, 20, 0.74)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 208, 130, 0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    pixelText(ctx, tagline, w / 2, 206 * s, 10 * s, 'rgba(240, 224, 250, 0.86)', 'center', '700', FONTS.pixel, 3 * s);

    pixelText(ctx, 'MINE 6 SUNSTONES  ·  FLIP GRAVITY  ·  WAKE THE SKY PORTAL', w / 2, 612 * s, 10 * s, 'rgba(243, 226, 199, 0.82)', 'center', '700', FONTS.pixel, 2 * s);
    const pulse = 0.5 + 0.5 * Math.sin(t * 3.4);
    ctx.save();
    ctx.globalAlpha = 0.55 + 0.45 * pulse;
    pixelText(ctx, 'PRESS ENTER TO PLAY', w / 2, 648 * s, 21 * s, '#ffe6a8', 'center', '700', FONTS.pixel, 3 * s);
    ctx.restore();
    pixelText(ctx, 'A/D move  ·  Space jump  ·  G flip  ·  LMB mine  ·  RMB build  ·  1-6 block  ·  P pause  ·  R restart', w / 2, 672 * s, 9 * s, 'rgba(226, 208, 244, 0.6)', 'center', '400', FONTS.pixel, 1 * s);
    pixelText(ctx, `seed ${game.world.seed} · every block, pixel and sound synthesized in code`, w / 2, 694 * s, 9 * s, 'rgba(205, 188, 232, 0.45)', 'center', '400', FONTS.pixel, 1 * s);
  }

  drawPause(game) {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    const s = clamp(Math.min(w / 1280, h / 720), 0.62, 1.35);
    ctx.fillStyle = 'rgba(7, 5, 18, 0.62)';
    ctx.fillRect(0, 0, w, h);
    const pw = 420 * s;
    const ph = 190 * s;
    const x = w / 2 - pw / 2;
    const y = h / 2 - ph / 2;
    this.card(x, y, pw, ph, s);
    pixelText(ctx, 'PAUSED', w / 2, y + 72 * s, 34 * s, '#ffe6a8', 'center', '700', FONTS.pixel, 6 * s);
    pixelText(ctx, 'The isles hold their breath.', w / 2, y + 106 * s, 11 * s, 'rgba(228, 213, 248, 0.8)', 'center', '400', FONTS.body);
    pixelText(ctx, 'P  RESUME     ·     R  RESTART', w / 2, y + 148 * s, 10 * s, PALETTE.mint, 'center', '700', FONTS.pixel, 1.6 * s);
  }

  drawWin(game) {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    const s = clamp(Math.min(w / 1280, h / 720), 0.62, 1.35);
    const t = game.clock;

    const overlay = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.66);
    overlay.addColorStop(0, 'rgba(9, 8, 24, 0.42)');
    overlay.addColorStop(1, 'rgba(6, 5, 16, 0.86)');
    ctx.fillStyle = overlay;
    ctx.fillRect(0, 0, w, h);

    // sun rays behind the card
    ctx.save();
    ctx.translate(w / 2, h / 2 - 20 * s);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + t * 0.06;
      ctx.fillStyle = `rgba(255, 205, 110, ${0.035 + 0.02 * Math.sin(t + i)})`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, w * 0.6, a, a + 0.09);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const pw = 660 * s;
    const ph = 430 * s;
    const x = w / 2 - pw / 2;
    const y = h / 2 - ph / 2;
    this.card(x, y, pw, ph, s, 'rgba(70, 52, 110, 0.95)');

    pixelText(ctx, 'THE SKY PORTAL CARRIES YOU HOME', w / 2, y + 58 * s, 11 * s, PALETTE.mint, 'center', '700', FONTS.pixel, 2.4 * s);
    drawExtrudedTitle(ctx, 'ISLES', w / 2, y + 118 * s, 52 * s, [
      [0, '#fff7da'],
      [0.5, '#ffd069'],
      [1, '#e88a55'],
    ]);
    pixelText(ctx, 'RESTORED', w / 2, y + 152 * s, 22 * s, '#ffe6a8', 'center', '700', FONTS.pixel, 10 * s);

    // six lit sunstones
    for (let i = 0; i < 6; i++) {
      drawGem(ctx, w / 2 - 105 * s + i * 38 * s, y + 178 * s, 26 * s, true, t + i * 0.3);
    }

    const mins = Math.floor(game.time / 60);
    const secs = Math.floor(game.time % 60);
    const stats = [
      ['TIME', `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`],
      ['SUNSTONES', '6 / 6'],
      ['LIVES LEFT', `${game.player.lives} / 3`],
    ];
    const sy = y + 236 * s;
    for (let i = 0; i < stats.length; i++) {
      const sx = x + 60 * s + i * ((pw - 120 * s) / 3);
      pixelText(ctx, stats[i][0], sx, sy, 9 * s, 'rgba(224, 208, 245, 0.55)', 'center', '700', FONTS.pixel, 1.4 * s);
      pixelText(ctx, stats[i][1], sx, sy + 26 * s, 20 * s, '#f6e8cf', 'center', '700', FONTS.pixel);
    }

    ctx.save();
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 3);
    pixelText(ctx, 'PRESS R TO PLAY AGAIN', w / 2, y + 330 * s, 13 * s, '#ffdd97', 'center', '700', FONTS.pixel, 2 * s);
    ctx.restore();
    pixelText(ctx, 'The storm closes below. The isles keep their light.', w / 2, y + 362 * s, 11 * s, 'rgba(227, 212, 246, 0.66)', 'center', '400', FONTS.body);
    pixelText(ctx, 'flipfall isles', w / 2, y + 400 * s, 9 * s, 'rgba(200, 184, 228, 0.35)', 'center', '400', FONTS.pixel, 2 * s);
  }

  drawLose(game) {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    const s = clamp(Math.min(w / 1280, h / 720), 0.62, 1.35);
    const t = game.clock;

    ctx.fillStyle = 'rgba(6, 4, 14, 0.7)';
    ctx.fillRect(0, 0, w, h);

    const pw = 620 * s;
    const ph = 380 * s;
    const x = w / 2 - pw / 2;
    const y = h / 2 - ph / 2;
    this.card(x, y, pw, ph, s, 'rgba(66, 40, 74, 0.95)');

    // little storm wisps rising behind the text
    ctx.save();
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 5; i++) {
      const cx = x + 60 * s + i * 120 * s;
      const cy = y + ph - 24 * s - Math.sin(t * 0.8 + i) * 6 * s;
      ctx.fillStyle = 'rgba(78, 58, 108, 0.5)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 54 * s, 15 * s, 0, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    pixelText(ctx, 'THE STORM KEEPS WHAT FALLS', w / 2, y + 60 * s, 11 * s, PALETTE.rose, 'center', '700', FONTS.pixel, 2.2 * s);
    drawExtrudedTitle(ctx, 'SWALLOWED', w / 2, y + 126 * s, 44 * s, [
      [0, '#ffe0e6'],
      [0.45, '#ff9a9f'],
      [1, '#a63a5c'],
    ]);
    pixelText(ctx, 'the isles go quiet', w / 2, y + 168 * s, 16 * s, 'rgba(248, 219, 228, 0.65)', 'center', '400', FONTS.body);

    const mins = Math.floor(game.time / 60);
    const secs = Math.floor(game.time % 60);
    pixelText(ctx, 'SUNSTONES', w / 2 - 110 * s, y + 216 * s, 9 * s, 'rgba(224, 208, 245, 0.5)', 'center', '700', FONTS.pixel, 1.4 * s);
    pixelText(ctx, `${game.sunstones} / 6`, w / 2 - 110 * s, y + 242 * s, 20 * s, '#ffe0a4', 'center', '700', FONTS.pixel);
    pixelText(ctx, 'TIME', w / 2, y + 216 * s, 9 * s, 'rgba(224, 208, 245, 0.5)', 'center', '700', FONTS.pixel, 1.4 * s);
    pixelText(ctx, `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`, w / 2, y + 242 * s, 20 * s, '#f6e8cf', 'center', '700', FONTS.pixel);
    pixelText(ctx, 'LIVES', w / 2 + 110 * s, y + 216 * s, 9 * s, 'rgba(224, 208, 245, 0.5)', 'center', '700', FONTS.pixel, 1.4 * s);
    pixelText(ctx, '0 / 3', w / 2 + 110 * s, y + 242 * s, 20 * s, '#ff9aa6', 'center', '700', FONTS.pixel);

    ctx.save();
    ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 3);
    pixelText(ctx, 'PRESS R TO TRY AGAIN', w / 2, y + 306 * s, 13 * s, '#ffdd97', 'center', '700', FONTS.pixel, 2 * s);
    ctx.restore();
    pixelText(ctx, 'Mind the edges, and mine with your feet on solid cloud.', w / 2, y + 340 * s, 11 * s, 'rgba(227, 212, 246, 0.6)', 'center', '400', FONTS.body);
  }

  card(x, y, w, h, s, edge = 'rgba(118, 96, 166, 0.9)') {
    const ctx = this.ctx;
    ctx.save();
    rr(ctx, x, y, w, h, 12 * s);
    ctx.fillStyle = 'rgba(15, 11, 31, 0.93)';
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 2 * s;
    ctx.stroke();
    rr(ctx, x + 5 * s, y + 5 * s, w - 10 * s, h - 10 * s, 8 * s);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  drawVignette() {
    const ctx = this.ctx;
    const g = ctx.createRadialGradient(this.w / 2, this.h / 2, this.h * 0.32, this.w / 2, this.h / 2, this.w * 0.72);
    g.addColorStop(0, 'rgba(6, 4, 16, 0)');
    g.addColorStop(1, 'rgba(6, 4, 16, 0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.w, this.h);
  }
}
