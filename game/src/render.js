// Everything the eye sees: the graded sky, drifting clouds, the islands' blocks, the sunstones,
// the portal, particles, the sky-miner and the HUD. The one trick that matters: when gravity points
// up the whole view is mirrored vertically, so the upside-down isle overhead reads as firm ground
// and the miner always falls toward the bottom of the screen. `screenToWorld` inverts that.

import { AIR, BLOCKS, CLOUD, DEEPSTONE, GRASS, LEAVES, PORTAL, SUNSTONE, TILE, VIEW, WOOD, WORLD } from './config.js';
import { hash2 } from './random.js';

const DAY_TOP = '#74c3e8';
const DAY_MID = '#b6e2f4';
const DAY_LOW = '#eaf6fb';
const DUSK_TOP = '#131735';
const DUSK_MID = '#38284f';
const DUSK_LOW = '#6b3f63';

const FONT_HUD = 'ui-monospace, "SF Mono", "Courier New", monospace';
const FONT_TITLE = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

function rgbOf(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(a, b, t) {
  const A = rgbOf(a);
  const B = rgbOf(b);
  const k = Math.min(1, Math.max(0, t));
  return `rgb(${Math.round(A[0] + (B[0] - A[0]) * k)},${Math.round(A[1] + (B[1] - A[1]) * k)},${Math.round(A[2] + (B[2] - A[2]) * k)})`;
}

/** The vertical scale the world is drawn at: 1 upright, 0 mid-flip, -1 fully flipped. */
export function flipScale(game) {
  return Math.cos(Math.PI * game.flipAnim);
}

/** Turn a point on the canvas back into a world tile position. */
export function screenToWorld(game, sx, sy) {
  const raw = flipScale(game);
  const s = Math.abs(raw) < 0.08 ? (raw < 0 ? -0.08 : 0.08) : raw;
  return {
    x: ((sx - VIEW.width / 2) + game.camera.x * TILE) / TILE,
    y: ((sy - VIEW.height / 2) / s + game.camera.y * TILE) / TILE,
  };
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');

  const stars = [];
  for (let i = 0; i < 130; i += 1) {
    stars.push({
      x: hash2(i, 3, 11) * VIEW.width,
      y: hash2(i, 7, 12) * VIEW.height * 0.72,
      r: 0.7 + hash2(i, 9, 13) * 1.6,
      phase: hash2(i, 5, 14) * 6.283,
    });
  }

  const puffs = [];
  for (let i = 0; i < 11; i += 1) {
    puffs.push({
      x: hash2(i, 21, 1) * WORLD.width,
      y: 6 + hash2(i, 22, 2) * 20,
      w: 4 + hash2(i, 23, 3) * 7,
      drift: 0.1 + hash2(i, 24, 4) * 0.22,
      alpha: 0.3 + hash2(i, 25, 5) * 0.4,
    });
  }

  // ---------------------------------------------------------------------------------------

  function tileShade(kind, x, y) {
    const b = BLOCKS[kind];
    const px = x * TILE;
    const py = y * TILE;
    ctx.fillStyle = b.base;
    ctx.fillRect(px, py, TILE, TILE);
    if (kind === GRASS) {
      const up = BLOCKS[world_get(x, y - 1)].solid;
      const down = BLOCKS[world_get(x, y + 1)].solid;
      const grow = up && !down;
      const cy = grow ? py + TILE - 9 : py;
      ctx.fillStyle = b.top;
      ctx.fillRect(px, cy, TILE, 9);
      ctx.fillStyle = b.topLight;
      ctx.fillRect(px, grow ? cy + 5 : cy, TILE, 3);
      // a few blades hanging or standing
      for (let i = 0; i < 3; i += 1) {
        const fx = Math.floor(hash2(x, y, 30 + i) * (TILE - 5));
        ctx.fillStyle = i === 1 ? b.topDark : b.top;
        ctx.fillRect(px + fx, grow ? cy + 9 : cy - 3, 2, 3);
      }
      ctx.fillStyle = b.dark;
      for (let i = 0; i < 2; i += 1) {
        const fx = Math.floor(hash2(x, y, 40 + i) * (TILE - 6));
        const fy = Math.floor(hash2(x, y, 50 + i) * (TILE - 16)) + (grow ? 0 : 11);
        ctx.fillRect(px + fx, py + fy, 4, 3);
      }
    }
    if (b.light) {
      for (let i = 0; i < 3; i += 1) {
        const fx = Math.floor(hash2(x, y, 60 + i) * (TILE - 7));
        const fy = Math.floor(hash2(x, y, 70 + i) * (TILE - 7));
        ctx.fillStyle = i === 0 ? b.dark : b.light;
        ctx.fillRect(px + fx, py + fy, 5, 4);
      }
    }
    if (kind === LEAVES) {
      for (let i = 0; i < 3; i += 1) {
        const fx = Math.floor(hash2(x, y, 80 + i) * (TILE - 10));
        const fy = Math.floor(hash2(x, y, 90 + i) * (TILE - 10));
        ctx.fillStyle = i % 2 === 0 ? '#27532f' : b.light;
        ctx.fillRect(px + fx, py + fy, 7, 6);
      }
    } else if (kind === WOOD) {
      ctx.fillStyle = b.dark;
      for (const fx of [6, 15, 24]) ctx.fillRect(px + fx, py, 2, TILE);
      ctx.fillStyle = b.light;
      ctx.fillRect(px + 10, py + 4, 3, TILE - 8);
    } else if (kind === DEEPSTONE) {
      for (let i = 0; i < 3; i += 1) {
        const fx = Math.floor(hash2(x, y, 100 + i) * (TILE - 5));
        const fy = Math.floor(hash2(x, y, 110 + i) * (TILE - 5));
        ctx.fillStyle = i === 0 ? '#6ad2e8' : '#242936';
        ctx.fillRect(px + fx, py + fy, 3, 3);
      }
    }
    // A quiet inner shadow so tiles read as blocks, not a flat field of colour.
    ctx.fillStyle = 'rgba(12,10,24,0.14)';
    ctx.fillRect(px, py + TILE - 2, TILE, 2);
    ctx.fillRect(px + TILE - 2, py, 2, TILE);
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    ctx.fillRect(px, py, TILE, 2);
  }

  // A tiny indirection so tileShade can ask the world for a neighbour without the world object.
  let worldRef = null;
  function world_get(x, y) {
    return worldRef ? worldRef.get(x, y) : AIR;
  }

  function drawCloudBlock(x, y) {
    const px = x * TILE;
    const py = y * TILE;
    ctx.fillStyle = '#dfe9fb';
    roundRect(px + 1, py + 1, TILE - 2, TILE - 2, 7);
    ctx.fill();
    ctx.fillStyle = '#f6faff';
    roundRect(px + 3, py + 2, TILE - 6, TILE - 8, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fillRect(px + 6, py + 5, TILE - 14, 3);
  }

  function drawSunstoneTile(x, y, time) {
    const px = x * TILE;
    const py = y * TILE;
    ctx.fillStyle = '#463c26';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#2f2919';
    ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    const pulse = 0.62 + Math.sin(time * 2.6 + x * 0.7) * 0.16;
    const cx = px + TILE / 2;
    const cy = py + TILE / 2;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, TILE * 1.15);
    glow.addColorStop(0, `rgba(255,214,102,${0.55 * pulse})`);
    glow.addColorStop(0.5, `rgba(255,176,60,${0.22 * pulse})`);
    glow.addColorStop(1, 'rgba(255,150,40,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(px - TILE, py - TILE, TILE * 3, TILE * 3);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#f7b733';
    ctx.fillRect(-8, -8, 16, 16);
    ctx.fillStyle = '#ffe58a';
    ctx.fillRect(-5, -5, 11, 11);
    ctx.fillStyle = '#fffbe6';
    ctx.fillRect(-2, -3, 5, 5);
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function drawSky(game, time) {
    const dusk = Math.min(1, Math.max(0, game.flipAnim));
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, mix(DAY_TOP, DUSK_TOP, dusk));
    g.addColorStop(0.55, mix(DAY_MID, DUSK_MID, dusk));
    g.addColorStop(1, mix(DAY_LOW, DUSK_LOW, dusk));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    if (dusk > 0.02) {
      for (const s of stars) {
        const twinkle = 0.55 + Math.sin(time * 1.7 + s.phase) * 0.45;
        ctx.fillStyle = `rgba(255,246,222,${(dusk * 0.9 * twinkle).toFixed(3)})`;
        ctx.fillRect(s.x, s.y, s.r, s.r);
      }
    }

    // The sun by day, a moon by dusk.
    const sunX = 1020;
    const sunY = 132;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
    sunGlow.addColorStop(0, `rgba(255,241,190,${(0.85 * (1 - dusk)).toFixed(3)})`);
    sunGlow.addColorStop(0.35, `rgba(255,226,150,${(0.3 * (1 - dusk)).toFixed(3)})`);
    sunGlow.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = sunGlow;
    ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
    if (dusk < 0.98) {
      ctx.fillStyle = `rgba(255,250,222,${(0.95 * (1 - dusk)).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
      ctx.fill();
    }
    if (dusk > 0.02) {
      ctx.fillStyle = `rgba(226,232,255,${(0.9 * dusk).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(186,196,228,${(0.9 * dusk).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sunX - 10, sunY - 8, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sunX + 12, sunY + 9, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawDecorativeClouds(game, time) {
    const dusk = Math.min(1, Math.max(0, game.flipAnim));
    for (const p of puffs) {
      const x = ((p.x + time * p.drift) % (WORLD.width + 12)) * TILE - 6 * TILE;
      const y = p.y * TILE;
      ctx.fillStyle = dusk > 0.5 ? `rgba(196,186,232,${(p.alpha * 0.5).toFixed(3)})` : `rgba(255,255,255,${p.alpha.toFixed(3)})`;
      for (let i = 0; i < 4; i += 1) {
        const wob = hash2(Math.round(p.x), i, 9);
        ctx.beginPath();
        ctx.ellipse(x + i * TILE * 1.2 + wob * 16, y + Math.sin(time * 0.6 + i) * 5, TILE * (1.1 + wob * 0.6), TILE * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawStorm(game) {
    const top = 36 * TILE;
    const g = ctx.createLinearGradient(0, top - 40, 0, WORLD.height * TILE);
    g.addColorStop(0, 'rgba(30,26,54,0)');
    g.addColorStop(0.35, 'rgba(26,22,48,0.7)');
    g.addColorStop(1, 'rgba(14,11,26,0.97)');
    ctx.fillStyle = g;
    ctx.fillRect(0, top - 40, WORLD.width * TILE, WORLD.height * TILE - top + 40);
    // Ragged cloud tops.
    for (let x = 0; x < WORLD.width; x += 2) {
      const h = 14 + hash2(x, 3, 21) * 30;
      ctx.fillStyle = `rgba(38,32,62,${0.55 + hash2(x, 4, 22) * 0.3})`;
      ctx.beginPath();
      ctx.ellipse((x + 0.5) * TILE, top + 6, TILE * 1.5, h, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPortal(game, time) {
    const { portal } = game.world;
    const open = game.run.portalOpen;
    const px = portal.x * TILE;
    const py = portal.y * TILE;
    const cx = px + TILE / 2;
    const cy = py + TILE;
    const t = time;
    const top = py - 8;
    const height = TILE * 2 + 10;
    // The frame: two posts and a rounded head, standing on the isle.
    ctx.fillStyle = open ? 'rgba(198,244,255,0.9)' : 'rgba(96,104,132,0.95)';
    roundRect(px - 7, top, TILE + 14, height, 16);
    ctx.fill();
    ctx.fillStyle = 'rgba(20,18,36,0.9)';
    roundRect(px - 3, top + 4, TILE + 6, height - 6, 12);
    ctx.fill();
    if (open) {
      const beam = ctx.createLinearGradient(0, py - 200, 0, py + 120);
      beam.addColorStop(0, 'rgba(140,240,255,0)');
      beam.addColorStop(0.55, 'rgba(150,240,255,0.16)');
      beam.addColorStop(1, 'rgba(150,240,255,0.04)');
      ctx.fillStyle = beam;
      ctx.fillRect(px - 22, py - 200, TILE + 44, 340);
      const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 110);
      glow.addColorStop(0, 'rgba(174,246,255,0.5)');
      glow.addColorStop(0.5, 'rgba(110,214,255,0.18)');
      glow.addColorStop(1, 'rgba(110,214,255,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - 120, cy - 120, 240, 240);
    }
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 7; i += 1) {
      const k = i / 7;
      const wob = Math.sin(t * (open ? 2 : 0.8) + i) * 3;
      ctx.fillStyle = open
        ? `rgba(${90 + k * 110},${210 + k * 40},255,${0.24 + k * 0.5})`
        : `rgba(${96 + k * 60},${104 + k * 50},${150 + k * 60},${0.1 + k * 0.2})`;
      ctx.beginPath();
      ctx.ellipse(wob, -TILE + k * 4, 11 - k * 9, TILE - k * 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (open) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      for (let i = 0; i < 5; i += 1) {
        const a = t * 1.6 + i * 1.25;
        ctx.fillRect(Math.cos(a) * 9 - 1.5, -TILE + Math.sin(a) * 20 - 1.5, 3, 3);
      }
    }
    ctx.restore();
  }

  /** Sunstones shine through the stone around them, so you can see one from a shaft away. */
  function drawGemGlows(game, time) {
    for (const gem of game.world.sunstones) {
      if (gem.found) continue;
      const cx = (gem.x + 0.5) * TILE;
      const cy = (gem.y + 0.5) * TILE;
      const pulse = 0.6 + Math.sin(time * 2.1 + gem.x * 0.6) * 0.22;
      const r = TILE * 2.3;
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
      g.addColorStop(0, `rgba(255,214,104,${(0.34 * pulse).toFixed(3)})`);
      g.addColorStop(0.45, `rgba(255,176,62,${(0.14 * pulse).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255,150,40,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
  }

  function drawParticles(game) {
    for (const p of game.particles) {
      const k = p.life / p.maxLife;
      ctx.globalAlpha = Math.min(1, k * 1.6);
      ctx.fillStyle = p.color;
      const s = p.size * (0.5 + k * 0.5);
      ctx.fillRect(p.x * TILE - s / 2, p.y * TILE - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  }

  function drawPlayer(game, time) {
    const p = game.player;
    const cx = (p.x + p.w / 2) * TILE;
    const gravity = p.gravity;

    // Shadow on whichever surface the miner is standing over.
    if (p.onGround || true) {
      ctx.fillStyle = 'rgba(16,12,28,0.22)';
      ctx.beginPath();
      ctx.ellipse(cx, (gravity > 0 ? p.y + p.h : p.y) * TILE + gravity * 2, 15, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(cx, (gravity > 0 ? p.y + p.h : p.y) * TILE);
    ctx.scale(1, gravity > 0 ? 1 : -1); // so the miner stands upright after the view mirror

    const walk = Math.sin(p.walk * Math.PI * 2);
    const moving = Math.abs(p.vx) > 0.35 && p.onGround;
    const bob = moving ? Math.abs(walk) * 1.4 : 0;
    const legA = moving ? walk * 5 : 0;
    const legB = moving ? -walk * 5 : 0;
    const tunic = '#e0a24a';
    const tunicDark = '#b47b2f';
    const trouser = '#2e5b66';
    const skin = '#f0c79b';

    ctx.save();
    ctx.translate(0, -bob);
    // Backpack
    ctx.fillStyle = '#6b4a2b';
    roundRect(-13, -34, 9, 16, 3);
    ctx.fill();
    // Legs
    ctx.fillStyle = trouser;
    ctx.fillRect(-8 + legA * 0.3, -17 + legA * 0.2, 7, 14);
    ctx.fillRect(1 + legB * 0.3, -17 + legB * 0.2, 7, 14);
    ctx.fillStyle = '#1d3d46';
    ctx.fillRect(-9 + legA * 0.3, -5 + legA * 0.2, 9, 5);
    ctx.fillRect(0 + legB * 0.3, -5 + legB * 0.2, 9, 5);
    // Tunic
    ctx.fillStyle = tunic;
    roundRect(-9, -34, 18, 19, 4);
    ctx.fill();
    ctx.fillStyle = tunicDark;
    ctx.fillRect(-9, -22, 18, 4);
    ctx.fillStyle = '#f7d58f';
    ctx.fillRect(-2, -31, 4, 12);
    // Head + helmet
    ctx.fillStyle = skin;
    roundRect(-7, -46, 14, 13, 4);
    ctx.fill();
    ctx.fillStyle = '#9fb2c2';
    roundRect(-9, -50, 18, 9, 4);
    ctx.fill();
    ctx.fillStyle = '#c8d6e2';
    ctx.fillRect(-9, -46, 18, 2);
    ctx.fillStyle = '#ffe27a';
    ctx.fillRect(4, -47, 4, 4);
    // Eyes
    ctx.fillStyle = '#2b2434';
    ctx.fillRect(4, -41, 2, 2);
    ctx.fillRect(-2, -41, 2, 2);
    // Arm + pickaxe
    const swing = p.pick > 0 ? Math.sin(p.pick * Math.PI) : 0;
    ctx.save();
    ctx.translate(6, -30);
    ctx.rotate(-0.5 + swing * 1.5 * p.face);
    ctx.fillStyle = skin;
    ctx.fillRect(0, -2, 10, 5);
    ctx.fillStyle = '#8a6a44';
    ctx.fillRect(8, -3, 16, 4);
    ctx.fillStyle = '#b9c4d2';
    ctx.fillRect(20, -8, 5, 12);
    ctx.fillRect(24, -6, 4, 4);
    ctx.restore();
    ctx.restore();
    ctx.restore();
  }

  function drawMining(game) {
    const m = game.mining;
    if (!m || m.progress <= 0 || m.tx < 0) return;
    const px = m.tx * TILE;
    const py = m.ty * TILE;
    ctx.globalAlpha = 0.16 + m.progress * 0.4;
    ctx.fillStyle = '#151022';
    ctx.fillRect(px, py, TILE, TILE);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,248,225,0.8)';
    ctx.lineWidth = 2;
    const cracks = 1 + Math.floor(m.progress * 4);
    ctx.beginPath();
    for (let i = 0; i < cracks; i += 1) {
      const a = hash2(m.tx, m.ty, 200 + i) * 6.283;
      const l = 6 + hash2(m.tx, m.ty, 210 + i) * 16;
      ctx.moveTo(px + TILE / 2, py + TILE / 2);
      ctx.lineTo(px + TILE / 2 + Math.cos(a) * l, py + TILE / 2 + Math.sin(a) * l);
    }
    ctx.stroke();
  }

  function drawCursor(game, time) {
    const target = game.target;
    if (!target) return;
    const px = target.x * TILE;
    const py = target.y * TILE;
    const ok = target.inReach && target.breakable;
    const pulse = 0.6 + Math.sin(time * 6) * 0.2;
    ctx.strokeStyle = ok ? `rgba(255,250,226,${pulse})` : 'rgba(255,140,120,0.6)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
    if (game.run.selectedBlock) {
      ctx.fillStyle = 'rgba(255,250,226,0.06)';
      ctx.fillRect(px + 1.5, py + 1.5, TILE - 3, TILE - 3);
    }
  }

  function drawWorld(game, time) {
    const { world } = game;
    worldRef = world;
    const s = flipScale(game);
    const cam = game.camera;
    ctx.save();
    ctx.translate(VIEW.width / 2 + game.shakeX, VIEW.height / 2 + game.shakeY);
    ctx.scale(1, s);
    ctx.translate(-cam.x * TILE, -cam.y * TILE);

    drawDecorativeClouds(game, time);

    if (Math.abs(s) > 0.06) {
      const halfH = VIEW.height / 2 / Math.abs(s) / TILE;
      const x0 = Math.max(0, Math.floor(cam.x - VIEW.width / 2 / TILE) - 1);
      const x1 = Math.min(world.width - 1, Math.ceil(cam.x + VIEW.width / 2 / TILE) + 1);
      const y0 = Math.max(0, Math.floor(cam.y - halfH) - 1);
      const y1 = Math.min(world.height - 1, Math.ceil(cam.y + halfH) + 1);
      for (let y = y0; y <= y1; y += 1) {
        for (let x = x0; x <= x1; x += 1) {
          const kind = world.get(x, y);
          if (kind === AIR || kind === PORTAL) continue;
          if (kind === SUNSTONE) drawSunstoneTile(x, y, time);
          else if (kind === CLOUD) drawCloudBlock(x, y);
          else tileShade(kind, x, y);
        }
      }
      drawGemGlows(game, time);
      drawPortal(game, time);
      drawParticles(game);
      drawPlayer(game, time);
      drawMining(game);
      drawCursor(game, time);
    }
    drawStorm(game);
    ctx.restore();
  }

  // ---- HUD ------------------------------------------------------------------------------

  function label(str, x, y, size, color, align = 'left', font = FONT_HUD, weight = 700) {
    ctx.font = `${weight} ${size}px ${font}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(12,10,24,0.45)';
    ctx.fillText(str, x + 1.5, y + 2);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function drawHeart(x, y, size, filled) {
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, size * 0.28);
    ctx.bezierCurveTo(0, 0, -size / 2, 0, -size / 2, size * 0.3);
    ctx.bezierCurveTo(-size / 2, size * 0.62, 0, size * 0.82, 0, size);
    ctx.bezierCurveTo(0, size * 0.82, size / 2, size * 0.62, size / 2, size * 0.3);
    ctx.bezierCurveTo(size / 2, 0, 0, 0, 0, size * 0.28);
    ctx.closePath();
    ctx.fillStyle = filled ? '#f4576a' : 'rgba(20,16,32,0.35)';
    ctx.fill();
    ctx.strokeStyle = filled ? '#ffd0d6' : 'rgba(240,230,210,0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (filled) {
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.beginPath();
      ctx.ellipse(-size * 0.16, size * 0.32, size * 0.09, size * 0.13, -0.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawGemIcon(x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#f7b733';
    ctx.fillRect(-s / 2, -s / 2, s, s);
    ctx.fillStyle = '#ffe89a';
    ctx.fillRect(-s / 2 + 2, -s / 2 + 2, s - 4, s - 4);
    ctx.restore();
  }

  function drawHud(game, time) {
    const run = game.run;
    // Hearts
    for (let i = 0; i < 3; i += 1) drawHeart(36 + i * 34, 26, 26, i < run.lives);
    // Sunstones
    drawGemIcon(32, 78, 16);
    label(`${run.gems}/${game.world.sunstones.length}`, 52, 85, 22, '#ffe9a8');
    label('SUNSTONES', 52, 105, 11, 'rgba(255,244,220,0.55)');

    // Timer + mined count
    const mm = Math.floor(run.time / 60).toString().padStart(2, '0');
    const ss = Math.floor(run.time % 60).toString().padStart(2, '0');
    label(`${mm}:${ss}`, VIEW.width - 30, 46, 30, '#fdf6e4', 'right');
    label(`BLOCKS MINED ${run.mined}`, VIEW.width - 30, 68, 11, 'rgba(255,244,220,0.55)', 'right');
    if (game.audio && game.audio.muted) label('MUTED', VIEW.width - 30, 90, 11, 'rgba(255,180,160,0.8)', 'right');

    // Gravity chip
    const gx = 24;
    const gy = 620;
    const up = game.gravity < 0;
    ctx.fillStyle = 'rgba(16,13,30,0.42)';
    roundRect(gx, gy, 176, 44, 10);
    ctx.fill();
    ctx.strokeStyle = up ? 'rgba(160,230,255,0.75)' : 'rgba(255,226,160,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.save();
    ctx.translate(gx + 26, gy + 22);
    ctx.fillStyle = up ? '#9fe8ff' : '#ffd98a';
    const wob = Math.sin(time * 5) * 2;
    ctx.beginPath();
    if (up) {
      ctx.moveTo(0, -13 + wob);
      ctx.lineTo(9, 2 + wob);
      ctx.lineTo(3, 2 + wob);
      ctx.lineTo(3, 13 + wob);
      ctx.lineTo(-3, 13 + wob);
      ctx.lineTo(-3, 2 + wob);
      ctx.lineTo(-9, 2 + wob);
    } else {
      ctx.moveTo(0, 13 - wob);
      ctx.lineTo(9, -2 - wob);
      ctx.lineTo(3, -2 - wob);
      ctx.lineTo(3, -13 - wob);
      ctx.lineTo(-3, -13 - wob);
      ctx.lineTo(-3, -2 - wob);
      ctx.lineTo(-9, -2 - wob);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    label('GRAVITY', gx + 48, gy + 20, 10, 'rgba(255,244,220,0.55)');
    label(up ? 'UP' : 'DOWN', gx + 48, gy + 38, 18, up ? '#bff0ff' : '#ffe6b0');

    // Hotbar
    const slotSize = 52;
    const gap = 8;
    const count = 6;
    const totalW = count * slotSize + (count - 1) * gap;
    const hx = (VIEW.width - totalW) / 2;
    const hy = 632;
    for (let i = 0; i < count; i += 1) {
      const x = hx + i * (slotSize + gap);
      const kind = game.hotbar[i];
      const selected = i === run.slot;
      ctx.fillStyle = selected ? 'rgba(255,238,190,0.22)' : 'rgba(16,13,30,0.38)';
      roundRect(x, hy, slotSize, slotSize, 9);
      ctx.fill();
      ctx.strokeStyle = selected ? 'rgba(255,240,196,0.9)' : 'rgba(240,226,196,0.22)';
      ctx.lineWidth = selected ? 2.5 : 1.5;
      ctx.stroke();
      const b = BLOCKS[kind];
      ctx.fillStyle = b.base;
      roundRect(x + 11, hy + 9, slotSize - 22, slotSize - 22, 5);
      ctx.fill();
      if (kind === GRASS) {
        ctx.fillStyle = b.top;
        ctx.fillRect(x + 11, hy + 9, slotSize - 22, 6);
      } else {
        ctx.fillStyle = b.light;
        ctx.fillRect(x + 14, hy + 12, 10, 8);
        ctx.fillStyle = b.dark;
        ctx.fillRect(x + 24, hy + 20, 8, 7);
      }
      const owned = run.inventory[kind] ?? 0;
      label(String(owned), x + slotSize - 6, hy + slotSize - 6, 13, owned > 0 ? '#fdf6e4' : 'rgba(255,240,210,0.35)', 'right');
      label(String(i + 1), x + 6, hy + 15, 11, selected ? '#fff3c4' : 'rgba(255,244,220,0.45)');
    }

    // Help line
    label('A/D move · W jump · G flip gravity · hold LMB mine · RMB place · R restart · P pause · M mute', VIEW.width / 2, 712, 12, 'rgba(255,246,226,0.62)', 'center');

    if (run.message && run.messageTime > 0) {
      ctx.globalAlpha = Math.min(1, run.messageTime);
      ctx.fillStyle = 'rgba(16,13,30,0.5)';
      roundRect(VIEW.width / 2 - 190, 116, 380, 40, 10);
      ctx.fill();
      label(run.message, VIEW.width / 2, 143, 18, '#fff3cf', 'center');
      ctx.globalAlpha = 1;
    }
  }

  function panel(x, y, w, h, alpha = 0.78) {
    ctx.fillStyle = `rgba(14,11,28,${alpha})`;
    roundRect(x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,240,200,0.18)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawTitle(game, time) {
    // Darken the sky a touch so the words sit cleanly.
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
    g.addColorStop(0, 'rgba(10,9,26,0.55)');
    g.addColorStop(0.55, 'rgba(10,9,26,0.18)');
    g.addColorStop(1, 'rgba(10,9,26,0.6)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    const cx = VIEW.width / 2;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `800 86px ${FONT_TITLE}`;
    ctx.fillStyle = 'rgba(8,6,18,0.5)';
    ctx.fillText('FLIPFALL', cx + 3, 156);
    const grad = ctx.createLinearGradient(0, 84, 0, 160);
    grad.addColorStop(0, '#fff6cf');
    grad.addColorStop(0.55, '#ffd98a');
    grad.addColorStop(1, '#f0a94c');
    ctx.fillStyle = grad;
    ctx.fillText('FLIPFALL', cx, 153);
    ctx.font = `800 46px ${FONT_TITLE}`;
    ctx.fillStyle = 'rgba(8,6,18,0.45)';
    ctx.fillText('ISLES', cx + 2, 203);
    ctx.fillStyle = '#cdefff';
    ctx.fillText('ISLES', cx, 201);
    ctx.restore();

    label('a gravity-flipping voxel sky sandbox', cx, 240, 17, 'rgba(255,247,228,0.85)', 'center', FONT_TITLE, 600);

    const pulse = 0.65 + Math.sin(time * 3) * 0.35;
    ctx.globalAlpha = pulse;
    label('CLICK TO START', cx, 290, 26, '#ffe9a8', 'center');
    ctx.globalAlpha = 1;

    panel(cx - 340, 326, 680, 214, 0.68);
    const rows = [
      ['A / D  or  ← →', 'walk the isles'],
      ['W  or  Space', 'jump'],
      ['G', 'flip gravity - fall up onto the mirrored isle'],
      ['Hold left mouse', 'mine the block under the cursor'],
      ['Right mouse', 'place the selected block'],
      ['1 - 6', 'pick a block from your pack'],
      ['R / P / M', 'restart / pause / mute'],
    ];
    rows.forEach(([k, v], i) => {
      const y = 366 + i * 25;
      label(k, cx - 300, y, 15.5, '#ffe6a8', 'left', FONT_HUD, 700);
      label(v, cx - 60, y, 15.5, 'rgba(255,247,228,0.85)', 'left', FONT_HUD, 600);
    });
    label('Find all 6 sunstones to open the sky portal.', cx, 574, 17, '#cdefff', 'center', FONT_TITLE, 600);
    label('then step through it to reach the sky beyond', cx, 600, 14, 'rgba(255,247,228,0.6)', 'center', FONT_TITLE, 600);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10,9,24,0.55)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(VIEW.width / 2 - 190, 280, 380, 150, 0.82);
    label('PAUSED', VIEW.width / 2, 350, 40, '#ffe9a8', 'center', FONT_TITLE, 800);
    label('P or click to carry on', VIEW.width / 2, 392, 15, 'rgba(255,247,228,0.75)', 'center');
  }

  function drawWon(game, time) {
    ctx.fillStyle = 'rgba(8,8,26,0.52)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(VIEW.width / 2 - 300, 168, 600, 356, 0.84);
    const cx = VIEW.width / 2;
    label('PORTAL CROSSED', cx, 244, 46, '#ffe9a8', 'center', FONT_TITLE, 800);
    label('every sunstone found, and the sky let you through', cx, 282, 15, 'rgba(255,247,228,0.72)', 'center', FONT_TITLE, 600);
    const mm = Math.floor(game.run.time / 60).toString().padStart(2, '0');
    const ss = Math.floor(game.run.time % 60).toString().padStart(2, '0');
    const rows = [
      ['TIME', `${mm}:${ss}`],
      ['BLOCKS MINED', String(game.run.mined)],
      ['LIVES LEFT', String(game.run.lives)],
    ];
    rows.forEach(([k, v], i) => {
      const y = 356 + i * 40;
      label(k, cx - 170, y, 18, 'rgba(255,247,228,0.6)');
      label(v, cx + 170, y, 24, '#cdefff', 'right');
    });
    ctx.globalAlpha = 0.7 + Math.sin(time * 3) * 0.3;
    label('Press R to run the isles again', cx, 496, 16, '#ffe9a8', 'center');
    ctx.globalAlpha = 1;
  }

  function drawLost(game, time) {
    ctx.fillStyle = 'rgba(10,7,20,0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    panel(VIEW.width / 2 - 280, 196, 560, 300, 0.86);
    const cx = VIEW.width / 2;
    label('LOST TO THE STORM', cx, 276, 40, '#ffb4a8', 'center', FONT_TITLE, 800);
    label('the dark clouds kept you', cx, 312, 15, 'rgba(255,240,230,0.7)', 'center', FONT_TITLE, 600);
    label(`BLOCKS MINED ${game.run.mined}`, cx, 376, 20, '#cdefff', 'center');
    label(`SUNSTONES ${game.run.gems}/${game.world.sunstones.length}`, cx, 410, 20, '#ffe9a8', 'center');
    ctx.globalAlpha = 0.7 + Math.sin(time * 3) * 0.3;
    label('Press R to try again', cx, 464, 16, 'rgba(255,247,228,0.9)', 'center');
    ctx.globalAlpha = 1;
  }

  function draw(game, time) {
    const t = time ?? 0;
    drawSky(game, t);
    drawWorld(game, t);

    // Flip flash and speed lines in screen space.
    if (game.flipFlash > 0) {
      ctx.fillStyle = `rgba(232,244,255,${Math.min(0.22, game.flipFlash * 0.22).toFixed(3)})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }

    if (game.mode === 'title') {
      drawTitle(game, t);
      drawHud(game, t);
      return;
    }
    drawHud(game, t);
    if (game.mode === 'paused') drawPaused();
    else if (game.mode === 'won') drawWon(game, t);
    else if (game.mode === 'lost') drawLost(game, t);
  }

  return { draw };
}
