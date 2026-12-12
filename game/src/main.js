// Boot, screens and the frame loop.
//
// Input is sampled every animation frame, the world advances in fixed
// 1/60 s ticks (catching up after a slow frame, never spiralling after a
// stall), and the painter draws whatever state results. Four screens —
// title, play, paused, win — share the same scene; only the overlay and
// whether the clock runs differ.
//
// URL knobs: ?seed=N regrows the same maze every load; ?shot=start|play|
// crystal|end stages a screenshot scene, paints it twice and raises
// window.__shotReady instead of running the loop.

import { SAVE_KEY, TICK } from './config.js';
import { freshSeed, seededRng } from './random.js';
import {
  EV_BUMP, EV_CRYSTAL, EV_DEAD_END, EV_STEP, EV_UNLOCKED, EV_WIN, makeWorld,
} from './world.js';
import {
  ACT_CONFIRM, ACT_MUTE, ACT_NEW, ACT_PAUSE, ACT_RESTART, makeInput,
} from './input.js';
import { makeSound } from './audio.js';
import { VIEW_PAUSED, VIEW_PLAY, VIEW_TITLE, VIEW_WIN, makePainter, pickCell } from './render.js';
import { stageScene } from './shots.js';

// Longest frame the loop will catch up on; a longer stall (hidden tab) is
// dropped rather than replayed in a burst.
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : freshSeed();

const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const world = makeWorld(seededRng(seed));
const painter = makePainter(canvas);
const sound = makeSound();

function loadBest() {
  try {
    return JSON.parse(window.localStorage.getItem(SAVE_KEY) ?? '{}');
  } catch {
    return {};
  }
}

function storeBest(best) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(best));
  } catch {
    // Storage may be unavailable (private window): best times then only
    // last for this visit, which is fine.
  }
}

// Screenshot mode: stage the scene, paint twice (so gradients and fonts
// settle), then flag readiness for the capture script.
function runShot(name) {
  const scene = stageScene(name, world);
  let paints = 0;
  const paintOnce = () => {
    painter.paint(
      world.state,
      scene.screen,
      { best: scene.best, exploredCount: world.exploredTotal(), muted: false },
      performance.now() / 1000,
    );
    paints += 1;
    if (paints < 2) requestAnimationFrame(paintOnce);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paintOnce);
}

function runGame() {
  let screen = VIEW_TITLE;
  let best = loadBest();
  let accumulator = 0;
  let lastFrame = performance.now();

  const announce = (message) => {
    statusLine.textContent = message;
  };
  const bestHere = () => best[String(world.state.level)] ?? 0;

  function startLevel(level) {
    world.beginLevel(level);
    accumulator = 0;
    screen = VIEW_PLAY;
    announce(`Level ${level}. Find 3 crystals to open the gate.`);
  }

  function finishLevel() {
    screen = VIEW_WIN;
    const { level, elapsed, steps } = world.state;
    if (!best[String(level)] || elapsed < best[String(level)]) {
      best[String(level)] = elapsed;
      storeBest(best);
    }
    announce(`Level ${level} complete in ${Math.round(elapsed)} seconds, ${steps} steps.`);
  }

  const input = makeInput(canvas, (px, py) => {
    sound.unlock();
    if (screen === VIEW_TITLE) {
      startLevel(1); // the title card promises click-to-begin
      return;
    }
    if (screen !== VIEW_PLAY) return;
    const cell = pickCell(world.state, px, py);
    if (cell) world.clickMove(cell.x, cell.y);
  });

  function handleActions() {
    const actions = input.drainActions();
    if (actions & ACT_MUTE) {
      announce(sound.flipMute() ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACT_CONFIRM) {
      sound.unlock();
      if (screen === VIEW_TITLE) startLevel(1);
      else if (screen === VIEW_WIN) startLevel(Math.min(world.state.level + 1, 6));
      else if (screen === VIEW_PAUSED) {
        screen = VIEW_PLAY;
        announce('Playing.');
      }
    } else if ((actions & ACT_RESTART) && screen !== VIEW_TITLE) {
      startLevel(world.state.level);
    } else if ((actions & ACT_NEW) && screen !== VIEW_TITLE) {
      // Same level, fresh maze: the shared rng stream has moved on, so the
      // new labyrinth differs from the one just played.
      startLevel(world.state.level);
    }
    if (actions & ACT_PAUSE) {
      if (screen === VIEW_PLAY) {
        screen = VIEW_PAUSED;
        announce('Paused.');
      } else if (screen === VIEW_PAUSED) {
        screen = VIEW_PLAY;
        announce('Playing.');
      }
    }
  }

  // Translate world events into sound and screen-reader announcements.
  function react(events) {
    if (events & EV_STEP) sound.footstep();
    if (events & EV_CRYSTAL) {
      sound.gem();
      announce(`Crystal ${world.state.crystals} of 3.`);
    }
    if (events & EV_UNLOCKED) {
      sound.gateOpen();
      announce('All crystals found. The gate is open.');
    }
    if (events & EV_BUMP) sound.thud();
    if (events & EV_DEAD_END) {
      sound.whisper();
      announce('A dead end. The lantern dims.');
    }
    if (events & EV_WIN) {
      sound.fanfare();
      finishLevel();
    }
  }

  function tick() {
    if (screen === VIEW_TITLE) {
      // Attract mode behind the title card: the wisp wanders crystal to
      // crystal on its own. (startLevel resets everything on begin.)
      const s = world.state;
      if (!s.route || s.route.length === 0) {
        const target = s.crystalAt.find((c) => !c.taken) ?? s.maze.exit;
        world.clickMove(target.x, target.y);
      }
      world.advance(TICK, null);
      return;
    }
    if (screen !== VIEW_PLAY) return;
    react(world.advance(TICK, input.heldDir()));
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - lastFrame) / 1000, MAX_FRAME);
    lastFrame = now;
    handleActions();
    if (screen === VIEW_TITLE || screen === VIEW_PLAY) {
      while (accumulator >= TICK && (screen === VIEW_TITLE || screen === VIEW_PLAY)) {
        tick();
        accumulator -= TICK;
      }
    } else {
      accumulator = 0; // paused / win: the clock stands still
    }
    painter.paint(
      world.state,
      screen,
      { best: bestHere(), exploredCount: world.exploredTotal(), muted: sound.muted() },
      now / 1000,
    );
  }

  // Hiding the tab pauses a run instead of letting its timer run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === VIEW_PLAY) {
      screen = VIEW_PAUSED;
      announce('Paused.');
    }
  });

  announce('Lumen Labyrinth. Press Enter or click to begin.');
  // Read-only handle for automated playtests (and curious players).
  window.__lumen = {
    get state() { return world.state; },
    get screen() { return screen; },
    explored: () => world.exploredTotal(),
  };
  requestAnimationFrame(frame);
}

if (shotName) runShot(shotName);
else runGame();
