// Rules and state, deliberately free of canvas and DOM.
//
// The wisp glides smoothly from cell to cell; advance() moves that glide by
// one fixed tick and reports what happened as a bitmask of EV_* flags, so
// the shell can answer with sound and announcements while this module stays
// ignorant of screens. Explored cells (anything the lantern has reached)
// are remembered for the minimap and the dim-but-known rendering.

import { GLIDE_SPEED, LANTERN, NEED_CRYSTALS, STAGES, TOP_STAGE } from './config.js';
import { buildMaze, idx, openBetween, openSides, routeBetween } from './maze.js';

export const EV_STEP = 1; // arrived in a new cell
export const EV_CRYSTAL = 2; // picked a crystal up
export const EV_UNLOCKED = 4; // third crystal: the gate opened
export const EV_WIN = 8; // reached the open gate
export const EV_BUMP = 16; // pushed into a wall
export const EV_DEAD_END = 32; // wandered into a cul-de-sac

export function makeWorld(rng) {
  const state = {
    level: 1,
    maze: null,
    px: 0.5, // wisp position in cell units, fractional mid-glide
    py: 0.5,
    fromX: 0, // glide origin cell
    fromY: 0,
    toX: 0, // glide destination cell
    toY: 0,
    moving: false,
    progress: 0, // 0..1 across the current glide
    held: null, // direction currently held, if any
    queued: null, // turn pressed mid-glide, taken on arrival
    route: null, // click-to-move steps still to walk, or null
    crystals: 0,
    crystalAt: [],
    explored: null,
    elapsed: 0,
    steps: 0,
    won: false,
    deadEndAnnounced: false,
    bumpCooldown: 0,
    par: 0,
  };

  function stageSpec(level) {
    return STAGES[Math.min(level, TOP_STAGE) - 1];
  }

  // Mark every cell within lantern reach of (x, y) as known.
  function lightUp(x, y) {
    const reach = Math.ceil(LANTERN);
    for (let dy = -reach; dy <= reach; dy += 1) {
      for (let dx = -reach; dx <= reach; dx += 1) {
        const cx = x + dx;
        const cy = y + dy;
        if (cx < 0 || cy < 0 || cx >= state.maze.cols || cy >= state.maze.rows) continue;
        if (Math.hypot(dx, dy) <= LANTERN) state.explored[idx(state.maze, cx, cy)] = 1;
      }
    }
  }

  // Grow a fresh maze for `level` and reset every counter around it. The
  // rng stream is shared across levels, so each new maze differs.
  function beginLevel(level) {
    const spec = stageSpec(level);
    state.level = level;
    state.par = spec.par;
    state.maze = buildMaze(spec.cols, spec.rows, rng);
    state.explored = new Uint8Array(spec.cols * spec.rows);
    state.crystals = 0;
    state.crystalAt = state.maze.crystals.map((c) => ({ x: c.x, y: c.y, taken: false }));
    state.px = state.maze.start.x + 0.5;
    state.py = state.maze.start.y + 0.5;
    state.fromX = state.toX = state.maze.start.x;
    state.fromY = state.toY = state.maze.start.y;
    state.moving = false;
    state.progress = 0;
    state.held = null;
    state.queued = null;
    state.route = null;
    state.elapsed = 0;
    state.steps = 0;
    state.won = false;
    state.deadEndAnnounced = false;
    lightUp(state.maze.start.x, state.maze.start.y);
  }

  function cellNow() {
    return { x: Math.floor(state.px), y: Math.floor(state.py) };
  }

  // The glide finished in (x, y): count the step, light the surroundings,
  // and settle crystals, gate and dead-end bookkeeping.
  function arrive(x, y) {
    state.px = x + 0.5;
    state.py = y + 0.5;
    state.moving = false;
    state.progress = 0;
    state.steps += 1;
    lightUp(x, y);
    let events = EV_STEP;

    const gem = state.crystalAt.find((c) => !c.taken && c.x === x && c.y === y);
    if (gem) {
      gem.taken = true;
      state.crystals += 1;
      events |= EV_CRYSTAL;
      if (state.crystals === NEED_CRYSTALS) events |= EV_UNLOCKED;
    }
    if (x === state.maze.exit.x && y === state.maze.exit.y && state.crystals === NEED_CRYSTALS) {
      state.won = true;
      events |= EV_WIN;
    }
    const sides = openSides(state.maze, x, y);
    const atStart = x === state.maze.start.x && y === state.maze.start.y;
    if (sides === 1 && !atStart && !state.deadEndAnnounced) {
      state.deadEndAnnounced = true;
      events |= EV_DEAD_END;
    } else if (sides > 1) {
      state.deadEndAnnounced = false;
    }
    return events;
  }

  // Begin gliding one cell in (dx, dy); false when a wall says no.
  function startGlide(dx, dy) {
    const cell = cellNow();
    if (!openBetween(state.maze, cell.x, cell.y, dx, dy)) return false;
    state.fromX = cell.x;
    state.fromY = cell.y;
    state.toX = cell.x + dx;
    state.toY = cell.y + dy;
    state.moving = true;
    state.progress = 0;
    return true;
  }

  // Take the next step of a click-to-move route, if one is queued.
  function followRoute() {
    if (!state.route || state.route.length === 0) {
      state.route = null;
      return;
    }
    const next = state.route[0];
    if (!startGlide(next.dx, next.dy)) {
      state.route = null;
      return;
    }
    state.route.shift();
  }

  /**
   * One fixed tick. `heldDir` is the steering direction held this tick
   * ({dx, dy}) or null. Returns the EV_* bitmask of what happened.
   */
  function advance(dt, heldDir) {
    let events = 0;
    if (state.won) return events;
    state.elapsed += dt;
    if (state.bumpCooldown > 0) state.bumpCooldown -= dt;

    if (heldDir) {
      state.held = heldDir;
      state.route = null; // hands on the keys cancel any click route
      if (state.moving) {
        state.queued = heldDir;
      } else if (!startGlide(heldDir.dx, heldDir.dy) && state.bumpCooldown <= 0) {
        events |= EV_BUMP; // one soft thud per push, not one per tick
        state.bumpCooldown = 0.3;
      }
    } else {
      state.held = null;
      state.queued = null;
    }

    if (!state.moving) {
      followRoute();
      return events;
    }
    state.progress += dt * GLIDE_SPEED;
    if (state.progress < 1) {
      state.px = state.fromX + 0.5 + (state.toX - state.fromX) * state.progress;
      state.py = state.fromY + 0.5 + (state.toY - state.fromY) * state.progress;
      return events;
    }
    events |= arrive(state.toX, state.toY);
    if (state.won) return events;
    // Chain straight into the next cell when a direction is still held (or
    // was queued mid-glide); otherwise fall back to the click route.
    const next = state.queued ?? state.held;
    state.queued = null;
    if (!(next && startGlide(next.dx, next.dy))) followRoute();
    return events;
  }

  /** Walk the shortest route to the clicked cell (tx, ty). */
  function clickMove(tx, ty) {
    if (state.moving) {
      // Finish the current glide first; route from where it lands.
      const rest = routeBetween(state.maze, state.toX, state.toY, tx, ty);
      state.route = rest && rest.length > 0 ? rest : null;
      return state.route !== null || (state.toX === tx && state.toY === ty);
    }
    const cell = cellNow();
    const path = routeBetween(state.maze, cell.x, cell.y, tx, ty);
    if (!path) return false;
    state.route = path.length > 0 ? path : null;
    return true;
  }

  function exploredTotal() {
    let n = 0;
    for (const seen of state.explored) n += seen;
    return n;
  }

  beginLevel(1);
  return { state, advance, beginLevel, clickMove, exploredTotal, stageSpec };
}
