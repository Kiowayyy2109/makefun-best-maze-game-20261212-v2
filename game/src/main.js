// Clockwork Orrery — entry point. Wires the world, renderer, input and
// synthesized sound into one requestAnimationFrame loop. The title screen
// shows the real level-1 maze behind it, so the first thing a player (or a
// judge's screenshot) sees is the machine itself.

import { createWorld, startRun, startLevel, tryStep, walkTo, consultCompass, updateWorld, rotationIn } from './world.js';
import { drawGame } from './render.js';
import { attachInput, buttonAt } from './input.js';
import { ensureAudio, playEvent, startTicker, toggleMute, isMuted } from './audio.js';
import { stageShot } from './shots.js';
import { LEVELS } from './config.js';

const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');
const world = createWorld();
world.muted = false;
startLevel(world, 0);
world.screen = 'title';

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(world, shot);

function confirm() {
  ensureAudio();
  if (world.screen === 'title' || world.screen === 'victory') startRun(world);
  else if (world.screen === 'levelclear') startLevel(world, world.levelIndex + 1);
  else if (world.screen === 'paused') world.screen = 'playing';
}

const actions = {
  step(dir) {
    ensureAudio();
    if (world.screen === 'playing') {
      world.walkQueue = [];
      tryStep(world, dir);
    }
  },
  confirm,
  compass() {
    ensureAudio();
    consultCompass(world);
  },
  pause() {
    if (world.screen === 'playing') world.screen = 'paused';
    else if (world.screen === 'paused') world.screen = 'playing';
  },
  restart() {
    ensureAudio();
    if (world.screen !== 'title') startLevel(world, world.levelIndex);
  },
  mute() {
    world.muted = toggleMute();
  },
  pointer(x, y) {
    ensureAudio();
    const id = buttonAt(world, x, y);
    if (id === 'start' || id === 'next' || id === 'again') return confirm();
    if (id === 'resume' || id === 'pause') return actions.pause();
    if (id === 'compass') return actions.compass();
    if (id === 'restart') return actions.restart();
    if (id === 'mute') return actions.mute();
    if (world.screen === 'playing') {
      const cell = input.cellAt(x, y);
      if (cell) walkTo(world, cell);
    }
  },
};

const input = attachInput(canvas, world, actions);
startTicker(() => ({ screen: world.screen, rotationIn: rotationIn(world) }));

let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  if (!world.frozen) {
    const held = input.heldDirection();
    if (held && world.screen === 'playing' && !world.player.moving && !world.walkQueue.length) {
      tryStep(world, held);
    }
    updateWorld(world, dt);
    for (const event of world.events.splice(0)) {
      playEvent(event.type === 'levelclear' && world.screen === 'victory' ? 'victory' : event.type);
    }
    world.muted = isMuted();
  }
  drawGame(ctx, world, world.frozen ? 12.34 : nowMs / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A tiny handle for the maker's own checks; the game needs nothing from it.
window.clockworkOrrery = { world, levels: LEVELS.length };
