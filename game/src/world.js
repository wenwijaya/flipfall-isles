// The world of Flipfall Isles: a seeded pair of floating islands — one the right
// way up, one its mirror hanging overhead — plus the storm bands above and below
// and a buried scattering of sunstone. Blocks are a flat typed array, so mining
// and building are two writes.

import {
  BLOCK,
  FLIP,
  MIRROR_Y,
  STORM_HIGH,
  STORM_LOW,
  SURFACE_Y,
  TILE,
  WORLD_H,
  WORLD_W,
  baseId,
} from './config.js';
import { hash2, mulberry32, noise2 } from './random.js';

export class World {
  constructor(seed = 7) {
    this.seed = seed | 0;
    this.w = WORLD_W;
    this.h = WORLD_H;
    this.tiles = new Uint8Array(WORLD_W * WORLD_H);
    this.ore = [];
    this.portal = null;
    this.portalAt = null;
    this.island = { left: 0, right: 0, center: 0 };
    this.generate();
  }

  index(x, y) {
    return y * this.w + x;
  }

  inside(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h;
  }

  get(x, y) {
    if (!this.inside(x, y)) return BLOCK.AIR;
    return this.tiles[this.index(x, y)];
  }

  set(x, y, id) {
    if (!this.inside(x, y)) return;
    this.tiles[this.index(x, y)] = id;
  }

  /** A cell blocks movement when it holds any block at all. */
  isSolid(x, y) {
    return this.get(x, y) !== BLOCK.AIR;
  }

  /** Ids in the storm bands are still solid-looking clouds; they are not, however,
   *  part of the islands and cannot be mined, because the player never reaches
   *  them alive. */
  isStormRow(y) {
    return y >= STORM_LOW || y < STORM_HIGH;
  }

  generate() {
    this.tiles.fill(BLOCK.AIR);
    this.ore = [];
    this.portal = null;
    this.portalAt = null;

    const seed = this.seed;
    const rng = mulberry32((seed * 2654435761) ^ 0x9e3779b9);
    const half = 23 + Math.floor(rng() * 4);
    const center = 50 + Math.round((rng() - 0.5) * 3);
    this.island = { left: center - half, right: center + half, center, half };

    const tops = new Array(this.w).fill(0);
    const bottoms = new Array(this.w).fill(0);

    // --- the lower isle: a lens of slate wearing a cap of turf and loam -------
    for (let x = this.island.left; x <= this.island.right; x++) {
      const u = (x - center) / half;
      const edge = Math.sqrt(Math.max(0, 1 - u * u));
      const skyline = (noise2(x * 0.17, seed + 11) - 0.5) * 5.4;
      const top = Math.round(SURFACE_Y + skyline - (1 - edge) * 2.2);
      const thickness = Math.max(3, Math.round(2 + edge * 11.5 + noise2(x * 0.31, seed + 41) * 1.6));
      const bottom = Math.min(STORM_LOW - 3, top + thickness - 1);
      tops[x] = top;
      bottoms[x] = bottom;

      for (let y = top; y <= bottom; y++) {
        const depth = y - top;
        const id = depth === 0 ? BLOCK.TURF : depth <= 2 ? BLOCK.SOIL : BLOCK.STONE;
        this.set(x, y, id);
      }

      // Ragged stone beards under the hull, so the isle does not read as a bean.
      if (rng() < 0.34 && bottom + 2 < STORM_LOW) {
        const len = 1 + (rng() < 0.35 ? 1 : 0);
        for (let k = 1; k <= len; k++) this.set(x, bottom + k, BLOCK.STONE);
      }

      // Cloudstone tufts clinging to the underside near the edges.
      if (edge < 0.34 && rng() < 0.4) {
        this.set(x, bottom + 2, BLOCK.CLOUD);
        if (rng() < 0.5) this.set(x + 1, bottom + 2, BLOCK.CLOUD);
      }
    }

    // --- trees: a couple of wind-bent crowns on the lower isle ---------------
    const treeSpots = [center - 12 - Math.floor(rng() * 3), center + 11 + Math.floor(rng() * 3)];
    for (const tx of treeSpots) {
      if (tx <= this.island.left + 2 || tx >= this.island.right - 2) continue;
      const ground = tops[tx] - 1;
      const trunk = 3 + Math.floor(rng() * 2);
      for (let k = 1; k <= trunk; k++) this.set(tx, ground - k, BLOCK.WOOD);
      const crownY = ground - trunk;
      for (let dy = -2; dy <= 1; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const round = Math.abs(dx) + Math.abs(dy);
          if (round > 3) continue;
          if (round === 3 && hash2(tx + dx, crownY + dy, seed + 7) < 0.45) continue;
          if (dx === 0 && dy <= 0) continue;
          this.set(tx + dx, crownY + dy, BLOCK.LEAVES);
        }
      }
      this.set(tx, crownY - 1, BLOCK.LEAVES);
    }

    // --- sunstone: three seams in the lower hull, mirrored into the upper -----
    const third = Math.floor(half * 0.55);
    const seamColumns = [center - third, center, center + third];
    for (let i = 0; i < seamColumns.length; i++) {
      const col = seamColumns[i] + Math.floor((rng() - 0.5) * 4);
      const top = tops[col];
      const bottom = bottoms[col];
      const depth = Math.min(bottom - top - 1, 3 + Math.floor(rng() * 3));
      const x = col;
      const y = top + depth;
      this.set(x, y, BLOCK.SUNSTONE);
      this.ore.push({ x, y });
      // a little vein of amber speckling the slate around it
      if (depth + 1 <= bottom - top) this.set(x, y + 1, BLOCK.SUNSTONE);
    }

