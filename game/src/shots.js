// Deterministic scenes for the screenshot set.
// ?shot=<name>&seed=<n> freezes the world in a composed moment so
// the maker's screenshots are real renders of the game itself,
// taken in a browser, never edited or composited.

import { createWorld, playerFire, addMessage } from './world.js';

export function buildShotWorld(name, seed) {
  const world = createWorld(seed || 7);
  world.started = true;
  const p = world.player;

  const place = (ship, x, y, heading, speed) => {
    ship.x = x;
    ship.y = y;
    ship.heading = heading;
    ship.speed = speed;
  };

  if (name === 'sail') {
    place(p, 620, 800, -0.45, 120);
    p.sail = 2;
    const merchant = world.ships.find((s) => s.kind === 'merchant');
    place(merchant, 845, 605, 2.2, 50);
    addMessage(world, 'The Gilded Gull is in sight — gold aboard!');
  } else if (name === 'broadside') {
    place(p, 600, 820, 0.15, 95);
    p.sail = 2;
    const enemy = world.ships.find((s) => s.kind === 'enemy');
    place(enemy, 700, 590, 2.6, 70);
    enemy.hull = 38;
    p.reloadPort = 0;
    playerFire(world, -1);
    // Step the balls a little so the volley is mid-flight.
    for (const ball of world.balls) { ball.x += ball.vx * 0.3; ball.y += ball.vy * 0.3; }
    addMessage(world, 'PORT BROADSIDE — FIRE!');
  } else if (name === 'plunder') {
    place(p, 640, 800, -0.3, 60);
    p.sail = 1;
    world.gold = 355;
    world.sunkCount = 2;
    world.loot.push({ id: 9001, kind: 'chest', x: 715, y: 700, bob: 1, value: 70 });
    world.loot.push({ id: 9002, kind: 'chest', x: 545, y: 680, bob: 2, value: 160 });
    world.loot.push({ id: 9003, kind: 'barrel', x: 770, y: 770, bob: 0, value: 12 });
    const sinking = world.ships.find((s) => s.kind === 'enemy');
    place(sinking, 880, 620, 1.2, 0);
    sinking.sinking = 1.4;
    sinking.hull = 0;
    addMessage(world, 'Strongbox hauled aboard: +70 gold!');
  } else if (name === 'storm') {
    place(p, 640, 810, -0.9, 130);
    p.sail = 2;
    p.hull = 46;
    world.storm = 8;
    world.lightning = 0.1;
    const enemy = world.ships.find((s) => s.kind === 'enemy');
    place(enemy, 460, 560, 0.7, 80);
    addMessage(world, 'A squall rolls in — hold on to your hat!');
  } else {
    // Title scene doubles as the cover when no shot is named.
    place(p, 620, 810, -0.5, 90);
    p.sail = 2;
  }
  // Keep the camera framing centred on the staged action: the
  // camera follows the player, and the scenes place her centrally.
  return world;
}

export const SHOT_NAMES = ['sail', 'broadside', 'plunder', 'storm'];
