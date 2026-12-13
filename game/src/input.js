// Keyboard and mouse: WASD/arrows walk cell by cell (held keys keep walking),
// clicking a corridor plans a stroll there through the current rotor phase,
// and every on-screen button is clickable. Commands are handed to main.js
// through callbacks so input never mutates the world directly.

import { cellFromPoint } from './render.js';

const KEY_DIRS = {
  ArrowUp: 'north', KeyW: 'north',
  ArrowRight: 'east', KeyD: 'east',
  ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west',
};

export function attachInput(canvas, world, actions) {
  const held = [];
  window.addEventListener('keydown', (event) => {
    const dir = KEY_DIRS[event.code];
    if (dir) {
      event.preventDefault();
      if (!held.includes(dir)) held.push(dir);
      actions.step(dir);
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') { event.preventDefault(); actions.confirm(); }
    if (event.code === 'KeyC') actions.compass();
    if (event.code === 'KeyP' || event.code === 'Escape') actions.pause();
    if (event.code === 'KeyR') actions.restart();
    if (event.code === 'KeyM') actions.mute();
  });
  window.addEventListener('keyup', (event) => {
    const dir = KEY_DIRS[event.code];
    if (!dir) return;
    const i = held.indexOf(dir);
    if (i >= 0) held.splice(i, 1);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    actions.pointer(x, y);
  });
  return {
    // Called every frame: a held direction keeps the automaton walking.
    heldDirection() {
      return held.length ? held[held.length - 1] : null;
    },
    cellAt(x, y) {
      return world.maze ? cellFromPoint(world, x, y) : null;
    },
  };
}

export function buttonAt(world, x, y) {
  for (const b of world.buttons || []) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}