    // --- the mirrored isle: terrain reflected through MIRROR_Y ----------------
    for (let x = this.island.left; x <= this.island.right; x++) {
      const top = tops[x];
      const bottom = bottoms[x];
      for (let y = top; y <= bottom; y++) {
        const id = this.get(x, y);
        if (id === BLOCK.AIR) continue;
        const my = MIRROR_Y - y;
        if (my < STORM_HIGH + 2 || my >= STORM_LOW) continue;
        this.set(x, my, baseId(id) + FLIP);
      }
    }
    // Mirror of the cloud tufts is handled by the terrain copy above; add two
    // loose crowns of cloud at the top so the upper isle looks inhabited by sky.
    for (let i = 0; i < 4; i++) {
      const cx = this.island.left + 4 + Math.floor(rng() * (this.island.right - this.island.left - 8));
      const cy = STORM_HIGH + 2 + Math.floor(rng() * 3);
      this.set(cx, cy, BLOCK.CLOUD + FLIP);
      this.set(cx + 1, cy, BLOCK.CLOUD + FLIP);
    }

    // --- two far outcrops in the gap, for depth ------------------------------
    this.buildOutcrop(13, 33, seed + 3);
    this.buildOutcrop(87, 28, seed + 9);

    // The lantern-lit landing column. Trees are kept away from it, and the
    // portal opens above it later.
    this.portalAt = { x: center, ground: tops[center] };
  }

  buildOutcrop(cx, cy, seed) {
    const rng = mulberry32(seed);
    for (let dx = -2; dx <= 2; dx++) {
      const h = 1 + Math.floor(rng() * 2);
      for (let dy = 0; dy < h; dy++) {
        this.set(cx + dx, cy + dy, dy === 0 ? BLOCK.TURF : BLOCK.STONE);
      }
    }
    this.set(cx - 1, cy - 1, BLOCK.LEAVES);
  }

  /** The turf row of a column on the lower isle (scanning under the gap). */
  lowerSurface(x) {
    for (let y = 36; y < STORM_LOW; y++) {
      const id = this.get(x, y);
      if (id !== BLOCK.AIR && !this.isStormRow(y)) return y;
    }
    return SURFACE_Y;
  }

  /** The lowest solid row of the upper isle in a column, or -1. */
  upperUnderside(x) {
    for (let y = 34; y >= STORM_HIGH; y--) {
      const id = this.get(x, y);
      if (id !== BLOCK.AIR) return y;
    }
    return -1;
  }

  /** A safe standing spot for the player (width w, height h) at pixel x. */
  findSpawn(px, gravity, w, h) {
    const startCol = Math.max(this.island.left + 1, Math.min(this.island.right - 1, Math.floor(px / TILE)));
    for (let span = 0; span <= 8; span++) {
      for (const dir of span === 0 ? [0] : [-1, 1]) {
        const col = startCol + dir * span;
        if (col < this.island.left + 1 || col > this.island.right - 1) continue;
        if (gravity > 0) {
          const row = this.lowerSurface(col);
          if (row < STORM_LOW && this.get(col, row) !== BLOCK.AIR) {
            return { x: col * TILE + TILE / 2 - w / 2, y: row * TILE - h, col, row };
          }
        } else {
          const row = this.upperUnderside(col);
          if (row >= 0) {
            return { x: col * TILE + TILE / 2 - w / 2, y: (row + 1) * TILE, col, row };
          }
        }
      }
    }
    return { x: px, y: (gravity > 0 ? SURFACE_Y : 30) * TILE, col: startCol, row: SURFACE_Y };
  }

  /** Clears a doorway over the landing column and marks the sky portal. */
  openPortal() {
    if (this.portal) return this.portal;
    const cx = this.portalAt.x;
    const ground = this.lowerSurface(cx);
    const top = Math.max(STORM_HIGH + 6, ground - 5);
    for (let y = top; y < ground; y++) {
      for (let x = cx - 2; x <= cx + 2; x++) {
        if (this.get(x, y) !== BLOCK.AIR) this.set(x, y, BLOCK.AIR);
      }
    }
    this.portal = { x: cx - 1, y: top, w: 3, h: 4, cx, cy: top + 2 };
    return this.portal;
  }

  /** Removes one sunstone tile and returns whether one was there. */
  takeOre(x, y) {
    if (baseId(this.get(x, y)) !== BLOCK.SUNSTONE) return false;
    this.set(x, y, BLOCK.AIR);
    this.ore = this.ore.filter((o) => !(o.x === x && o.y === y));
    return true;
  }

  countOre() {
    let n = 0;
    for (let i = 0; i < this.tiles.length; i++) if (baseId(this.tiles[i]) === BLOCK.SUNSTONE) n++;
    return n;
  }

  /** True when a stone tile touches sunstone: the renderer draws faint amber
   *  flecks there so buried treasure can be read before it is dug out. */
  touchesOre(x, y) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (baseId(this.get(x + dx, y + dy)) === BLOCK.SUNSTONE) return true;
      }
    }
    return false;
  }
}
