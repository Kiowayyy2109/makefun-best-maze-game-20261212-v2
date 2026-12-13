// The living machine: run state, the rotor cycle, steam vents, gear banking
// and the clock. Rendering and input read this world; only updateWorld and
// the command functions below change it, which keeps the rules testable
// headlessly (the playtest imports this file in Node and plays full runs).

import { LEVELS, RULES } from './config.js';
import { generateMaze, canStep, findPath, distanceField, dirByName, DIRS } from './maze.js';
import { makeRng, shuffle } from './random.js';

export function createWorld() {
  return {
    screen: 'title', // title | playing | levelclear | victory | paused
    levelIndex: 0,
    level: LEVELS[0],
    maze: null,
    player: { x: 0, y: 0, px: 0, py: 0, facing: 'east', moving: null, keySpin: 0 },
    gears: [],
    gearsBanked: 0,
    vents: [],
    visited: new Set(),
    trail: [],
    phase: 0,
    phaseClock: 0,
    rotations: 0,
    rotateAnim: 0,
    time: 0,
    penalty: 0,
    steps: 0,
    compassUses: 0,
    compassUntil: -1,
    compassTarget: null,
    steamHits: 0,
    walkQueue: [],
    events: [],
    message: '',
    messageUntil: 0,
    totalTime: 0,
    totalSteps: 0,
    finishedLevels: [],
  };
}

function placeGears(world, level) {
  // Gears sit in far corners of the machine: the cells with the longest
  // walk from the start, spread apart so no two share a neighbourhood.
  const dist = distanceField(world.maze, world.maze.start, 0);
  const ranked = [...dist.entries()]
    .map(([k, d]) => ({ x: k % world.maze.cols, y: Math.floor(k / world.maze.cols), d }))
    .filter((c) => !(c.x === world.maze.core.x && c.y === world.maze.core.y))
    .sort((a, b) => b.d - a.d);
  const gears = [];
  for (const cell of ranked) {
    if (gears.length >= level.gears) break;
    if (gears.some((g) => Math.abs(g.x - cell.x) + Math.abs(g.y - cell.y) < 7)) continue;
    gears.push({ x: cell.x, y: cell.y, banked: false, spin: gears.length * 1.7 });
  }
  return gears;
}

function placeVents(world, level) {
  const rng = makeRng(level.seed ^ 0x5eed);
  const dist = distanceField(world.maze, world.maze.start, 0);
  const candidates = world.maze.cells.filter((c) => {
    const d = dist.get(c.y * world.maze.cols + c.x) || 0;
    const open = DIRS.filter((dir) => !c.walls[dir.wall]).length;
    return d > 6 && open >= 2 &&
      !(c.x === world.maze.core.x && c.y === world.maze.core.y) &&
      !world.gears.some((g) => g.x === c.x && g.y === c.y);
  });
  shuffle(rng, candidates);
  return candidates.slice(0, level.steamVents).map((c, i) => ({
    x: c.x, y: c.y, offset: (i * 2.3) % RULES.steamCycle,
  }));
}

export function markSeen(world, x, y) {
  // The chart inks the cell you stand in and the ring around it — you can
  // see one corridor in every direction, so the map fills as you explore.
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < world.maze.cols && ny < world.maze.rows) {
        world.visited.add(ny * world.maze.cols + nx);
      }
    }
  }
}

export function startLevel(world, levelIndex) {
  world.levelIndex = levelIndex;
  world.level = LEVELS[levelIndex];
  world.maze = generateMaze(world.level);
  world.gears = placeGears(world, world.level);
  world.vents = placeVents(world, world.level);
  world.gearsBanked = 0;
  world.player = {
    x: world.maze.start.x, y: world.maze.start.y,
    px: world.maze.start.x, py: world.maze.start.y,
    facing: 'east', moving: null, keySpin: 0,
  };
  world.visited = new Set();
  markSeen(world, world.player.x, world.player.y);
  world.trail = [{ x: world.player.x, y: world.player.y }];
  world.phase = 0;
  world.phaseClock = 0;
  world.rotations = 0;
  world.rotateAnim = 0;
  world.time = 0;
  world.penalty = 0;
  world.steps = 0;
  world.compassUses = 0;
  world.compassUntil = -1;
  world.steamHits = 0;
  world.walkQueue = [];
  world.screen = 'playing';
  say(world, world.level.blurb, 4.5);
  return world;
}

