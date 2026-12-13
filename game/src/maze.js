// Maze carving for the orrery: a recursive-backtracker labyrinth, braided
// with a few loops so the automaton is never in a pure dead-end tree, then
// fitted with rotor gates. A rotor gate is a brass door set into a wall that
// stayed standing: it is a shortcut that exists only in one half of the
// rotation cycle, so the base maze is always solvable and the gates reward
// timing rather than luck.

import { makeRng, shuffle } from './random.js';

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function dirByName(name) {
  return DIRS.find((d) => d.name === name) || DIRS[0];
}

function blankGrid(cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, gates: {} });
    }
  }
  return cells;
}

export function cellAt(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
  return maze.cells[y * maze.cols + x];
}

function carvePassages(rng, maze) {
  const visited = new Set(['0,0']);
  const stack = [{ x: 0, y: 0 }];
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = shuffle(rng, DIRS.filter((d) => {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < maze.cols && ny < maze.rows && !visited.has(nx + ',' + ny);
    }));
    if (!options.length) { stack.pop(); continue; }
    const d = options[0];
    const next = { x: cur.x + d.dx, y: cur.y + d.dy };
    cellAt(maze, cur.x, cur.y).walls[d.wall] = false;
    cellAt(maze, next.x, next.y).walls[d.opposite] = false;
    visited.add(next.x + ',' + next.y);
    stack.push(next);
  }
}

function braidLoops(rng, maze, fraction) {
  // Knock out a share of the remaining internal walls: loops make steam
  // dodging and gate shortcuts meaningful instead of one forced route.
  const candidates = [];
  for (const cell of maze.cells) {
    for (const d of DIRS) {
      const n = cellAt(maze, cell.x + d.dx, cell.y + d.dy);
      if (n && cell.walls[d.wall]) candidates.push([cell, d, n]);
    }
  }
  shuffle(rng, candidates);
  const count = Math.floor(candidates.length * fraction);
  for (let i = 0; i < count; i++) {
    const [cell, d, n] = candidates[i];
    cell.walls[d.wall] = false;
    n.walls[d.opposite] = false;
  }
}

function fitRotorGates(rng, maze, wanted) {
  // Remaining internal walls become candidate doorways. Half the doors are
  // open in phase 0, half in phase 1; the cycle swaps them.
  const candidates = [];
  for (const cell of maze.cells) {
    for (const d of [DIRS[1], DIRS[2]]) { // east + south: each wall once
      const n = cellAt(maze, cell.x + d.dx, cell.y + d.dy);
      if (n && cell.walls[d.wall]) candidates.push([cell, d, n]);
    }
  }
  shuffle(rng, candidates);
  const gates = [];
  for (const [cell, d, n] of candidates) {
    if (gates.length >= wanted) break;
    // Keep doors spread out: no two gates sharing a cell.
    if (Object.keys(cell.gates).length || Object.keys(n.gates).length) continue;
    const gate = {
      id: gates.length,
      phase: gates.length % 2,
      ax: cell.x, ay: cell.y, bx: n.x, by: n.y,
      dir: d.name,
    };
    cell.gates[d.wall] = gate;
    n.gates[d.opposite] = gate;
    gates.push(gate);
  }
  return gates;
}

export function generateMaze(level) {
  const rng = makeRng(level.seed);
  const maze = { cols: level.cols, rows: level.rows, cells: blankGrid(level.cols, level.rows) };
  carvePassages(rng, maze);
  braidLoops(rng, maze, 0.14);
  maze.gates = fitRotorGates(rng, maze, level.rotorGates);
  maze.start = { x: 0, y: level.rows - 1 };
  maze.core = { x: level.cols - 1, y: 0 };
  return maze;
}

// Can the automaton step from (x,y) in direction d during this rotor phase?
export function canStep(maze, x, y, d, phase) {
  const cell = cellAt(maze, x, y);
  if (!cell) return false;
  if (!cell.walls[d.wall]) return true;
  const gate = cell.gates[d.wall];
  return Boolean(gate && gate.phase === phase);
}

// Breadth-first route through the maze for one rotor phase. Used by
// click-to-walk, the compass, level validation and screenshot staging.
export function findPath(maze, from, to, phase) {
  const key = (x, y) => y * maze.cols + x;
  const prev = new Map([[key(from.x, from.y), null]]);
  const queue = [{ x: from.x, y: from.y }];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) break;
    for (const d of DIRS) {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      if (!cellAt(maze, nx, ny) || prev.has(key(nx, ny))) continue;
      if (!canStep(maze, cur.x, cur.y, d, phase)) continue;
      prev.set(key(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  if (!prev.has(key(to.x, to.y))) return null;
  const path = [];
  let cur = { x: to.x, y: to.y };
  while (cur) {
    path.unshift(cur);
    cur = prev.get(key(cur.x, cur.y));
  }
  return path;
}

export function distanceField(maze, from, phase) {
  const dist = new Map([[from.y * maze.cols + from.x, 0]]);
  const queue = [{ x: from.x, y: from.y }];
  while (queue.length) {
    const cur = queue.shift();
    const base = dist.get(cur.y * maze.cols + cur.x);
    for (const d of DIRS) {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      if (!cellAt(maze, nx, ny) || dist.has(ny * maze.cols + nx)) continue;
      if (!canStep(maze, cur.x, cur.y, d, phase)) continue;
      dist.set(ny * maze.cols + nx, base + 1);
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}
