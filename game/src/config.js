// Clockwork Orrery — tuning constants and the three levels of the machine.
//
// You are a wind-up automaton loose inside a brass orrery. Each level is a
// maze of teal enamel and riveted brass. Rotor gates — brass doors set into
// dead walls — swing open and shut on a fixed cycle, so the short way through
// the machine keeps changing. Bank three loose gears to power the core door,
// mind the steam vents, and reach the glowing core against the clock.

export const VIEW = { width: 1280, height: 720 };

export const LEVELS = [
  {
    name: 'The Winding Yard',
    cols: 19, rows: 13, seed: 20261213,
    rotateEvery: 16, rotorGates: 10, steamVents: 3, gears: 3,
    blurb: 'Learn the rotor cycle. Brass doors swing every 16 seconds.',
  },
  {
    name: 'The Escapement',
    cols: 25, rows: 17, seed: 11235813,
    rotateEvery: 13, rotorGates: 16, steamVents: 6, gears: 3,
    blurb: 'A faster escapement, more steam, tighter corridors.',
  },
  {
    name: 'The Grand Orrery',
    cols: 31, rows: 21, seed: 98765431,
    rotateEvery: 11, rotorGates: 24, steamVents: 9, gears: 3,
    blurb: 'The whole machine at full tick. Three gears, one core, no mercy.',
  },
];

export const RULES = {
  stepSeconds: 0.13,      // time for the automaton to cross one cell
  compassCost: 5,         // seconds added when the compass needle is consulted
  compassSeconds: 4,      // how long the needle stays lit
  steamPenalty: 2,        // seconds added when a vent blows you back
  steamCycle: 6,          // a vent erupts for the last 1.6s of each cycle
  steamErupt: 1.6,
  rotateWarn: 2,          // seconds of warning flash before the gates swing
  rotateAnim: 0.45,       // seconds the doors take to swing
};

export const PALETTE = {
  ink: '#0b1e26',
  deepTeal: '#0e2a33',
  teal: '#14505c',
  enamel: '#1b6a72',
  floor: '#e8dcc0',
  floorDim: '#c9bb98',
  trail: '#f2c14e',
  brass: '#c9973f',
  brassLight: '#eec25e',
  brassDark: '#8a6420',
  cream: '#f6ecd4',
  amber: '#ffb340',
  ember: '#ff7a3c',
  steam: '#dff3f2',
  danger: '#ff5d47',
  good: '#7fe0a8',
};
