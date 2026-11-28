// The island world: a seeded grid of blocks, 120 by 48 tiles, made of a main sky-isle, its
// upside-down mirror overhead, a small drift isle to the east and a few cloud ledges. Also owns
// what changes: mining, placing, sand settling in whichever way gravity points, and the sunstones.

import {
  AIR, BLOCKS, CLOUD, DEEPSTONE, DIRT, GRASS, LEAVES, PORTAL, SAND, STONE, SUNSTONE, WOOD, WORLD,
} from './config.js';
import { createRandom, hash2 } from './random.js';

/** The main isle's shape, in tiles: a lens, about 80 wide and 7 deep at its middle. */
const MAIN = { cx: 54, halfW: 40, cy: 23.2, halfH: 3.4 };
/** The height the upper isle is mirrored about: main top ~19.8 -> its underside ~9.8. */
const MIRROR = 14.8;
/** The drift isle, east of the main isle, a short hop across a cloud. */
const DRIFT = { cx: 107, halfW: 8.5, cy: 25.4, halfH: 2.2 };

export function createWorld(seed) {
  const width = WORLD.width;
  const height = WORLD.height;
  const tiles = new Uint8Array(width * height);
  const random = createRandom(seed);

  const set = (x, y, b) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    tiles[y * width + x] = b;
  };
  const getRaw = (x, y) => (x < 0 || x >= width || y < 0 || y >= height ? AIR : tiles[y * width + x]);

  // --- the surface line: three slow waves plus a little jitter -----------------------------
  const wave = (() => {
    const p = [random() * 6.283, random() * 6.283, random() * 6.283];
    const amp = 1.5 + random() * 0.6;
    return (x) => Math.sin(x * 0.23 + p[0]) * amp + Math.sin(x * 0.1 + p[1]) * 1.05 + Math.sin(x * 0.61 + p[2]) * 0.3;
  })();

  const profile = (x, shape) => {
    const t = (x - shape.cx) / shape.halfW;
    if (Math.abs(t) >= 1) return null;
    const e = Math.sqrt(1 - t * t);
    const hump = shape.hills ? wave(x) * e : 0;
    const top = Math.round(shape.cy - shape.halfH * e - hump);
    const bottom = Math.round(shape.cy + shape.halfH * e * 1.05);
    return { top, bottom, edge: e };
  };

  const surface = new Map();

  function carve(shape) {
    const x0 = Math.max(0, Math.ceil(shape.cx - shape.halfW));
    const x1 = Math.min(width - 1, Math.floor(shape.cx + shape.halfW));
    for (let x = x0; x <= x1; x += 1) {
      const c = profile(x, shape);
      if (!c || c.bottom - c.top < 1) continue;
      const thick = c.bottom - c.top;
      for (let y = c.top; y <= c.bottom; y += 1) {
        const d = y - c.top;
        const fromBottom = c.bottom - y;
        let kind = STONE;
        if (d === 0) kind = GRASS;
        else if (d <= 2) kind = DIRT;
        else if (fromBottom === 0 && thick >= 4) kind = DEEPSTONE;
        if (thick <= 2) kind = d === 0 ? GRASS : DIRT;
        set(x, y, kind);
      }
      surface.set(x, c);
    }
  }

  carve({ ...MAIN, hills: true });
  carve(DRIFT);

  // --- a few deepstone veins, so the stone is not one flat colour ---------------------------
  for (let i = 0; i < 34; i += 1) {
    const x = Math.floor(MAIN.cx + (random() * 2 - 1) * 36);
    const y = Math.floor(MAIN.cy + random() * 2.6);
    if (getRaw(x, y) === STONE) set(x, y, DEEPSTONE);
  }

  // --- sand patches on the main isle's surface ---------------------------------------------
  const sandPatches = [[22, 5], [78, 5], [44, 3]];
  for (const [sx, len] of sandPatches) {
    for (let x = sx; x < sx + len; x += 1) {
      const c = surface.get(x);
      if (!c) continue;
      for (let d = 0; d < 3; d += 1) {
        if (getRaw(x, c.top + d) !== AIR) set(x, c.top + d, SAND);
      }
    }
  }

  // --- mirror the main isle upward: the upside-down isle -----------------------------------
  const mirrorY = (y) => Math.round(2 * MIRROR - y);
  const upperSurface = new Map();
  for (const [x, c] of surface) {
    if (x < MAIN.cx - MAIN.halfW || x > MAIN.cx + MAIN.halfW) continue;
    for (let y = c.top; y <= c.bottom; y += 1) {
      const kind = getRaw(x, y);
      if (kind !== AIR) set(x, mirrorY(y), kind);
    }
    upperSurface.set(x, { top: mirrorY(c.bottom), bottom: mirrorY(c.top) });
  }
  // The upper isle's own sand, laid on its underside: swap gravity and it starts to pour.
  for (const [sx, len] of [[62, 6], [30, 4]]) {
    for (let x = sx; x < sx + len; x += 1) {
      const c = upperSurface.get(x);
      if (!c) continue;
      for (let d = 0; d < 2; d += 1) {
        const y = c.bottom - d;
        if (getRaw(x, y) !== AIR) set(x, y, SAND);
      }
    }
  }

  // --- trees: rooted on the main isle, hanging from the upper isle's underside ---------------
  function treeUpright(x, top) {
    const h = 3 + Math.floor(random() * 2);
    for (let i = 1; i <= h; i += 1) set(x, top - i, WOOD);
    const cy = top - h;
    for (const dx of [-2, -1, 0, 1, 2]) set(x + dx, cy, LEAVES);
    for (const dx of [-1, 0, 1]) set(x + dx, cy - 1, LEAVES);
    set(x - 2, cy - 1, LEAVES);
    set(x + 2, cy - 1, LEAVES);
  }

  function treeHanging(x, bottom) {
    const h = 1 + Math.floor(random() * 2);
    for (let i = 1; i <= h; i += 1) set(x, bottom + i, WOOD);
    const cy = bottom + h;
    for (const dx of [-1, 0, 1]) set(x + dx, cy, LEAVES);
    for (const dx of [-2, -1, 0, 1, 2]) set(x + dx, cy + 1, LEAVES);
    set(x, cy + 2, LEAVES);
  }

  for (const x of [31, 42, 48, 56, 66, 74, 84]) {
    const c = surface.get(x);
    if (!c || getRaw(x, c.top) !== GRASS) continue;
    treeUpright(x, c.top);
  }
  for (const x of [36, 58, 76, 90]) {
    const c = upperSurface.get(x);
    if (!c || getRaw(x, c.bottom) !== GRASS) continue;
    treeHanging(x, c.bottom);
  }

  // --- cloud ledges: stepping stones, and places to mine cloud from ------------------------
  const cloudSpots = [
    { x: 95, y: 22, w: 3 },
    { x: 15, y: 15, w: 3 },
    { x: 86, y: 12, w: 4 },
    { x: 22, y: 28, w: 3 },
    { x: 6, y: 20, w: 3 },
    { x: 66, y: 4, w: 4 },
  ];
  for (const spot of cloudSpots) {
    for (let i = 0; i < spot.w; i += 1) {
      if (getRaw(spot.x + i, spot.y) === AIR) set(spot.x + i, spot.y, CLOUD);
      if (i > 0 && i < spot.w - 1 && random() > 0.45 && getRaw(spot.x + i, spot.y + 1) === AIR) {
        set(spot.x + i, spot.y + 1, CLOUD);
      }
    }
  }

  // --- the sky portal sits on the main isle, unlit until every sunstone is found -----------
  function clearArea(x, y, w, h) {
    for (let i = 0; i < w; i += 1) {
      for (let j = 0; j < h; j += 1) {
        const kind = getRaw(x + i, y + j);
        if (kind !== AIR && kind !== DIRT && kind !== GRASS && kind !== STONE) set(x + i, y + j, AIR);
      }
    }
  }

  const portalX = 60;
  const portalTop = surface.get(portalX) ?? { top: 20 };
  clearArea(portalX - 1, portalTop.top - 5, 3, 5);
  const portal = { x: portalX, y: portalTop.top - 2, h: 2 };
  set(portalX, portal.y, PORTAL);
  set(portalX, portal.y + 1, PORTAL);

  // --- sunstones: two on the main isle, one on the drift isle, three overhead ---------------
  const sunstones = [];
  function burySunstone(x, y) {
    let spot = null;
    for (let radius = 0; radius < 4 && !spot; radius += 1) {
      for (let dx = -radius; dx <= radius && !spot; dx += 1) {
        for (let dy = -radius; dy <= radius && !spot; dy += 1) {
          const kind = getRaw(x + dx, y + dy);
          if (kind === STONE || kind === DIRT || kind === DEEPSTONE) spot = { x: x + dx, y: y + dy };
        }
      }
    }
    if (!spot) return;
    set(spot.x, spot.y, SUNSTONE);
    sunstones.push({ x: spot.x, y: spot.y, found: false });
  }

  const mainTop = (x) => (surface.get(x) ? surface.get(x).top : 20);
  const upTop = (x) => (upperSurface.get(x) ? upperSurface.get(x).top : 4);
  burySunstone(26, mainTop(26) + 1);
  burySunstone(74, mainTop(74) + 3);
  burySunstone(DRIFT.cx + 1, DRIFT.cy + 1);
  burySunstone(32, upTop(32) + 1);
  burySunstone(68, upTop(68) + 2);
  burySunstone(88, upTop(88) + 1);

  // --- spawn: standing on the main isle, a little west of the portal ----------------------
  const spawnTop = mainTop(50);
  clearArea(49, spawnTop - 4, 3, 4);
  const spawn = { x: 50.1, y: spawnTop - 1.71 };

  const world = {
    seed,
    width,
    height,
    tiles,
    sunstones,
    portal,
    spawn,

    get(x, y) {
      return getRaw(x, y);
    },
    set(x, y, b) {
      set(x, y, b);
    },
    isSolid(x, y) {
      return BLOCKS[getRaw(x, y)].solid;
    },
    inside(x, y) {
      return x >= 0 && x < width && y >= 0 && y < height;
    },
    /** Break the block at a tile and return its kind (AIR when there was nothing to break). */
    mine(x, y) {
      const kind = getRaw(x, y);
      if (!BLOCKS[kind].solid || kind === PORTAL) return AIR;
      set(x, y, AIR);
      return kind;
    },
    /** Put a block down; returns true when it went in. */
    place(x, y, kind) {
      if (!world.inside(x, y)) return false;
      if (getRaw(x, y) !== AIR) return false;
      set(x, y, kind);
      return true;
    },
    /** Move loose sand one cell in the direction gravity points; call it on a slow tick. */
    settle(dir, blocked) {
      let moved = 0;
      if (dir > 0) {
        for (let y = height - 2; y >= 0; y -= 1) {
          for (let x = 0; x < width; x += 1) {
            if (getRaw(x, y) !== SAND) continue;
            if (BLOCKS[getRaw(x, y + 1)].solid) continue;
            if (blocked && blocked(x, y + 1)) continue;
            set(x, y, AIR);
            set(x, y + 1, SAND);
            moved += 1;
          }
        }
      } else {
        for (let y = 1; y < height; y += 1) {
          for (let x = 0; x < width; x += 1) {
            if (getRaw(x, y) !== SAND) continue;
            if (BLOCKS[getRaw(x, y - 1)].solid) continue;
            if (blocked && blocked(x, y - 1)) continue;
            set(x, y, AIR);
            set(x, y - 1, SAND);
            moved += 1;
          }
        }
      }
      return moved;
    },
    /** Is a sunstone tile still unclaimed? */
    sunstoneAt(x, y) {
      return sunstones.find((s) => !s.found && s.x === x && s.y === y) ?? null;
    },
    /** A stable fleck value for a tile, for the renderer. */
    fleck(x, y, salt) {
      return hash2(x, y, salt);
    },
  };

  return world;
}
