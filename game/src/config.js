// Lumen Labyrinth tuning sheet.
//
// Everything the other modules need to agree on lives here: the logical
// canvas size, where the board and the side panel sit, how fast the wisp
// glides, how far its lantern reaches, the stage table and the colours.
// The renderer letterboxes the 1280x720 stage into whatever window it gets,
// so none of these numbers care about the real screen.

export const VIEW = { width: 1280, height: 720 };

// Height of the strip across the top that carries title, clock and counters.
export const TOP_BAR = 64;

// Board on the left two thirds, information panel on the right third;
// both start a little below the top strip.
export const BOARD = { x: 16, y: TOP_BAR + 12, width: 896, height: 628 };
export const PANEL_BOX = { x: 928, y: TOP_BAR + 12, width: 336, height: 628 };

// Fixed simulation tick: sixty updates per second of game time, however
// often the display actually repaints.
export const TICK = 1 / 60;

// Wisp glide speed, measured in maze cells per second.
export const GLIDE_SPEED = 5.2;

// Lantern reach in cells. Inside it the maze is bright; explored cells
// beyond it sink to FAR_DIM darkness instead of vanishing altogether.
export const LANTERN = 2.2;
export const FAR_DIM = 0.62;

// Gems that must be in hand before the exit gate will open.
export const NEED_CRYSTALS = 3;

// Stage table, cols x rows with a par time in seconds. Each win grows the
// maze a step; past the last row the size simply stays at the cap.
export const STAGES = [
  { cols: 13, rows: 9, par: 45 },
  { cols: 15, rows: 11, par: 60 },
  { cols: 17, rows: 11, par: 75 },
  { cols: 19, rows: 13, par: 95 },
  { cols: 21, rows: 13, par: 115 },
  { cols: 23, rows: 15, par: 140 },
];
export const TOP_STAGE = STAGES.length;

// Wall bars are drawn this fraction of a cell thick.
export const WALL_FRAC = 0.14;

// Night palette: deep blue stone, warm lantern gold, icy crystal cyan and
// the green the gate turns once it unlocks.
export const COLORS = {
  backdrop: '#0a0c14',
  floor: '#1d2333',
  floorAlt: '#1a1f2e',
  wall: '#4a5878',
  wallTop: '#6b7ba3',
  player: '#ffe9a3',
  playerGlow: '#ffb347',
  crystal: '#7fe7ff',
  crystalGlow: '#38b6ff',
  exitLocked: '#5a6274',
  exitOpen: '#8dff6e',
  exitGlow: '#c8ff9e',
  text: '#f2ead8',
  muted: '#9aa3b8',
  gold: '#f2c94c',
  panel: '#141827',
  panelEdge: '#2c3550',
  danger: '#ff7a6e',
};

export const TYPEFACE = 'system-ui, -apple-system, "Segoe UI", sans-serif';

// localStorage slot holding the best finishing time for each level.
export const SAVE_KEY = 'lumen-labyrinth.best';
