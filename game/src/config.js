// Brinewake — shared tuning constants.
// Every number the rest of the game reads lives here so the balance
// can be changed in one place and the shot scenes stay deterministic.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2600;
export const WORLD_H = 1600;

export const SHIP = {
  length: 54,
  width: 20,
  turnRate: 1.55,          // radians per second at full rudder
  accel: 46,               // px per second^2 when sails are full
  drag: 0.55,              // water drag coefficient
  maxSpeed: 148,
  reverseMax: 26,
  hullMax: 100,
  crewMax: 24,
  gunsPerSide: 4,
  reloadSeconds: 3.4,
  cannonRange: 330,
  cannonSpeed: 430,
  cannonDamage: 9,
  ramDamage: 14,
};

export const CARGO = {
  barrelValue: 12,
  chestValue: 45,
  merchantGold: 160,
  winGold: 500,
};

export const ENEMY = {
  hullMax: 70,
  speed: 104,
  turnRate: 1.25,
  reloadSeconds: 4.6,
  cannonDamage: 6,
  aggroRange: 560,
  fireRange: 300,
  bounty: 70,
};

export const MERCHANT = {
  hullMax: 55,
  speed: 62,
  fleeRange: 340,
};

export const WIND = {
  baseSpeed: 22,
  shiftSeconds: 14,
};

export const COLORS = {
  seaDeep: '#0b3d5c',
  seaShallow: '#14607f',
  seaFoam: '#bfe8ef',
  sand: '#d9b878',
  sandDark: '#b9975a',
  palm: '#2e7d4f',
  hullWood: '#6d4423',
  hullDark: '#4a2c15',
  sailCream: '#f3e9d2',
  sailRed: '#a63a2e',
  gold: '#f2c14e',
  ink: '#10222e',
};
