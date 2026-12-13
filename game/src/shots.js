// Screenshot staging: ?shot=cover|escapement|orrery|victory plays the real
// rules with a BFS autopilot to a photogenic mid-run moment — gears banked,
// chart partly inked, gates mid-cycle — then freezes the clock so headless
// Chrome renders exactly that frame. No staging, no shot: these are renders
// of the game's own code, never composited.

import { startLevel, startRun, updateWorld, consultCompass } from './world.js';
import { findPath } from './maze.js';

function walkAutopilot(world, target, maxSteps) {
  let taken = 0;
  while (taken < maxSteps && world.screen === 'playing') {
    const path = findPath(world.maze, world.player, target, world.phase);
    if (!path || path.length < 2) break;
    world.walkQueue = path.slice(1, 2);
    // Advance simulated time until the single step lands.
    let guard = 0;
    while ((world.player.moving || world.walkQueue.length) && guard < 60) {
      updateWorld(world, 1 / 30);
      guard += 1;
    }
    taken += 1;
    if (world.player.x === target.x && world.player.y === target.y) break;
  }
  return taken;
}

function nearestLooseGear(world) {
  let best = null, bestLen = Infinity;
  for (const gear of world.gears) {
    if (gear.banked) continue;
    const path = findPath(world.maze, world.player, gear, world.phase);
    if (path && path.length < bestLen) { bestLen = path.length; best = gear; }
  }
  return best;
}

function playLevel(world, gearsToBank, extraSteps) {
  for (let i = 0; i < gearsToBank; i++) {
    const gear = nearestLooseGear(world);
    if (!gear) break;
    walkAutopilot(world, gear, 400);
  }
  const next = nearestLooseGear(world) || world.maze.core;
  walkAutopilot(world, next, extraSteps);
}

export function stageShot(world, name) {
  if (name === 'cover') {
    startRun(world);
    playLevel(world, 2, 9);
    consultCompass(world);
    world.phaseClock = world.level.rotateEvery - 6.5;
    world.message = 'Two gears banked. The compass needle points to the third — gates swing in 7s.';
    world.messageUntil = world.time + 30;
    world.compassUntil = world.time + 30;
  } else if (name === 'escapement') {
    startRun(world);
    startLevel(world, 1);
    playLevel(world, 1, 14);
    world.phaseClock = world.level.rotateEvery - 1.4; // warning flash armed
    world.message = 'The Escapement: closed doors flash amber before they swing. Steam vents hiss first.';
    world.messageUntil = world.time + 30;
  } else if (name === 'orrery') {
    startRun(world);
    startLevel(world, 2);
    playLevel(world, 2, 6);
    world.phaseClock = world.level.rotateEvery * 0.45;
    world.message = 'The Grand Orrery at full tick — gears banked, core in reach.';
    world.messageUntil = world.time + 30;
  } else if (name === 'victory') {
    startRun(world);
    for (let level = 0; level < 3; level++) {
      playLevel(world, 3, 0);
      walkAutopilot(world, world.maze.core, 500);
      if (world.screen === 'levelclear') startLevel(world, level + 1);
    }
  } else {
    return false;
  }
  world.frozen = true;
  return true;
}
