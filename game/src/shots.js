// Staged scenes for screenshots: ?shot=start|play|crystal|end.
//
// Each scene is honest play, not a mock-up: an autopilot walks the real
// rules forward along shortest routes — nearest crystal first, then the
// gate — for a fixed number of ticks or until a milestone, so a given seed
// always freezes on the same frame a player could reach.

import { TICK } from './config.js';
import { EV_WIN } from './world.js';
import { VIEW_PLAY, VIEW_TITLE, VIEW_WIN } from './render.js';

// Safety bound so a staged scene can never spin forever.
const MAX_SECONDS = 240;

// Nearest untaken crystal by straight-line distance, else the gate.
function goal(world) {
  const s = world.state;
  let best = null;
  let bestDist = Infinity;
  for (const gem of s.crystalAt) {
    if (gem.taken) continue;
    const d = Math.abs(gem.x - s.px) + Math.abs(gem.y - s.py);
    if (d < bestDist) {
      bestDist = d;
      best = gem;
    }
  }
  return best ?? s.maze.exit;
}

// One autopilot tick: re-aim whenever the current route runs out.
function autopilotTick(world) {
  const s = world.state;
  if (!s.route || s.route.length === 0) {
    const target = goal(world);
    world.clickMove(target.x, target.y);
  }
  return world.advance(TICK, null);
}

function runFor(world, seconds) {
  const ticks = Math.round(seconds / TICK);
  for (let i = 0; i < ticks; i += 1) autopilotTick(world);
}

/**
 * Put `world` into the named scene; returns which screen to paint over it
 * and the best time to display. Unknown names fall back to the title.
 */
export function stageScene(name, world) {
  world.beginLevel(1);

  if (name === 'play') {
    // Nine seconds in: mid-maze, map partly filled, gate still locked.
    runFor(world, 9);
    return { screen: VIEW_PLAY, best: 0 };
  }
  if (name === 'crystal') {
    // Freeze the moment the second crystal is picked up.
    for (let i = 0; i < MAX_SECONDS / TICK; i += 1) {
      const events = autopilotTick(world);
      if (world.state.crystals >= 2 || (events & EV_WIN)) break;
    }
    return { screen: VIEW_PLAY, best: 0 };
  }
  if (name === 'end') {
    // Play the whole level out for the win card.
    let won = false;
    for (let i = 0; i < MAX_SECONDS / TICK; i += 1) {
      if (autopilotTick(world) & EV_WIN) {
        won = true;
        break;
      }
    }
    return { screen: won ? VIEW_WIN : VIEW_PLAY, best: won ? world.state.elapsed : 0 };
  }
  // Title: a six-second attract run lights the maze behind the card, then
  // the clock and step counter are zeroed — the run has not begun.
  runFor(world, 6);
  world.state.elapsed = 0;
  world.state.steps = 0;
  return { screen: VIEW_TITLE, best: 0 };
}
