// Brinewake world simulation.
// Ships, cannonballs, floating loot, islands and weather all live
// here as plain data; render.js only draws what this file updates.

import { SHIP, ENEMY, MERCHANT, CARGO, WIND, WORLD_W, WORLD_H } from './config.js';
import { mulberry32, randRange, clamp, angleWrap, dist2 } from './random.js';
import { sfx } from './audio.js';

let nextId = 1;

function makeShip(kind, x, y, heading) {
  const isPlayer = kind === 'player';
  const isEnemy = kind === 'enemy';
  return {
    id: nextId++,
    kind,
    x, y,
    heading,
    speed: 0,
    hull: isPlayer ? SHIP.hullMax : isEnemy ? ENEMY.hullMax : MERCHANT.hullMax,
    hullMax: isPlayer ? SHIP.hullMax : isEnemy ? ENEMY.hullMax : MERCHANT.hullMax,
    crew: isPlayer ? SHIP.crewMax : isEnemy ? 14 : 8,
    sail: isPlayer ? 2 : 1,        // 0 furled, 1 half, 2 full
    reloadPort: 0,
    reloadStar: 0,
    rudder: 0,
    sinking: 0,                    // >0 while the sink animation runs
    flash: 0,
    aiTimer: randRange(Math.random, 0, 1),
    aiState: isEnemy ? 'patrol' : 'sail',
    waypoint: null,
    gold: kind === 'merchant' ? CARGO.merchantGold : 0,
    name: '',
  };
}

function makeIslands(rng) {
  const islands = [];
  const spots = [
    [420, 320], [1180, 240], [1980, 420], [700, 1080],
    [1500, 900], [2250, 1180], [1080, 620], [380, 1320],
  ];
  for (const [sx, sy] of spots) {
    const blobs = [];
    const count = 3 + Math.floor(rng() * 3);
    for (let i = 0; i < count; i++) {
      blobs.push({
        dx: randRange(rng, -70, 70),
        dy: randRange(rng, -46, 46),
        r: randRange(rng, 42, 86),
      });
    }
    const palms = [];
    const palmCount = 2 + Math.floor(rng() * 4);
    for (let i = 0; i < palmCount; i++) {
      palms.push({ dx: randRange(rng, -60, 60), dy: randRange(rng, -36, 36), lean: randRange(rng, -0.4, 0.4) });
    }
    islands.push({ x: sx, y: sy, blobs, palms, radius: 118 });
  }
  return islands;
}

export function createWorld(seed) {
  const rng = mulberry32(seed);
  nextId = 1;
  const player = makeShip('player', 300, 820, -0.5);
  player.name = 'Brinewake';
  const world = {
    seed,
    rng,
    time: 0,
    player,
    ships: [player],
    balls: [],
    loot: [],
    particles: [],
    messages: [],
    islands: makeIslands(rng),
    gold: 0,
    sunkCount: 0,
    windAngle: randRange(rng, 0, Math.PI * 2),
    windSpeed: WIND.baseSpeed,
    windTimer: WIND.shiftSeconds,
    storm: 0,               // seconds of storm left, 0 = calm
    stormTimer: randRange(rng, 26, 40),
    lightning: 0,
    over: false,
    won: false,
    started: false,
  };
  // Enemy corsairs on patrol.
  const enemySpots = [[1500, 360], [2050, 760], [900, 1250], [2300, 1300]];
  for (const [x, y] of enemySpots) {
    const e = makeShip('enemy', x, y, randRange(rng, 0, Math.PI * 2));
    e.name = 'Salt Reaver';
    world.ships.push(e);
  }
  // Merchant brig carrying the gold that wins the game.
  const m = makeShip('merchant', 1750, 1050, 2.4);
  m.name = 'Gilded Gull';
  world.ships.push(m);
  // A few floating barrels to teach looting early.
  for (let i = 0; i < 6; i++) {
    world.loot.push({
      id: nextId++, kind: 'barrel',
      x: randRange(rng, 380, 900), y: randRange(rng, 600, 1050),
      bob: randRange(rng, 0, Math.PI * 2), value: CARGO.barrelValue,
    });
  }
  return world;
}

export function addMessage(world, text, seconds = 3.2) {
  world.messages.push({ text, until: world.time + seconds });
  if (world.messages.length > 3) world.messages.shift();
}

function spawnParticles(world, x, y, kind, count) {
  for (let i = 0; i < count; i++) {
    const a = world.rng() * Math.PI * 2;
    const sp = randRange(world.rng, 18, kind === 'splash' ? 60 : 110);
    world.particles.push({
      x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'smoke' ? 26 : 0),
      life: randRange(world.rng, 0.35, kind === 'smoke' ? 1.4 : 0.8),
      age: 0, kind,
      size: randRange(world.rng, 2, kind === 'smoke' ? 9 : 5),
    });
  }
}