export function startRun(world) {
  world.totalTime = 0;
  world.totalSteps = 0;
  world.finishedLevels = [];
  return startLevel(world, 0);
}

export function say(world, text, seconds = 3) {
  world.message = text;
  world.messageUntil = world.time + seconds;
}

export function exploredPercent(world) {
  if (!world.maze) return 0;
  return Math.round((100 * world.visited.size) / (world.maze.cols * world.maze.rows));
}

export function ventErupting(world, vent) {
  const t = (world.time + vent.offset) % RULES.steamCycle;
  return t > RULES.steamCycle - RULES.steamErupt;
}

export function ventWarning(world, vent) {
  const t = (world.time + vent.offset) % RULES.steamCycle;
  return t > RULES.steamCycle - RULES.steamErupt - 0.9 && !ventErupting(world, vent);
}

export function rotationIn(world) {
  return Math.max(0, world.level.rotateEvery - world.phaseClock);
}

function emit(world, type, data = {}) {
  world.events.push({ type, ...data });
}

export function tryStep(world, dirName) {
  if (world.screen !== 'playing' || world.player.moving) return false;
  const d = dirByName(dirName);
  world.player.facing = dirName;
  if (!canStep(world.maze, world.player.x, world.player.y, d, world.phase)) {
    const cell = world.maze.cells[world.player.y * world.maze.cols + world.player.x];
    emit(world, cell.gates[d.wall] ? 'gateLocked' : 'bump');
    return false;
  }
  world.player.moving = {
    fromX: world.player.x, fromY: world.player.y,
    toX: world.player.x + d.dx, toY: world.player.y + d.dy,
    t: 0,
  };
  return true;
}

export function walkTo(world, target) {
  if (world.screen !== 'playing') return false;
  const path = findPath(world.maze, world.player, target, world.phase);
  if (!path || path.length < 2) return false;
  world.walkQueue = path.slice(1);
  return true;
}

export function consultCompass(world) {
  if (world.screen !== 'playing') return false;
  const target = compassGoal(world);
  if (!target) return false;
  world.compassUses += 1;
  world.penalty += RULES.compassCost;
  world.compassUntil = world.time + RULES.compassSeconds;
  world.compassTarget = target;
  emit(world, 'compass');
  say(world, `Compass needle lit (+${RULES.compassCost}s). Follow the amber arrow.`, 3);
  return true;
}

export function compassGoal(world) {
  const loose = world.gears.filter((g) => !g.banked);
  if (!loose.length) return { ...world.maze.core, kind: 'core' };
  let best = null, bestLen = Infinity;
  for (const gear of loose) {
    const path = findPath(world.maze, world.player, gear, world.phase);
    if (path && path.length < bestLen) { bestLen = path.length; best = gear; }
  }
  return best ? { x: best.x, y: best.y, kind: 'gear' } : null;
}

