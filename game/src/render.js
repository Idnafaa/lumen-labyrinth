// Painting the night.
//
// One canvas, all procedural: checkerboard stone floors, raised wall bars,
// pulsing crystal diamonds, the arched gate (grey and numbered while
// locked, green and glowing once open), the wisp with its flickering halo,
// and a radial lantern falloff that keeps explored cells dim and the
// unknown pitch black. Around the board sit the top strip (title, clock,
// steps, crystal count) and the side panel (minimap that only fills where
// the lantern has been, run statistics, hints). Title, pause and win cards
// are translucent overlays on top of the live scene.

import { BOARD, COLORS, FAR_DIM, LANTERN, PANEL_BOX, TOP_BAR, TYPEFACE, VIEW, WALL_FRAC } from './config.js';
import { idx } from './maze.js';

export const VIEW_TITLE = 0;
export const VIEW_PLAY = 1;
export const VIEW_PAUSED = 2;
export const VIEW_WIN = 3;

/** Where the maze lands on screen: square cells, centred in the board area. */
export function boardBox(maze) {
  const cell = Math.min(BOARD.width / maze.cols, BOARD.height / maze.rows);
  const width = cell * maze.cols;
  const height = cell * maze.rows;
  return {
    cell,
    x: BOARD.x + (BOARD.width - width) / 2,
    y: BOARD.y + (BOARD.height - height) / 2,
    width,
    height,
  };
}

/** Maze cell under a logical canvas point, or null outside the board. */
export function pickCell(state, px, py) {
  const box = boardBox(state.maze);
  const x = Math.floor((px - box.x) / box.cell);
  const y = Math.floor((py - box.y) / box.cell);
  if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) return null;
  return { x, y };
}