function fireBroadside(world, ship, side) {
  // side: -1 port (left), +1 starboard (right)
  const reloadKey = side < 0 ? 'reloadPort' : 'reloadStar';
  if (ship[reloadKey] > 0 || ship.sinking > 0) return false;
  const isPlayer = ship.kind === 'player';
  ship[reloadKey] = isPlayer ? SHIP.reloadSeconds : ENEMY.reloadSeconds;
  const guns = isPlayer ? SHIP.gunsPerSide : 3;
  const speed = SHIP.cannonSpeed;
  const baseAngle = ship.heading + side * (Math.PI / 2);
  for (let i = 0; i < guns; i++) {
    const along = (i - (guns - 1) / 2) * 11;
    const spread = randRange(world.rng, -0.055, 0.055);
    const gx = ship.x + Math.cos(ship.heading) * along + Math.cos(baseAngle) * 14;
    const gy = ship.y + Math.sin(ship.heading) * along + Math.sin(baseAngle) * 14;
    world.balls.push({
      id: nextId++,
      x: gx, y: gy,
      vx: Math.cos(baseAngle + spread) * speed + Math.cos(ship.heading) * ship.speed * 0.4,
      vy: Math.sin(baseAngle + spread) * speed + Math.sin(ship.heading) * ship.speed * 0.4,
      life: SHIP.cannonRange / speed,
      owner: ship.id,
      damage: isPlayer ? SHIP.cannonDamage : ENEMY.cannonDamage,
    });
    spawnParticles(world, gx, gy, 'smoke', 2);
  }
  if (isPlayer) sfx.cannon(); else if (dist2(ship.x, ship.y, world.player.x, world.player.y) < 700 * 700) sfx.enemyCannon();
  return true;
}

export function playerFire(world, side) {
  return fireBroadside(world, world.player, side);
}

function islandCollision(world, ship) {
  for (const island of world.islands) {
    const d2 = dist2(ship.x, ship.y, island.x, island.y);
    if (d2 < island.radius * island.radius) {
      const d = Math.sqrt(d2) || 1;
      const push = (island.radius - d) + 2;
      ship.x += ((ship.x - island.x) / d) * push;
      ship.y += ((ship.y - island.y) / d) * push;
      if (Math.abs(ship.speed) > 40) {
        ship.hull -= 4;
        ship.flash = 0.2;
        spawnParticles(world, ship.x, ship.y, 'splash', 10);
        if (ship.kind === 'player') addMessage(world, 'Hull scraped the shallows!');
      }
      ship.speed *= 0.55;
    }
  }
}

function shipHitShip(world, a, b) {
  const d2 = dist2(a.x, a.y, b.x, b.y);
  if (d2 > 52 * 52) return;
  const d = Math.sqrt(d2) || 1;
  const overlap = 52 - d;
  const ax = ((a.x - b.x) / d) * overlap * 0.5;
  const ay = ((a.y - b.y) / d) * overlap * 0.5;
  a.x += ax; a.y += ay; b.x -= ax; b.y -= ay;
  const impact = Math.abs(a.speed - b.speed);
  if (impact > 26) {
    a.hull -= SHIP.ramDamage * 0.6;
    b.hull -= SHIP.ramDamage;
    a.flash = 0.25; b.flash = 0.25;
    spawnParticles(world, (a.x + b.x) / 2, (a.y + b.y) / 2, 'splinter', 14);
    sfx.hit();
    if (a.kind === 'player' || b.kind === 'player') addMessage(world, 'Rammed! Hulls grind together.');
  }
  a.speed *= 0.7; b.speed *= 0.7;
}

