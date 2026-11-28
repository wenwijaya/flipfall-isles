// Every tuning number of Flipfall Isles in one place: the canvas, the tile grid, the block kinds,
// the sky-miner's body, how long each block takes to mine and which blocks the hotbar offers.
// Lengths are in tiles (1 tile = TILE pixels), times in seconds.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;
/** The drawing surface, in pixels; the canvas is letterboxed to the window. */
export const VIEW = { width: 1280, height: 720 };
/** One tile on screen, in pixels. */
export const TILE = 32;
/** The world, in tiles. */
export const WORLD = { width: 120, height: 48 };
/** Rows this low are the dark storm clouds: touching them costs a life. */
export const STORM_TOP = 36;
/** How many sunstones a world hides, and how many lives the miner gets. */
export const SUNSTONES = 6;
export const LIVES = 3;
/** Seconds the vertical view flip takes. */
export const FLIP_TIME = 0.55;
/** How far, in tiles, the miner can mine or reach to place. */
export const REACH = 4.6;

// ---- block kinds ---------------------------------------------------------------------------

export const AIR = 0;
export const GRASS = 1;
export const DIRT = 2;
export const STONE = 3;
export const WOOD = 4;
export const LEAVES = 5;
export const SAND = 6;
export const SUNSTONE = 7;
export const CLOUD = 8;
export const DEEPSTONE = 9;
export const PORTAL = 10;

/**
 * Each block kind: its name, whether it is solid, how long it takes to mine (0 = not mineable),
 * the block it leaves in the inventory when mined (0 = none, the sunstone) and its palette.
 */
export const BLOCKS = [
  { name: 'Air', solid: false, mine: 0, drop: AIR, base: null, light: null, dark: null },
  { name: 'Turf', solid: true, mine: 0.34, drop: DIRT, base: '#6f4a2c', light: '#8a5f3a', dark: '#54351f', top: '#5aa845', topLight: '#86cc60', topDark: '#3f7d34' },
  { name: 'Soil', solid: true, mine: 0.34, drop: DIRT, base: '#7a5233', light: '#90643f', dark: '#5c3a22' },
  { name: 'Stone', solid: true, mine: 0.66, drop: STONE, base: '#7b808c', light: '#8e939e', dark: '#626771' },
  { name: 'Timber', solid: true, mine: 0.48, drop: WOOD, base: '#6b4a2b', light: '#825a35', dark: '#513521' },
  { name: 'Fronds', solid: true, mine: 0.22, drop: LEAVES, base: '#3f8047', light: '#54a05a', dark: '#2c5f36' },
  { name: 'Sand', solid: true, mine: 0.28, drop: SAND, base: '#d6bd7a', light: '#e8d49a', dark: '#b89e62' },
  { name: 'Sunstone', solid: true, mine: 0.5, drop: AIR, base: '#4a4028', light: '#6b5a35', dark: '#2f2919' },
  { name: 'Cloud', solid: true, mine: 0.26, drop: CLOUD, base: '#eef4ff', light: '#ffffff', dark: '#cfdcf2' },
  { name: 'Deepstone', solid: true, mine: 0.9, drop: STONE, base: '#3d4352', light: '#4c5466', dark: '#2c3140' },
  { name: 'Portal', solid: false, mine: 0, drop: AIR, base: '#8be8ff', light: '#d8fbff', dark: '#3f7fa8' },
];

/** The blocks the hotbar offers, in key order (keys 1 to 6). Grass mines out as soil. */
export const HOTBAR = [DIRT, STONE, WOOD, LEAVES, SAND, CLOUD];

/** The sky-miner. */
export const PLAYER = { width: 0.8, height: 1.7, speed: 5.6, jump: 10.6, gravity: 30, maxFall: 22 };
/** Seconds of coyote time (a jump still works just after walking off a ledge). */
export const COYOTE = 0.09;
