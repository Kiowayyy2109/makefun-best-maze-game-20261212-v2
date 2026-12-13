// Rendering the orrery: teal enamel, riveted brass walls, rotor doors that
// visibly swing, a chart that fills as you walk, and an escapement dial that
// counts down to the next rotation. Everything is drawn with canvas paths —
// no images, no fonts beyond the system stack, no network.

import { PALETTE as C, RULES, VIEW } from './config.js';
import { exploredPercent, formatClock, gradeFor, rotationIn, ventErupting, ventWarning } from './world.js';

const MAZE_BOX = { x: 28, y: 92, w: 828, h: 596 };
const PANEL = { x: 880, y: 92, w: 372, h: 596 };

export function mazeGeometry(world) {
  const cell = Math.min(MAZE_BOX.w / world.maze.cols, MAZE_BOX.h / world.maze.rows);
  const w = cell * world.maze.cols;
  const h = cell * world.maze.rows;
  return { cell, x: MAZE_BOX.x + (MAZE_BOX.w - w) / 2, y: MAZE_BOX.y + (MAZE_BOX.h - h) / 2, w, h };
}

export function cellFromPoint(world, px, py) {
  const g = mazeGeometry(world);
  const x = Math.floor((px - g.x) / g.cell);
  const y = Math.floor((py - g.y) / g.cell);
  if (x < 0 || y < 0 || x >= world.maze.cols || y >= world.maze.rows) return null;
  return { x, y };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawGearShape(ctx, cx, cy, radius, teeth, rotation, fill, hole) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.beginPath();
  const inner = radius * 0.78;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    const step = (Math.PI * 2) / teeth;
    const pts = [
      [inner, a], [radius, a + step * 0.18], [radius, a + step * 0.45], [inner, a + step * 0.63],
    ];
    for (const [r, ang] of pts) {
      const px = Math.cos(ang) * r, py = Math.sin(ang) * r;
      if (i === 0 && ang === a) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = hole;
  ctx.fill();
  ctx.restore();
}

function drawBackdrop(ctx, now) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#12333d');
  grad.addColorStop(0.55, C.deepTeal);
  grad.addColorStop(1, '#08161c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Slow decorative gears turning behind the machine.
  ctx.globalAlpha = 0.16;
  drawGearShape(ctx, 70, 60, 92, 12, now * 0.05, C.brass, C.deepTeal);
  drawGearShape(ctx, 1216, 668, 118, 14, -now * 0.04, C.brass, C.deepTeal);
  drawGearShape(ctx, 1240, 70, 58, 10, now * 0.07, C.enamel, C.deepTeal);
  drawGearShape(ctx, 40, 690, 64, 10, -now * 0.06, C.enamel, C.deepTeal);
  ctx.globalAlpha = 1;
  // Rivet specks.
  ctx.fillStyle = 'rgba(238,194,94,0.35)';
  for (let i = 0; i < 46; i++) {
    const x = (i * 173) % VIEW.width;
    const y = (i * 97) % VIEW.height;
    ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
  }
}

function chip(ctx, x, y, label, value, accent) {
  roundRect(ctx, x, y, 148, 46, 10);
  ctx.fillStyle = 'rgba(8,22,28,0.72)';
  ctx.fill();
  ctx.strokeStyle = accent || C.brassDark;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = C.brassLight;
  ctx.font = '700 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 12, y + 17);
  ctx.fillStyle = C.cream;
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.fillText(value, x + 12, y + 39);
}

function drawHeader(ctx, world) {
  ctx.textAlign = 'left';
  ctx.fillStyle = C.brassLight;
  ctx.font = '900 30px Georgia, serif';
  ctx.fillText('CLOCKWORK ORRERY', 28, 42);
  ctx.fillStyle = C.cream;
  ctx.font = '600 15px system-ui, sans-serif';
  const levelLabel = world.maze
    ? `Level ${world.levelIndex + 1} · ${world.level.name} — bank ${world.level.gears} gears, reach the core`
    : 'Bank the gears. Reach the core. Mind the swinging doors.';
  ctx.fillText(levelLabel, 30, 66);
  const total = world.time + world.penalty;
  chip(ctx, 620, 16, 'TIME', formatClock(total), C.brass);
  chip(ctx, 780, 16, 'STEPS', String(world.steps));
  chip(ctx, 940, 16, 'GEARS', `${world.gearsBanked} / ${world.level.gears}`, world.gearsBanked >= world.level.gears ? C.good : C.brassDark);
  chip(ctx, 1100, 16, 'CHART', `${exploredPercent(world)}%`);
}

function drawFloorAndTrail(ctx, world, g) {
  const { maze } = world;
  for (const cell of maze.cells) {
    const x = g.x + cell.x * g.cell;
    const y = g.y + cell.y * g.cell;
    const seen = world.visited.has(cell.y * maze.cols + cell.x);
    // Deep enamel floor so the brass walls and amber trail pop at thumbnail size.
    ctx.fillStyle = (cell.x + cell.y) % 2 ? '#1d5f66' : '#17505a';
    if (!seen) ctx.fillStyle = (cell.x + cell.y) % 2 ? '#143f47' : '#11363e';
    ctx.fillRect(x, y, g.cell + 0.5, g.cell + 0.5);
    if (seen) {
      ctx.fillStyle = 'rgba(242,193,78,0.34)';
      ctx.fillRect(x + 1, y + 1, g.cell - 2, g.cell - 2);
    }
  }
  // The brass thread of where the automaton has actually walked.
  if (world.trail.length > 1) {
    ctx.beginPath();
    world.trail.forEach((t, i) => {
      const px = g.x + (t.x + 0.5) * g.cell;
      const py = g.y + (t.y + 0.5) * g.cell;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = 'rgba(255,214,120,0.75)';
    ctx.lineWidth = Math.max(2, g.cell * 0.14);
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function wallSegment(ctx, g, cell, wall) {
  const x = g.x + cell.x * g.cell;
  const y = g.y + cell.y * g.cell;
  const s = g.cell;
  ctx.beginPath();
  if (wall === 'n') { ctx.moveTo(x, y); ctx.lineTo(x + s, y); }
  if (wall === 's') { ctx.moveTo(x, y + s); ctx.lineTo(x + s, y + s); }
  if (wall === 'w') { ctx.moveTo(x, y); ctx.lineTo(x, y + s); }
  if (wall === 'e') { ctx.moveTo(x + s, y); ctx.lineTo(x + s, y + s); }
}

function drawWalls(ctx, world, g) {
  const { maze } = world;
  ctx.lineCap = 'square';
  for (const pass of [
    { width: Math.max(5, g.cell * 0.24), color: '#5d4517' },
    { width: Math.max(3.4, g.cell * 0.16), color: C.brass },
    { width: Math.max(1.4, g.cell * 0.06), color: C.brassLight },
  ]) {
    ctx.strokeStyle = pass.color;
    ctx.lineWidth = pass.width;
    for (const cell of maze.cells) {
      for (const wall of ['n', 'e', 's', 'w']) {
        if (!cell.walls[wall] || cell.gates[wall]) continue;
        wallSegment(ctx, g, cell, wall);
        ctx.stroke();
      }
    }
  }
  // Rivets at wall junctions.
  ctx.fillStyle = C.brassDark;
  const r = Math.max(1.6, g.cell * 0.07);
  for (let y = 0; y <= maze.rows; y += 2) {
    for (let x = 0; x <= maze.cols; x += 2) {
      ctx.beginPath();
      ctx.arc(g.x + x * g.cell, g.y + y * g.cell, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRotorGates(ctx, world, g, now) {
  const warn = rotationIn(world) <= RULES.rotateWarn && world.screen === 'playing';
  const swing = world.rotateAnim > 0 ? 1 - world.rotateAnim / RULES.rotateAnim : 1;
  for (const gate of world.maze.gates) {
    const open = gate.phase === world.phase;
    const mx = g.x + ((gate.ax + gate.bx) / 2 + 0.5) * g.cell;
    const my = g.y + ((gate.ay + gate.by) / 2 + 0.5) * g.cell;
    const vertical = gate.ax !== gate.bx; // door plane runs north-south
    const half = g.cell * 0.5;
    ctx.save();
    ctx.translate(mx, my);
    if (!vertical) ctx.rotate(Math.PI / 2);
    if (open) {
      // Glowing doorway with the door swung flat against the wall.
      const glow = ctx.createLinearGradient(-6, 0, 6, 0);
      glow.addColorStop(0, 'rgba(127,224,168,0)');
      glow.addColorStop(0.5, 'rgba(127,224,168,0.75)');
      glow.addColorStop(1, 'rgba(127,224,168,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(-7, -half, 14, g.cell);
      ctx.fillStyle = C.brass;
      ctx.fillRect(-3, -half, 6, g.cell * 0.16 * swing + 2);
      ctx.fillRect(-3, half - g.cell * 0.16 * swing - 2, 6, g.cell * 0.16 * swing + 2);
    } else {
      // Closed brass door with a gear boss; flashes amber before swinging.
      const flash = warn && Math.floor(now * 6) % 2 === 0;
      ctx.fillStyle = flash ? C.ember : '#7a5a1e';
      ctx.fillRect(-g.cell * 0.13, -half, g.cell * 0.26, g.cell);
      ctx.strokeStyle = flash ? '#ffd9a8' : C.brassLight;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-g.cell * 0.13, -half, g.cell * 0.26, g.cell);
      drawGearShape(ctx, 0, 0, g.cell * 0.21, 8, now * (warn ? 3.2 : 0.7), flash ? '#ffe1b0' : C.brassLight, '#7a5a1e');
    }
    ctx.restore();
  }
}

function drawVents(ctx, world, g, now) {
  for (const vent of world.vents) {
    const cx = g.x + (vent.x + 0.5) * g.cell;
    const cy = g.y + (vent.y + 0.5) * g.cell;
    const r = g.cell * 0.3;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#4a3a20'; ctx.fill();
    ctx.strokeStyle = C.brass; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = '#2c2110'; ctx.lineWidth = Math.max(1.4, g.cell * 0.06);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.7, cy + i * r * 0.45);
      ctx.lineTo(cx + r * 0.7, cy + i * r * 0.45);
      ctx.stroke();
    }
    const erupting = ventErupting(world, vent);
    const warning = ventWarning(world, vent);
    if (erupting || warning) {
      const puffs = erupting ? 7 : 3;
      for (let i = 0; i < puffs; i++) {
        const t = ((now * 1.6 + i * 0.37 + vent.offset) % 1);
        const px = cx + Math.sin(i * 2.4 + now * 3) * g.cell * 0.14;
        const py = cy - t * g.cell * (erupting ? 0.85 : 0.4);
        ctx.beginPath();
        ctx.arc(px, py, g.cell * (0.1 + t * 0.2), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(223,243,242,${(erupting ? 0.75 : 0.45) * (1 - t)})`;
        ctx.fill();
      }
      if (erupting) {
        ctx.fillStyle = C.danger;
        ctx.font = `900 ${Math.max(11, g.cell * 0.5)}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('!', cx, cy - g.cell * 0.62);
      }
    }
  }
}

function drawGearsAndCore(ctx, world, g, now) {
  for (const gear of world.gears) {
    if (gear.banked) continue;
    const cx = g.x + (gear.x + 0.5) * g.cell;
    const cy = g.y + (gear.y + 0.5) * g.cell + Math.sin(now * 2.4 + gear.spin) * g.cell * 0.05;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, g.cell * 0.62);
    glow.addColorStop(0, 'rgba(255,179,64,0.55)');
    glow.addColorStop(1, 'rgba(255,179,64,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - g.cell * 0.62, cy - g.cell * 0.62, g.cell * 1.24, g.cell * 1.24);
    drawGearShape(ctx, cx, cy, g.cell * 0.36, 9, gear.spin, C.brassLight, C.deepTeal);
    drawGearShape(ctx, cx, cy, g.cell * 0.2, 7, -gear.spin * 1.4, C.brass, C.cream);
  }
  // The core: concentric rings, dark sockets until every gear is banked.
  const core = world.maze.core;
  const cx = g.x + (core.x + 0.5) * g.cell;
  const cy = g.y + (core.y + 0.5) * g.cell;
  const powered = world.gearsBanked >= world.level.gears;
  const pulse = 0.5 + 0.5 * Math.sin(now * 3.2);
  if (powered) {
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, g.cell * 1.15);
    glow.addColorStop(0, `rgba(255,179,64,${0.65 + pulse * 0.3})`);
    glow.addColorStop(1, 'rgba(255,179,64,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - g.cell * 1.15, cy - g.cell * 1.15, g.cell * 2.3, g.cell * 2.3);
  }
  drawGearShape(ctx, cx, cy, g.cell * 0.46, 12, now * 0.5, powered ? C.brassLight : '#6d5a33', C.deepTeal);
  ctx.beginPath(); ctx.arc(cx, cy, g.cell * 0.27, 0, Math.PI * 2);
  ctx.fillStyle = powered ? C.amber : '#274b53'; ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy, g.cell * (0.13 + (powered ? pulse * 0.05 : 0)), 0, Math.PI * 2);
  ctx.fillStyle = powered ? '#fff3d6' : '#3d6a72'; ctx.fill();
  // Gear sockets around the core show progress at a glance.
  for (let i = 0; i < world.level.gears; i++) {
    const a = -Math.PI / 2 + (i / world.level.gears) * Math.PI * 2;
    const sx = cx + Math.cos(a) * g.cell * 0.62;
    const sy = cy + Math.sin(a) * g.cell * 0.62;
    ctx.beginPath(); ctx.arc(sx, sy, g.cell * 0.11, 0, Math.PI * 2);
    ctx.fillStyle = i < world.gearsBanked ? C.amber : 'rgba(20,50,58,0.85)';
    ctx.fill();
    ctx.strokeStyle = C.brass; ctx.lineWidth = 1.4; ctx.stroke();
  }
  ctx.fillStyle = powered ? '#ffe9b0' : C.cream;
  ctx.font = `900 ${Math.max(10, g.cell * 0.34)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  // The core sits in the top-right corner: label it to its left, inside the board.
  ctx.fillText('CORE', cx - g.cell * 0.95, cy + g.cell * 0.12);
  // Start marker.
  const sx = g.x + (world.maze.start.x + 0.5) * g.cell;
  const sy = g.y + (world.maze.start.y + 0.5) * g.cell;
  ctx.fillStyle = C.enamel;
  ctx.beginPath();
  ctx.moveTo(sx - g.cell * 0.22, sy + g.cell * 0.3);
  ctx.lineTo(sx - g.cell * 0.22, sy - g.cell * 0.34);
  ctx.lineTo(sx + g.cell * 0.3, sy - g.cell * 0.18);
  ctx.lineTo(sx - g.cell * 0.22, sy - g.cell * 0.02);
  ctx.closePath(); ctx.fill();
}

function drawAutomaton(ctx, world, g, now) {
  const p = world.player;
  const cx = g.x + (p.px + 0.5) * g.cell;
  const cy = g.y + (p.py + 0.5) * g.cell;
  const r = g.cell * 0.34;
  const bob = p.moving ? Math.sin(now * 22) * g.cell * 0.03 : Math.sin(now * 3) * g.cell * 0.015;
  // Shadow + wind-up key behind the body.
  ctx.beginPath(); ctx.ellipse(cx, cy + r * 0.92, r * 0.85, r * 0.3, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(11,30,38,0.35)'; ctx.fill();
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.rotate(p.keySpin);
  ctx.strokeStyle = C.brassDark;
  ctx.lineWidth = Math.max(2.4, g.cell * 0.09);
  ctx.beginPath();
  ctx.moveTo(-r * 1.25, 0); ctx.lineTo(r * 1.25, 0);
  ctx.stroke();
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * r * 1.32, 0, r * 0.3, r * 0.44, 0, 0, Math.PI * 2);
    ctx.strokeStyle = C.brass;
    ctx.stroke();
  }
  ctx.restore();
  // Brass body with enamel belly plate.
  const body = ctx.createRadialGradient(cx - r * 0.35, cy + bob - r * 0.4, r * 0.2, cx, cy + bob, r * 1.15);
  body.addColorStop(0, '#ffe9b0');
  body.addColorStop(0.55, C.brassLight);
  body.addColorStop(1, C.brassDark);
  ctx.beginPath(); ctx.arc(cx, cy + bob, r, 0, Math.PI * 2);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = '#5d4517'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy + bob + r * 0.34, r * 0.52, 0, Math.PI * 2);
  ctx.fillStyle = C.enamel; ctx.fill();
  drawGearShape(ctx, cx, cy + bob + r * 0.34, r * 0.34, 8, -p.keySpin * 0.8, C.brassLight, C.enamel);
  // One big curious eye, looking the way it walks.
  const look = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] }[p.facing] || [1, 0];
  const ex = cx + look[0] * r * 0.3;
  const ey = cy + bob - r * 0.34 + look[1] * r * 0.18;
  ctx.beginPath(); ctx.arc(ex, ey, r * 0.34, 0, Math.PI * 2);
  ctx.fillStyle = '#fff8e6'; ctx.fill();
  ctx.strokeStyle = '#5d4517'; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.beginPath(); ctx.arc(ex + look[0] * r * 0.13, ey + look[1] * r * 0.13, r * 0.17, 0, Math.PI * 2);
  ctx.fillStyle = C.ink; ctx.fill();
  ctx.beginPath(); ctx.arc(ex + look[0] * r * 0.2 - r * 0.05, ey + look[1] * r * 0.2 - r * 0.06, r * 0.06, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff'; ctx.fill();

  // Compass needle: an amber arrow hovering over the automaton.
  if (world.compassTarget && world.time < world.compassUntil) {
    const t = world.compassTarget;
    const ang = Math.atan2(t.y - p.py, t.x - p.px);
    const ax = cx + Math.cos(ang) * g.cell * 0.85;
    const ay = cy - g.cell * 0.72 + Math.sin(ang) * g.cell * 0.3;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(g.cell * 0.34, 0);
    ctx.lineTo(-g.cell * 0.2, -g.cell * 0.18);
    ctx.lineTo(-g.cell * 0.08, 0);
    ctx.lineTo(-g.cell * 0.2, g.cell * 0.18);
    ctx.closePath();
    ctx.fillStyle = C.amber;
    ctx.fill();
    ctx.strokeStyle = '#7a4d00'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.restore();
  }
}

function drawDial(ctx, world, cx, cy, radius, now) {
  const frac = world.level.rotateEvery ? world.phaseClock / world.level.rotateEvery : 0;
  const warn = rotationIn(world) <= RULES.rotateWarn && world.screen === 'playing';
  ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#0a2129'; ctx.fill();
  ctx.strokeStyle = warn && Math.floor(now * 6) % 2 ? C.ember : C.brass;
  ctx.lineWidth = 3; ctx.stroke();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * radius * 0.84, cy + Math.sin(a) * radius * 0.84);
    ctx.lineTo(cx + Math.cos(a) * radius * 0.95, cy + Math.sin(a) * radius * 0.95);
    ctx.strokeStyle = C.brassLight; ctx.lineWidth = 2; ctx.stroke();
  }
  // Phase halves: A doors vs B doors.
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.72, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.strokeStyle = world.phase === 0 ? C.good : C.amber;
  ctx.lineWidth = 7; ctx.stroke();
  const needle = -Math.PI / 2 + frac * Math.PI * 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needle) * radius * 0.8, cy + Math.sin(needle) * radius * 0.8);
  ctx.strokeStyle = C.cream; ctx.lineWidth = 3; ctx.stroke();
  drawGearShape(ctx, cx, cy, radius * 0.2, 8, now * 1.2, C.brassLight, '#0a2129');
  ctx.fillStyle = C.cream;
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(world.phase === 0 ? 'A DOORS OPEN' : 'B DOORS OPEN', cx, cy + radius + 20);
  ctx.fillStyle = warn ? C.ember : C.brassLight;
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.fillText(`GATES SWING ${Math.ceil(rotationIn(world))}s`, cx, cy + radius + 42);
}

function drawChart(ctx, world, x, y, w, h) {
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = '#0a2129'; ctx.fill();
  ctx.strokeStyle = C.brassDark; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = C.brassLight;
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`CHART — ${exploredPercent(world)}% INKED`, x + 12, y + 20);
  const cell = Math.min((w - 24) / world.maze.cols, (h - 40) / world.maze.rows);
  const ox = x + (w - cell * world.maze.cols) / 2;
  const oy = y + 28 + (h - 40 - cell * world.maze.rows) / 2;
  for (const c of world.maze.cells) {
    const seen = world.visited.has(c.y * world.maze.cols + c.x);
    ctx.fillStyle = seen ? C.trail : 'rgba(27,106,114,0.5)';
    ctx.fillRect(ox + c.x * cell + 0.5, oy + c.y * cell + 0.5, cell - 1, cell - 1);
  }
  for (const gear of world.gears) {
    if (gear.banked) continue;
    ctx.beginPath();
    ctx.arc(ox + (gear.x + 0.5) * cell, oy + (gear.y + 0.5) * cell, Math.max(2.4, cell * 0.34), 0, Math.PI * 2);
    ctx.fillStyle = C.amber; ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(ox + (world.maze.core.x + 0.5) * cell, oy + (world.maze.core.y + 0.5) * cell, Math.max(3, cell * 0.42), 0, Math.PI * 2);
  ctx.fillStyle = world.gearsBanked >= world.level.gears ? '#fff3d6' : C.ember; ctx.fill();
  ctx.beginPath();
  ctx.arc(ox + (world.player.px + 0.5) * cell, oy + (world.player.py + 0.5) * cell, Math.max(3, cell * 0.4), 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.strokeStyle = C.ink; ctx.lineWidth = 1.4; ctx.stroke();
}

function button(ctx, world, id, x, y, w, label, accent) {
  roundRect(ctx, x, y, w, 42, 10);
  ctx.fillStyle = accent ? C.brass : 'rgba(8,22,28,0.8)';
  ctx.fill();
  ctx.strokeStyle = C.brassLight; ctx.lineWidth = 1.6; ctx.stroke();
  ctx.fillStyle = accent ? C.ink : C.cream;
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + 27);
  world.buttons.push({ id, x, y, w, h: 42 });
}

function drawPanel(ctx, world, now) {
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 16);
  ctx.fillStyle = 'rgba(10,33,41,0.88)'; ctx.fill();
  ctx.strokeStyle = C.brassDark; ctx.lineWidth = 2; ctx.stroke();
  drawDial(ctx, world, PANEL.x + 92, PANEL.y + 92, 62, now);
  // Objective + live counters beside the dial.
  ctx.textAlign = 'left';
  ctx.fillStyle = C.brassLight;
  ctx.font = '900 16px Georgia, serif';
  ctx.fillText('THE COMMISSION', PANEL.x + 176, PANEL.y + 42);
  ctx.fillStyle = C.cream;
  ctx.font = '600 14.5px system-ui, sans-serif';
  const lines = [
    `Bank ${world.level.gears} loose gears`,
    'to power the core door,',
    'then reach the CORE.',
    '',
    `Rotations: ${world.rotations}`,
    `Compass uses: ${world.compassUses}`,
    `Steam hits: ${world.steamHits}`,
    `Penalty: +${world.penalty}s`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, PANEL.x + 176, PANEL.y + 68 + i * 20));
  drawChart(ctx, world, PANEL.x + 16, PANEL.y + 236, PANEL.w - 32, 168);
  // Message ribbon.
  roundRect(ctx, PANEL.x + 16, PANEL.y + 416, PANEL.w - 32, 58, 10);
  ctx.fillStyle = 'rgba(246,236,212,0.96)'; ctx.fill();
  ctx.fillStyle = C.ink;
  ctx.font = '700 14.5px system-ui, sans-serif';
  const msg = world.time < world.messageUntil ? world.message : 'WASD / arrows to walk · click a corridor to stroll there.';
  wrapText(ctx, msg, PANEL.x + 28, PANEL.y + 440, PANEL.w - 56, 19, 2);
  button(ctx, world, 'compass', PANEL.x + 16, PANEL.y + 486, 168, `Compass (C) +${RULES.compassCost}s`, true);
  button(ctx, world, 'pause', PANEL.x + 196, PANEL.y + 486, 160, world.screen === 'paused' ? 'Resume (P)' : 'Pause (P)');
  button(ctx, world, 'restart', PANEL.x + 16, PANEL.y + 538, 168, 'Restart level (R)');
  button(ctx, world, 'mute', PANEL.x + 196, PANEL.y + 538, 160, world.muted ? 'Sound: off (M)' : 'Sound: on (M)');
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(' ');
  let line = '';
  let drawn = 0;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + drawn * lineHeight);
      drawn += 1;
      line = word;
      if (drawn >= maxLines) return;
    } else line = trial;
  }
  if (line && drawn < maxLines) ctx.fillText(line, x, y + drawn * lineHeight);
}

function overlayPanel(ctx, title, subtitle) {
  ctx.fillStyle = 'rgba(5,16,21,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  roundRect(ctx, 330, 120, 620, 480, 22);
  ctx.fillStyle = 'rgba(10,33,41,0.97)'; ctx.fill();
  ctx.strokeStyle = C.brass; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = C.brassLight;
  ctx.font = '900 44px Georgia, serif';
  ctx.fillText(title, 640, 196);
  ctx.fillStyle = C.cream;
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText(subtitle, 640, 228);
}

function drawOverlays(ctx, world, now) {
  if (world.screen === 'playing') return;
  if (world.screen === 'title') {
    overlayPanel(ctx, 'CLOCKWORK ORRERY', 'A maze that re-winds itself while you walk it');
    drawGearShape(ctx, 640, 292, 40, 12, now * 0.8, C.brassLight, '#0a2129');
    ctx.fillStyle = C.cream;
    ctx.font = '600 17px system-ui, sans-serif';
    const lines = [
      'You are a wind-up automaton loose in a brass orrery.',
      'Rotor gates swing open and shut on a ticking cycle —',
      'the short way through keeps changing. Bank 3 gears',
      'per level to power the core door, dodge the steam',
      'vents, ink the whole chart, and beat the clock.',
      '',
      'WASD / arrows walk · click a corridor to stroll',
      'C compass (+5s) · P pause · R restart · M mute',
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, 362 + i * 26));
    button(ctx, world, 'start', 490, 516, 300, 'Wind me up — Start (Enter)', true);
  } else if (world.screen === 'levelclear') {
    const done = world.finishedLevels[world.finishedLevels.length - 1];
    overlayPanel(ctx, 'LEVEL WOUND DOWN', `${done.name} complete`);
    ctx.fillStyle = C.cream;
    ctx.font = '700 20px system-ui, sans-serif';
    const lines = [
      `Time ${formatClock(done.time)}   ·   Steps ${done.steps}`,
      `Rotations survived ${done.rotations}   ·   Steam hits ${done.steamHits}`,
      `Compass consults ${done.compassUses}`,
      '',
      `Next: ${world.level.name === done.name ? '' : ''}the machine ticks faster…`,
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, 320 + i * 36));
    button(ctx, world, 'next', 490, 516, 300, 'Next level (Enter)', true);
  } else if (world.screen === 'victory') {
    overlayPanel(ctx, 'THE ORRERY SINGS', 'All three levels wound, banked and escaped');
    drawGearShape(ctx, 560, 292, 34, 12, now * 1.1, C.brassLight, '#0a2129');
    drawGearShape(ctx, 640, 292, 44, 14, -now * 0.9, C.amber, '#0a2129');
    drawGearShape(ctx, 720, 292, 34, 12, now * 1.1, C.brassLight, '#0a2129');
    ctx.fillStyle = C.cream;
    ctx.font = '700 20px system-ui, sans-serif';
    const lines = [
      `Total time ${formatClock(world.totalTime)}   ·   Total steps ${world.totalSteps}`,
      ...world.finishedLevels.map((l) => `${l.name}: ${formatClock(l.time)} · ${l.steps} steps · ${l.rotations} rotations`),
      '',
      `Grade: ${gradeFor(world)}`,
    ];
    lines.forEach((line, i) => ctx.fillText(line, 640, 356 + i * 30));
    button(ctx, world, 'again', 490, 538, 300, 'Wind again (Enter)', true);
  } else if (world.screen === 'paused') {
    overlayPanel(ctx, 'PAUSED', 'The escapement holds its breath');
    button(ctx, world, 'resume', 490, 380, 300, 'Resume (P)', true);
    button(ctx, world, 'restart', 490, 440, 300, 'Restart level (R)');
  }
}

export function drawGame(ctx, world, now) {
  world.buttons = [];
  drawBackdrop(ctx, now);
  if (!world.maze) return;
  drawHeader(ctx, world);
  const g = mazeGeometry(world);
  // Brass frame around the maze board.
  roundRect(ctx, MAZE_BOX.x - 6, MAZE_BOX.y - 6, MAZE_BOX.w + 12, MAZE_BOX.h + 12, 16);
  ctx.fillStyle = '#0a2129'; ctx.fill();
  ctx.strokeStyle = C.brass; ctx.lineWidth = 3; ctx.stroke();
  ctx.save();
  roundRect(ctx, g.x - 4, g.y - 4, g.w + 8, g.h + 8, 8);
  ctx.clip();
  drawFloorAndTrail(ctx, world, g);
  drawVents(ctx, world, g, now);
  drawGearsAndCore(ctx, world, g, now);
  drawWalls(ctx, world, g);
  drawRotorGates(ctx, world, g, now);
  drawAutomaton(ctx, world, g, now);
  ctx.restore();
  drawPanel(ctx, world, now);
  drawOverlays(ctx, world, now);
}