function updateShipMotion(world, ship, dt) {
  const sailFactor = [0.12, 0.55, 1][ship.sail] ?? 0.55;
  // Wind bonus: sailing with the wind is faster, against it slower.
  const windDot = Math.cos(angleWrap(ship.heading - world.windAngle));
  const windBoost = 1 + windDot * 0.28;
  const target = SHIP.maxSpeed * sailFactor * windBoost * (ship.kind === 'enemy' ? ENEMY.speed / SHIP.maxSpeed : ship.kind === 'merchant' ? MERCHANT.speed / SHIP.maxSpeed : 1);
  const accel = SHIP.accel * sailFactor * (world.storm > 0 ? 1.25 : 1);
  if (ship.speed < target) ship.speed = Math.min(target, ship.speed + accel * dt);
  else ship.speed = Math.max(target, ship.speed - accel * 0.7 * dt);
  ship.speed -= ship.speed * SHIP.drag * dt * 0.4;
  // Rudder bites harder the faster the ship moves.
  const bite = clamp(Math.abs(ship.speed) / 60, 0.25, 1);
  const rate = (ship.kind === 'enemy' ? ENEMY.turnRate : SHIP.turnRate) * bite;
  ship.heading = angleWrap(ship.heading + ship.rudder * rate * dt * (ship.speed < 0 ? -1 : 1));
  ship.x += Math.cos(ship.heading) * ship.speed * dt;
  ship.y += Math.sin(ship.heading) * ship.speed * dt;
  ship.x = clamp(ship.x, 40, WORLD_W - 40);
  ship.y = clamp(ship.y, 40, WORLD_H - 40);
  ship.reloadPort = Math.max(0, ship.reloadPort - dt);
  ship.reloadStar = Math.max(0, ship.reloadStar - dt);
  ship.flash = Math.max(0, ship.flash - dt);
}

function pickWaypoint(world, ship) {
  return {
    x: randRange(world.rng, 200, WORLD_W - 200),
    y: randRange(world.rng, 200, WORLD_H - 200),
  };
}

function steerTo(world, ship, tx, ty, dt) {
  const want = Math.atan2(ty - ship.y, tx - ship.x);
  const diff = angleWrap(want - ship.heading);
  ship.rudder = clamp(diff * 1.8, -1, 1);
  ship.sail = Math.abs(diff) > 1.9 ? 1 : 2;
}

function updateEnemy(world, ship, dt) {
  ship.aiTimer -= dt;
  const player = world.player;
  const dPlayer = Math.sqrt(dist2(ship.x, ship.y, player.x, player.y));
  if (player.sinking === 0 && dPlayer < ENEMY.aggroRange) ship.aiState = 'hunt';
  else if (ship.aiState === 'hunt' && dPlayer > ENEMY.aggroRange * 1.35) ship.aiState = 'patrol';

  if (ship.aiState === 'hunt') {
    // Aim for a point beside the player so broadsides line up.
    const side = Math.sin(world.time * 0.23 + ship.id) > 0 ? 1 : -1;
    const tx = player.x + Math.cos(player.heading + side * Math.PI / 2) * 170;
    const ty = player.y + Math.sin(player.heading + side * Math.PI / 2) * 170;
    steerTo(world, ship, tx, ty, dt);
    if (dPlayer < ENEMY.fireRange) {
      const diff = angleWrap(Math.atan2(player.y - ship.y, player.x - ship.x) - ship.heading);
      if (diff > 0.9 && diff < 2.2) fireBroadside(world, ship, 1);
      if (diff < -0.9 && diff > -2.2) fireBroadside(world, ship, -1);
    }
  } else {
    if (!ship.waypoint || dist2(ship.x, ship.y, ship.waypoint.x, ship.waypoint.y) < 120 * 120) {
      ship.waypoint = pickWaypoint(world, ship);
    }
    steerTo(world, ship, ship.waypoint.x, ship.waypoint.y, dt);
    ship.sail = 1;
  }
}

function updateMerchant(world, ship, dt) {
  const player = world.player;
  const dPlayer = Math.sqrt(dist2(ship.x, ship.y, player.x, player.y));
  if (dPlayer < MERCHANT.fleeRange && player.sinking === 0) {
    const away = Math.atan2(ship.y - player.y, ship.x - player.x);
    steerTo(world, ship, ship.x + Math.cos(away) * 400, ship.y + Math.sin(away) * 400, dt);
    ship.sail = 2;
  } else {
    if (!ship.waypoint || dist2(ship.x, ship.y, ship.waypoint.x, ship.waypoint.y) < 120 * 120) {
      ship.waypoint = pickWaypoint(world, ship);
    }
    steerTo(world, ship, ship.waypoint.x, ship.waypoint.y, dt);
    ship.sail = 1;
  }
}

function sinkShip(world, ship) {
  if (ship.sinking > 0) return;
  ship.sinking = 2.6;
  sfx.sink();
  spawnParticles(world, ship.x, ship.y, 'splash', 22);
  spawnParticles(world, ship.x, ship.y, 'smoke', 10);
  if (ship.kind === 'enemy') {
    world.sunkCount += 1;
    world.loot.push({ id: nextId++, kind: 'chest', x: ship.x, y: ship.y, bob: 0, value: ENEMY.bounty });
    addMessage(world, `Salt Reaver sunk! +${ENEMY.bounty} gold in the wreck.`);
  } else if (ship.kind === 'merchant') {
    world.loot.push({ id: nextId++, kind: 'chest', x: ship.x, y: ship.y, bob: 0, value: ship.gold });
    addMessage(world, `The Gilded Gull goes down — her strongbox floats free!`);
  } else if (ship.kind === 'player') {
    world.over = true;
    world.won = false;
    sfx.lose();
  }
}