function arrive(world) {
  const p = world.player;
  p.x = p.moving.toX;
  p.y = p.moving.toY;
  p.px = p.x; p.py = p.y;
  p.moving = null;
  world.steps += 1;
  markSeen(world, p.x, p.y);
  world.trail.push({ x: p.x, y: p.y });
  if (world.trail.length > 400) world.trail.shift();

  const gear = world.gears.find((g) => !g.banked && g.x === p.x && g.y === p.y);
  if (gear) {
    gear.banked = true;
    world.gearsBanked += 1;
    emit(world, 'gear', { x: p.x, y: p.y, count: world.gearsBanked });
    say(world, world.gearsBanked >= world.level.gears
      ? 'All gears banked — the core door is powered. Reach the glowing core!'
      : `Gear banked (${world.gearsBanked}/${world.level.gears}). The core hums louder.`, 3.5);
  }

  const vent = world.vents.find((v) => v.x === p.x && v.y === p.y);
  if (vent && ventErupting(world, vent)) {
    world.steamHits += 1;
    world.penalty += RULES.steamPenalty;
    world.walkQueue = [];
    const back = world.trail[world.trail.length - 2] || world.maze.start;
    p.x = back.x; p.y = back.y; p.px = back.x; p.py = back.y;
    emit(world, 'steam', { x: vent.x, y: vent.y });
    say(world, `Steam vent! Blown back a cell (+${RULES.steamPenalty}s).`, 2.5);
    return;
  }

  if (p.x === world.maze.core.x && p.y === world.maze.core.y) {
    if (world.gearsBanked >= world.level.gears) {
      finishLevel(world);
    } else {
      emit(world, 'coreLocked');
      say(world, `The core door is dark — bank ${world.level.gears - world.gearsBanked} more gear(s) first.`, 3);
    }
  }
}

function finishLevel(world) {
  const levelTime = world.time + world.penalty;
  world.finishedLevels.push({
    name: world.level.name, time: levelTime, steps: world.steps,
    rotations: world.rotations, compassUses: world.compassUses, steamHits: world.steamHits,
  });
  world.totalTime += levelTime;
  world.totalSteps += world.steps;
  world.walkQueue = [];
  emit(world, 'levelclear');
  world.screen = world.levelIndex >= LEVELS.length - 1 ? 'victory' : 'levelclear';
}

export function gradeFor(world) {
  const t = world.totalTime;
  if (t < 150) return 'S — Master Horologist';
  if (t < 240) return 'A — Keeper of the Orrery';
  if (t < 420) return 'B — Journeyman Winder';
  return 'C — Apprentice of the Machine';
}

export function updateWorld(world, dt) {
  if (world.screen !== 'playing') return;
  world.time += dt;
  world.player.keySpin += dt * (world.player.moving ? 9 : 2.2);
  for (const gear of world.gears) gear.spin += dt * 1.4;

  // The rotor cycle: gates swap phases on the level's tick.
  world.phaseClock += dt;
  if (world.rotateAnim > 0) world.rotateAnim = Math.max(0, world.rotateAnim - dt);
  if (world.phaseClock >= world.level.rotateEvery) {
    world.phaseClock -= world.level.rotateEvery;
    world.phase = 1 - world.phase;
    world.rotations += 1;
    world.rotateAnim = RULES.rotateAnim;
    emit(world, 'rotate', { phase: world.phase });
    // A queued click-walk may now be impossible: replan or drop it.
    if (world.walkQueue.length) {
      const dest = world.walkQueue[world.walkQueue.length - 1];
      if (!walkTo(world, dest)) world.walkQueue = [];
    }
  }

  const p = world.player;
  if (!p.moving && world.walkQueue.length) {
    const next = world.walkQueue[0];
    const d = DIRS.find((dir) => p.x + dir.dx === next.x && p.y + dir.dy === next.y);
    if (d && tryStep(world, d.name)) world.walkQueue.shift();
    else world.walkQueue = [];
  }
  if (p.moving) {
    p.moving.t += dt / RULES.stepSeconds;
    const t = Math.min(1, p.moving.t);
    const ease = t * t * (3 - 2 * t);
    p.px = p.moving.fromX + (p.moving.toX - p.moving.fromX) * ease;
    p.py = p.moving.fromY + (p.moving.toY - p.moving.fromY) * ease;
    if (t >= 1) arrive(world);
  }
}

export function formatClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
