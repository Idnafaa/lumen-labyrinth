// Maze geometry and questions about it.
//
// Generation is the classic recursive backtracker driven by the caller's
// seeded stream: carve from the top-left corner, always stepping into an
// unvisited neighbour, backing up when boxed in. The result is a perfect
// maze (exactly one route between any two cells), which the breadth-first
// helpers below exploit for distances and click-to-move routes.
//
// Walls are one byte per cell, a bit per side; carving a passage clears the
// matching bit on both cells that share the edge.

export const BIT_N = 1;
export const BIT_E = 2;
export const BIT_S = 4;
export const BIT_W = 8;

// Compass table in N, E, S, W order. The order matters: it fixes which
// neighbours the generator considers first, so a seed stays reproducible.
const COMPASS = [
  { dx: 0, dy: -1, bit: BIT_N, facing: BIT_S },
  { dx: 1, dy: 0, bit: BIT_E, facing: BIT_W },
  { dx: 0, dy: 1, bit: BIT_S, facing: BIT_N },
  { dx: -1, dy: 0, bit: BIT_W, facing: BIT_E },
];

export function idx(maze, x, y) {
  return y * maze.cols + x;
}

export function inside(maze, x, y) {
  return x >= 0 && x < maze.cols && y >= 0 && y < maze.rows;
}

/** Is there an open passage from (x, y) one step in direction (dx, dy)? */
export function openBetween(maze, x, y, dx, dy) {
  if (!inside(maze, x, y) || !inside(maze, x + dx, y + dy)) return false;
  const side = COMPASS.find((c) => c.dx === dx && c.dy === dy);
  return (maze.walls[idx(maze, x, y)] & side.bit) === 0;
}

/** How many of a cell's four sides are open passages. */
export function openSides(maze, x, y) {
  let n = 0;
  for (const c of COMPASS) if (openBetween(maze, x, y, c.dx, c.dy)) n += 1;
  return n;
}

/**
 * Grow one maze. The wisp starts top-left; the gate goes in whichever cell
 * is farthest from there by walking distance, and the three crystals go on
 * the farthest dead ends, so unlocking the gate means exploring the long
 * arms rather than beelining for the exit.
 */
export function buildMaze(cols, rows, rng) {
  const walls = new Uint8Array(cols * rows).fill(BIT_N | BIT_E | BIT_S | BIT_W);
  const visited = new Uint8Array(cols * rows);
  const grid = { cols, rows, walls };
  const trail = [{ x: 0, y: 0 }];
  visited[0] = 1;

  while (trail.length > 0) {
    const here = trail[trail.length - 1];
    const fresh = COMPASS.filter((c) => {
      const nx = here.x + c.dx;
      const ny = here.y + c.dy;
      return inside(grid, nx, ny) && !visited[idx(grid, nx, ny)];
    });
    if (fresh.length === 0) {
      trail.pop(); // boxed in: backtrack along the trail
      continue;
    }
    const pick = fresh[Math.floor(rng() * fresh.length)];
    const nx = here.x + pick.dx;
    const ny = here.y + pick.dy;
    walls[idx(grid, here.x, here.y)] &= ~pick.bit;
    walls[idx(grid, nx, ny)] &= ~pick.facing;
    visited[idx(grid, nx, ny)] = 1;
    trail.push({ x: nx, y: ny });
  }

  // Gate: the cell with the greatest walking distance from the start.
  const dist = bfsDistances(grid, 0, 0);
  let exit = { x: 0, y: 0 };
  let farthest = -1;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const d = dist[idx(grid, x, y)];
      if (d > farthest) {
        farthest = d;
        exit = { x, y };
      }
    }
  }

  // Crystals: dead ends (one open side), farthest first, start and gate
  // excluded.
  const deadEnds = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if ((x === 0 && y === 0) || (x === exit.x && y === exit.y)) continue;
      if (openSides(grid, x, y) === 1) deadEnds.push({ x, y, d: dist[idx(grid, x, y)] });
    }
  }
  deadEnds.sort((a, b) => b.d - a.d);
  const crystals = deadEnds.slice(0, 3).map((c) => ({ x: c.x, y: c.y }));

  return { cols, rows, walls, start: { x: 0, y: 0 }, exit, crystals, longest: farthest };
}

/** Walking distance in steps from (sx, sy) to every cell (BFS flood). */
export function bfsDistances(maze, sx, sy) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[idx(maze, sx, sy)] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const { x, y } = queue[head];
    for (const c of COMPASS) {
      if (!openBetween(maze, x, y, c.dx, c.dy)) continue;
      const nx = x + c.dx;
      const ny = y + c.dy;
      if (dist[idx(maze, nx, ny)] !== -1) continue;
      dist[idx(maze, nx, ny)] = dist[idx(maze, x, y)] + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

/**
 * Shortest route from (sx, sy) to (tx, ty) as step deltas [{dx, dy}, ...].
 * A perfect maze always has one; null only if the target is unreachable.
 */
export function routeBetween(maze, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const cameFrom = new Int32Array(maze.cols * maze.rows).fill(-1);
  const startAt = idx(maze, sx, sy);
  cameFrom[startAt] = startAt;
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head += 1) {
    const { x, y } = queue[head];
    for (const c of COMPASS) {
      if (!openBetween(maze, x, y, c.dx, c.dy)) continue;
      const nx = x + c.dx;
      const ny = y + c.dy;
      const ni = idx(maze, nx, ny);
      if (cameFrom[ni] !== -1) continue;
      cameFrom[ni] = idx(maze, x, y);
      if (nx === tx && ny === ty) {
        const steps = [];
        for (let at = ni; at !== startAt; at = cameFrom[at]) {
          const from = cameFrom[at];
          steps.push({
            dx: (at % maze.cols) - (from % maze.cols),
            dy: Math.floor(at / maze.cols) - Math.floor(from / maze.cols),
          });
        }
        return steps.reverse();
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}