/** Seconds as m:ss for the clock, par and best readouts. */
export function clockText(seconds) {
  const total = Math.floor(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

/** Win rating: three stars at or under par, two within half again. */
export function starCount(elapsed, par) {
  if (elapsed <= par) return 3;
  if (elapsed <= par * 1.5) return 2;
  return 1;
}

export function makePainter(canvas) {
  const ctx = canvas.getContext('2d');

  // Keep the backing store at the logical 1280x720 and scale the element
  // to fit the window while preserving the aspect ratio.
  function resize() {
    const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
    canvas.width = VIEW.width;
    canvas.height = VIEW.height;
    canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
    canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
  }

  function paintMaze(state, time) {
    const maze = state.maze;
    const box = boardBox(maze);
    const cell = box.cell;
    const wall = Math.max(2, cell * WALL_FRAC);
    const known = (x, y) => state.explored[idx(maze, x, y)];

    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x - 2, box.y - 2, box.width + 4, box.height + 4);
    ctx.clip();

    // Stone floor, checkerboard, only where the lantern has been.
    for (let y = 0; y < maze.rows; y += 1) {
      for (let x = 0; x < maze.cols; x += 1) {
        if (!known(x, y)) continue;
        ctx.fillStyle = (x + y) % 2 === 0 ? COLORS.floor : COLORS.floorAlt;
        ctx.fillRect(box.x + x * cell, box.y + y * cell, cell + 1, cell + 1);
      }
    }

    // Crystals: glowing, gently pulsing diamonds.
    for (const gem of state.crystalAt) {
      if (gem.taken || !known(gem.x, gem.y)) continue;
      const cx = box.x + (gem.x + 0.5) * cell;
      const cy = box.y + (gem.y + 0.5) * cell;
      const r = cell * 0.24 * (1 + 0.18 * Math.sin(time * 3 + gem.x));
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, cell * 0.7);
      glow.addColorStop(0, 'rgba(127, 231, 255, 0.55)');
      glow.addColorStop(1, 'rgba(127, 231, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - cell * 0.7, cy - cell * 0.7, cell * 1.4, cell * 1.4);
      ctx.fillStyle = COLORS.crystal;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r);
      ctx.lineTo(cx + r, cy);
      ctx.lineTo(cx, cy + r);
      ctx.lineTo(cx - r, cy);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - r * 0.25, cy - r * 0.25, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }

    // The gate: an arch with the crystals still needed written inside it,
    // turning green with a sparkle once the last crystal is in hand.
    const exit = maze.exit;
    if (known(exit.x, exit.y)) {
      const ex = box.x + (exit.x + 0.5) * cell;
      const ey = box.y + (exit.y + 0.5) * cell;
      const open = state.crystals >= 3;
      const radius = cell * 0.42;
      if (open) {
        const glow = ctx.createRadialGradient(ex, ey, 0, ex, ey, cell * 1.1);
        glow.addColorStop(0, `rgba(141, 255, 110, ${0.5 + 0.2 * Math.sin(time * 4)})`);
        glow.addColorStop(1, 'rgba(141, 255, 110, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(ex - cell * 1.1, ey - cell * 1.1, cell * 2.2, cell * 2.2);
      }
      ctx.strokeStyle = open ? COLORS.exitOpen : COLORS.exitLocked;
      ctx.lineWidth = Math.max(3, cell * 0.09);
      ctx.beginPath();
      ctx.arc(ex, ey, radius, Math.PI, 0);
      ctx.moveTo(ex - radius, ey + radius * 0.7);
      ctx.lineTo(ex - radius, ey);
      ctx.moveTo(ex + radius, ey);
      ctx.lineTo(ex + radius, ey + radius * 0.7);
      ctx.stroke();
      ctx.fillStyle = open ? COLORS.exitOpen : COLORS.exitLocked;
      ctx.font = `bold ${Math.round(cell * 0.34)}px ${TYPEFACE}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(open ? '✦' : `${3 - state.crystals}`, ex, ey + radius * 0.12);
    }

    // Wall bars along every closed side of every known cell; the north bar
    // gets a lighter top edge so the walls read as raised stone.
    ctx.fillStyle = COLORS.wall;
    for (let y = 0; y < maze.rows; y += 1) {
      for (let x = 0; x < maze.cols; x += 1) {
        if (!known(x, y)) continue;
        const px = box.x + x * cell;
        const py = box.y + y * cell;
        const bits = maze.walls[idx(maze, x, y)];
        if (bits & 1) {
          ctx.fillRect(px - wall / 2, py - wall / 2, cell + wall, wall);
          ctx.fillStyle = COLORS.wallTop;
          ctx.fillRect(px - wall / 2, py - wall / 2, cell + wall, 1.5);
          ctx.fillStyle = COLORS.wall;
        }
        if (bits & 2) ctx.fillRect(px + cell - wall / 2, py - wall / 2, wall, cell + wall);
        if (bits & 4) ctx.fillRect(px - wall / 2, py + cell - wall / 2, cell + wall, wall);
        if (bits & 8) ctx.fillRect(px - wall / 2, py - wall / 2, wall, cell + wall);
      }
    }

    // The wisp itself: flickering warm halo, golden body, pale core.
    const wx = box.x + state.px * cell;
    const wy = box.y + state.py * cell;
    const halo = cell * 0.95 * (1 + 0.06 * Math.sin(time * 9) + 0.04 * Math.sin(time * 23));
    const glow = ctx.createRadialGradient(wx, wy, 0, wx, wy, halo);
    glow.addColorStop(0, 'rgba(255, 210, 120, 0.85)');
    glow.addColorStop(0.4, 'rgba(255, 179, 71, 0.35)');
    glow.addColorStop(1, 'rgba(255, 179, 71, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(wx - halo, wy - halo, halo * 2, halo * 2);
    ctx.fillStyle = COLORS.player;
    ctx.beginPath();
    ctx.arc(wx, wy, cell * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffbe8';
    ctx.beginPath();
    ctx.arc(wx, wy, cell * 0.13, 0, Math.PI * 2);
    ctx.fill();

    // Lantern falloff over everything: clear near the wisp, sinking to
    // FAR_DIM at the edge of its reach.
    const shade = ctx.createRadialGradient(wx, wy, cell * 0.6, wx, wy, cell * LANTERN);
    shade.addColorStop(0, 'rgba(5, 7, 14, 0)');
    shade.addColorStop(0.55, 'rgba(5, 7, 14, 0.18)');
    shade.addColorStop(1, `rgba(5, 7, 14, ${FAR_DIM})`);
    ctx.fillStyle = shade;
    ctx.fillRect(box.x - 2, box.y - 2, box.width + 4, box.height + 4);
    ctx.restore();

    ctx.strokeStyle = COLORS.panelEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(box.x - 2, box.y - 2, box.width + 4, box.height + 4);
  }

  // Minimap: explored cells only, with crystal, gate and wisp markers.
  function paintMinimap(state) {
    const maze = state.maze;
    const boxX = PANEL_BOX.x + 16;
    const boxY = PANEL_BOX.y + 44;
    const boxW = PANEL_BOX.width - 32;
    const boxH = 218;
    const cell = Math.min(boxW / maze.cols, boxH / maze.rows);
    const ox = boxX + (boxW - cell * maze.cols) / 2;
    const oy = boxY + (boxH - cell * maze.rows) / 2;
    const known = (x, y) => state.explored[idx(maze, x, y)];

    ctx.fillStyle = '#05070d';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX + 0.5, boxY + 0.5, boxW, boxH);

    ctx.fillStyle = '#39415e';
    for (let y = 0; y < maze.rows; y += 1) {
      for (let x = 0; x < maze.cols; x += 1) {
        if (known(x, y)) ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
      }
    }
    ctx.fillStyle = COLORS.crystal;
    for (const gem of state.crystalAt) {
      if (gem.taken || !known(gem.x, gem.y)) continue;
      ctx.fillRect(ox + gem.x * cell + cell * 0.2, oy + gem.y * cell + cell * 0.2, cell * 0.6, cell * 0.6);
    }
    if (known(maze.exit.x, maze.exit.y)) {
      ctx.fillStyle = state.crystals >= 3 ? COLORS.exitOpen : COLORS.exitLocked;
      ctx.fillRect(ox + maze.exit.x * cell, oy + maze.exit.y * cell, cell + 0.5, cell + 0.5);
    }
    ctx.fillStyle = COLORS.player;
    ctx.beginPath();
    ctx.arc(ox + state.px * cell, oy + state.py * cell, Math.max(3, cell * 0.45), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fffbe8';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function paintTopBar(state, ui) {
    ctx.fillStyle = COLORS.panel;
    ctx.fillRect(0, 0, VIEW.width, TOP_BAR);
    ctx.fillStyle = COLORS.panelEdge;
    ctx.fillRect(0, TOP_BAR - 2, VIEW.width, 2);

    const mid = TOP_BAR / 2 + 1;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.gold;
    ctx.font = `bold 26px ${TYPEFACE}`;
    ctx.fillText('LUMEN LABYRINTH', 20, mid);
    ctx.fillStyle = COLORS.muted;
    ctx.font = `15px ${TYPEFACE}`;
    ctx.fillText(`Level ${state.level}  ·  ${state.maze.cols}×${state.maze.rows} maze`, 312, mid);

    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.text;
    ctx.font = `bold 24px ${TYPEFACE}`;
    ctx.fillText(`⏱ ${clockText(state.elapsed)}`, 860, mid);
    ctx.font = `20px ${TYPEFACE}`;
    ctx.fillStyle = COLORS.muted;
    ctx.fillText(`${state.steps} steps`, 990, mid);
    ctx.fillStyle = state.crystals >= 3 ? COLORS.exitOpen : COLORS.crystal;
    ctx.font = `bold 20px ${TYPEFACE}`;
    ctx.fillText(`◆ ${state.crystals} / 3`, 1180, mid);
    if (ui.muted) {
      ctx.fillStyle = COLORS.muted;
      ctx.font = `15px ${TYPEFACE}`;
      ctx.fillText('muted', 1260, mid);
    }
  }

  function paintPanel(state, ui) {
    ctx.fillStyle = COLORS.panel;
    ctx.fillRect(PANEL_BOX.x, PANEL_BOX.y, PANEL_BOX.width, PANEL_BOX.height);
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(PANEL_BOX.x + 0.5, PANEL_BOX.y + 0.5, PANEL_BOX.width, PANEL_BOX.height);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.text;
    ctx.font = `bold 17px ${TYPEFACE}`;
    ctx.fillText('MAP — FILLS AS YOU EXPLORE', PANEL_BOX.x + 16, PANEL_BOX.y + 24);
    paintMinimap(state);

    const total = state.maze.cols * state.maze.rows;
    const stats = [
      ['Time', clockText(state.elapsed)],
      ['Steps', String(state.steps)],
      ['Explored', `${ui.exploredCount} / ${total}  (${Math.round((ui.exploredCount / total) * 100)}%)`],
      ['Crystals', `${state.crystals} / 3`],
      ['Par time', clockText(state.par)],
      ['Best', ui.best ? clockText(ui.best) : '—'],
    ];
    let y = PANEL_BOX.y + 300;
    ctx.font = `17px ${TYPEFACE}`;
    for (const [label, value] of stats) {
      ctx.fillStyle = COLORS.muted;
      ctx.textAlign = 'left';
      ctx.fillText(label, PANEL_BOX.x + 16, y);
      ctx.fillStyle = COLORS.text;
      ctx.textAlign = 'right';
      ctx.fillText(value, PANEL_BOX.x + PANEL_BOX.width - 16, y);
      y += 30;
    }

    const remaining = 3 - state.crystals;
    ctx.textAlign = 'left';
    ctx.fillStyle = remaining === 0 ? COLORS.exitOpen : COLORS.gold;
    ctx.font = `bold 16px ${TYPEFACE}`;
    ctx.fillText(
      remaining === 0
        ? 'The gate is open — reach the green portal!'
        : `Find ${remaining} more crystal${remaining === 1 ? '' : 's'} to open the gate.`,
      PANEL_BOX.x + 16,
      y + 6,
      PANEL_BOX.width - 32,
    );

    ctx.fillStyle = COLORS.muted;
    ctx.font = `14px ${TYPEFACE}`;
    const hints = [
      'Move: WASD / arrows — or click a cell',
      'R restart level · N new maze · P pause · M mute',
    ];
    hints.forEach((hint, i) => {
      ctx.fillText(hint, PANEL_BOX.x + 16, PANEL_BOX.y + PANEL_BOX.height - 44 + i * 20);
    });
  }

  // Centred card over a dimmed scene, for title / pause / win.
  function card(title, lines, accent) {
    ctx.fillStyle = 'rgba(5, 7, 14, 0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const w = 560;
    const h = 110 + lines.length * 34;
    const x = (VIEW.width - w) / 2;
    const y = (VIEW.height - h) / 2;
    ctx.fillStyle = COLORS.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = accent;
    ctx.font = `bold 34px ${TYPEFACE}`;
    ctx.fillText(title, VIEW.width / 2, y + 48);
    ctx.fillStyle = COLORS.text;
    ctx.font = `19px ${TYPEFACE}`;
    lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, y + 96 + i * 34));
  }

  function paint(state, screen, ui, time) {
    ctx.fillStyle = COLORS.backdrop;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    paintMaze(state, time);
    paintTopBar(state, ui);
    paintPanel(state, ui);

    if (screen === VIEW_TITLE) {
      card('LUMEN LABYRINTH', [
        'A lantern-lit maze. You are a wisp of light.',
        'Gather 3 crystals to open the gate, then escape.',
        '',
        'Press Enter or click to begin',
        'WASD / arrows to move · click a cell to walk there',
      ], COLORS.gold);
    } else if (screen === VIEW_PAUSED) {
      card('PAUSED', [
        'The lantern waits.',
        '',
        'Press P or Enter to keep going',
      ], COLORS.muted);
    } else if (screen === VIEW_WIN) {
      const earned = starCount(state.elapsed, state.par);
      card('THE GATE OPENS!', [
        `${'★'.repeat(earned)}${'☆'.repeat(3 - earned)}   Level ${state.level} complete`,
        `Time ${clockText(state.elapsed)}  ·  ${state.steps} steps  ·  par ${clockText(state.par)}`,
        ui.best ? `Best on this level: ${clockText(ui.best)}` : '',
        '',
        'Enter — next level (bigger maze, faster par)',
        'N — new maze · R — replay this level',
      ], COLORS.exitOpen);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { paint, resize };
}
