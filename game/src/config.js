// Flipfall Isles — shared constants: world size, physics, block kinds and the
// palette every drawing routine pulls from. Keeping the numbers here makes the
// generator, the physics and the renderer agree on one shape of world.

export const TILE = 16;

// The world camera: a little closer in play, further back for the title's
// diorama of both isles.
export const GAME_ZOOM = 1.18;
export const TITLE_ZOOM = 0.66;

// One screen of a 100 x 80 tile sky. The lower isle's turf sits near row 42,
// its mirror hangs from row 74, and the storm bands close the top and bottom.
export const WORLD_W = 100;
export const WORLD_H = 80;
export const SURFACE_Y = 42;
export const MIRROR_Y = 74;

// Rows below STORM_LOW (and above STORM_HIGH) are the hungry storm.
export const STORM_LOW = 59;
export const STORM_HIGH = 14;

export const GRAVITY = 1500;
export const MOVE_SPEED = 122;
export const JUMP_SPEED = 352;
export const MAX_FALL = 660;
export const COYOTE_TIME = 0.09;
export const JUMP_BUFFER = 0.12;
export const REACH = 7.5 * TILE;

export const LIVES = 3;
export const SUNSTONES_NEEDED = 6;

// Block ids. 0 is sky; 1..7 are the seven kinds of block the isles are made of.
// A mirrored block is the same kind with FLIP added, so the tile art can be
// rotated 180 degrees while the block still mines into its normal self.
export const BLOCK = Object.freeze({
  AIR: 0,
  TURF: 1,
  SOIL: 2,
  STONE: 3,
  WOOD: 4,
  LEAVES: 5,
  CLOUD: 6,
  SUNSTONE: 7,
});

export const FLIP = 16;
export const baseId = (id) => id & (FLIP - 1);
export const isMirrored = (id) => id >= FLIP;

export const BLOCKS = Object.freeze({
  [BLOCK.TURF]: { name: 'Turf', short: 'Turf', solid: true, mineSound: 'soil' },
  [BLOCK.SOIL]: { name: 'Loam', short: 'Loam', solid: true, mineSound: 'soil' },
  [BLOCK.STONE]: { name: 'Slate', short: 'Slate', solid: true, mineSound: 'stone' },
  [BLOCK.WOOD]: { name: 'Driftwood', short: 'Wood', solid: true, mineSound: 'wood' },
  [BLOCK.LEAVES]: { name: 'Fernleaf', short: 'Leaf', solid: true, mineSound: 'leaf' },
  [BLOCK.CLOUD]: { name: 'Cloudstone', short: 'Cloud', solid: true, mineSound: 'cloud' },
  [BLOCK.SUNSTONE]: { name: 'Sunstone', short: 'Sun', solid: true, mineSound: 'gem' },
});

// The six hotbar blocks, in slot order (keys 1-6).
export const HOTBAR = Object.freeze([
  BLOCK.TURF,
  BLOCK.SOIL,
  BLOCK.STONE,
  BLOCK.WOOD,
  BLOCK.LEAVES,
  BLOCK.CLOUD,
]);

export const PALETTE = Object.freeze({
  skyTop: '#080817',
  skyMid: '#191238',
  skyLow: '#3a2059',
  skyWarm: '#6d3463',
  skyHorizon: '#a8535f',
  star: '#f6e9ff',
  moon: '#f4e6d6',

  turf: '#4f9a5a',
  turfLight: '#82c96c',
  turfDark: '#386f44',
  soil: '#6b4a3b',
  soilDark: '#51372c',
  soilLight: '#86604a',
  stone: '#5a5878',
  stoneDark: '#454460',
  stoneLight: '#777695',
  wood: '#7c5b41',
  woodDark: '#59402f',
  woodLight: '#a17a54',
  leaves: '#3c7a55',
  leavesLight: '#6cae6d',
  leavesDark: '#295a41',
  cloud: '#c8d2e7',
  cloudLight: '#e9eefb',
  cloudDark: '#9eaaca',
  sun: '#ffcf6b',
  sunGlow: '#ff8f3d',
  sunCore: '#fff6c9',
  portal: '#8ef1ff',
  portalDeep: '#5e86ff',
  portalRune: '#d3a4ff',

  ink: '#120c22',
  panel: 'rgba(16, 12, 34, 0.88)',
  panelEdge: '#4b3d78',
  cream: '#f6e8cf',
  amber: '#ffc75e',
  rose: '#ff7a8a',
  mint: '#8ff0c7',
  storm: '#241b3d',
  stormDark: '#141026',
  stormLight: '#4a3b6b',
});

// Canvas text stacks: only system fonts, so nothing is fetched.
export const FONTS = Object.freeze({
  pixel: '"DejaVu Sans Mono", "Courier New", monospace',
  body: '"DejaVu Sans", "Trebuchet MS", sans-serif',
});