function updateBalls(world, dt) {
  const kept = [];
  for (const ball of world.balls) {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.life -= dt;
    let dead = ball.life <= 0;
    if (dead) spawnParticles(world, ball.x, ball.y, 'splash', 5), sfx.splash();
    for (const ship of world.ships) {
      if (dead || ship.id === ball.owner || ship.sinking > 0) continue;
      if (dist2(ball.x, ball.y, ship.x, ship.y) < 30 * 30) {
        ship.hull -= ball.damage;
        ship.flash = 0.22;
        spawnParticles(world, ball.x, ball.y, 'splinter', 9);
        sfx.hit();
        if (ship.kind === 'player') addMessage(world, 'Hit! The hull groans.');
        if (ship.hull <= 0) sinkShip(world, ship);
        dead = true;
      }
    }
    if (!dead) {
      for (const island of world.islands) {
        if (dist2(ball.x, ball.y, island.x, island.y) < island.radius * island.radius * 0.55) {
          spawnParticles(world, ball.x, ball.y, 'splinter', 4);
          dead = true;
          break;
        }
      }
    }
    if (!dead) kept.push(ball);
  }
  world.balls = kept;
}

function updateLoot(world, dt) {
  const player = world.player;
  const kept = [];
  for (const item of world.loot) {
    item.bob += dt * 2;
    if (player.sinking === 0 && dist2(item.x, item.y, player.x, player.y) < 44 * 44) {
      world.gold += item.value;
      sfx.coin();
      addMessage(world, item.kind === 'chest' ? `Strongbox hauled aboard: +${item.value} gold!` : `Barrel fished up: +${item.value} gold.`);
      spawnParticles(world, item.x, item.y, 'spark', 8);
      if (world.gold >= CARGO.winGold && !world.over) {
        world.over = true;
        world.won = true;
        sfx.win();
      }
      continue;
    }
    kept.push(item);
  }
  world.loot = kept;
}

export function updateWorld(world, dt) {
  if (world.over) {
    // Let particles and sinking finish even after the verdict.
    for (const p of world.particles) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    world.particles = world.particles.filter((p) => p.age < p.life);
    return;
  }
  world.time += dt;
  // Wind shifts slowly; storms roll in and pass.
  world.windTimer -= dt;
  if (world.windTimer <= 0) {
    world.windTimer = WIND.shiftSeconds;
    world.windAngle = angleWrap(world.windAngle + randRange(world.rng, -0.9, 0.9));
  }
  if (world.storm > 0) {
    world.storm -= dt;
    if (world.rng() < dt * 0.25) {
      world.lightning = 0.12;
      sfx.thunder();
    }
  } else {
    world.stormTimer -= dt;
    if (world.stormTimer <= 0) {
      world.storm = randRange(world.rng, 9, 15);
      world.stormTimer = randRange(world.rng, 30, 48);
      addMessage(world, 'A squall rolls in — hold on to your hat!');
    }
  }
  world.lightning = Math.max(0, world.lightning - dt);

  for (const ship of world.ships) {
    if (ship.sinking > 0) {
      ship.sinking -= dt;
      ship.speed *= 0.9;
      continue;
    }
    if (ship.kind === 'enemy') updateEnemy(world, ship, dt);
    else if (ship.kind === 'merchant') updateMerchant(world, ship, dt);
    updateShipMotion(world, ship, dt);
    islandCollision(world, ship);
  }
  // Ship-to-ship collisions.
  for (let i = 0; i < world.ships.length; i++) {
    for (let j = i + 1; j < world.ships.length; j++) {
      if (world.ships[i].sinking === 0 && world.ships[j].sinking === 0) {
        shipHitShip(world, world.ships[i], world.ships[j]);
      }
    }
  }
  // Non-player ships vanish once their sink timer runs out; the
  // player's own wreck stays so the end screen can show the sea.
  world.ships = world.ships.filter((s) => s.kind === 'player' || s.sinking === 0 || s.sinking > 0.01);

  updateBalls(world, dt);
  updateLoot(world, dt);

  for (const p of world.particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'smoke') p.vy -= 12 * dt;
  }
  world.particles = world.particles.filter((p) => p.age < p.life);
  world.messages = world.messages.filter((m) => m.until > world.time);
}
