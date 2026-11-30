// Brinewake drawing — everything is painted in code on a canvas.
// No images, no fonts to load: hulls, sails, islands, palms, waves
// and the HUD are all shapes drawn each frame.

import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, COLORS, SHIP, CARGO } from './config.js';
import { clamp } from './random.js';

export function cameraFor(world) {
  const p = world.player;
  return {
    x: clamp(p.x - VIEW_W / 2, 0, Math.max(0, WORLD_W - VIEW_W)),
    y: clamp(p.y - VIEW_H / 2, 0, Math.max(0, WORLD_H - VIEW_H)),
  };
}

function drawSea(ctx, world, cam) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, COLORS.seaShallow);
  grad.addColorStop(1, COLORS.seaDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Drifting wave strokes, offset by camera and time.
  ctx.strokeStyle = 'rgba(191,232,239,0.20)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let row = 0; row < 12; row++) {
    for (let col = 0; col < 18; col++) {
      const wx = col * 76 + ((row * 37) % 40) - (cam.x % 76);
      const wy = row * 64 + Math.sin(world.time * 1.3 + col + row) * 3 - (cam.y % 64);
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(wx + 14, wy - 5, wx + 28, wy);
    }
  }
  ctx.stroke();
  if (world.storm > 0) {
    ctx.fillStyle = 'rgba(10,24,38,0.28)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.strokeStyle = 'rgba(220,240,255,0.35)';
    ctx.beginPath();
    for (let i = 0; i < 26; i++) {
      const rx = ((i * 173 + world.time * 620) % (VIEW_W + 120)) - 60;
      const ry = ((i * 97 + world.time * 880) % (VIEW_H + 80)) - 40;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 9, ry + 26);
    }
    ctx.stroke();
  }
  if (world.lightning > 0) {
    ctx.fillStyle = `rgba(255,255,230,${world.lightning * 2.4})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawIsland(ctx, island, cam) {
  const x = island.x - cam.x;
  const y = island.y - cam.y;
  if (x < -180 || y < -180 || x > VIEW_W + 180 || y > VIEW_H + 180) return;
  // Shallow halo first, then sand blobs, then palms.
  ctx.fillStyle = 'rgba(120,200,205,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y, island.radius + 26, (island.radius + 26) * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const blob of island.blobs) {
    ctx.fillStyle = COLORS.sand;
    ctx.beginPath();
    ctx.ellipse(x + blob.dx, y + blob.dy, blob.r, blob.r * 0.68, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = COLORS.sandDark;
    ctx.beginPath();
    ctx.ellipse(x + blob.dx, y + blob.dy + blob.r * 0.3, blob.r * 0.8, blob.r * 0.2, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const palm of island.palms) {
    const px = x + palm.dx;
    const py = y + palm.dy;
    ctx.strokeStyle = '#7a5a30';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo(px + palm.lean * 22, py - 16, px + palm.lean * 34, py - 30);
    ctx.stroke();
    ctx.strokeStyle = COLORS.palm;
    ctx.lineWidth = 3;
    for (let f = -2; f <= 2; f++) {
      ctx.beginPath();
      ctx.moveTo(px + palm.lean * 34, py - 30);
      ctx.quadraticCurveTo(
        px + palm.lean * 34 + f * 11, py - 38 - Math.abs(f) * -2,
        px + palm.lean * 34 + f * 17, py - 28 + Math.abs(f) * 4,
      );
      ctx.stroke();
    }
  }
}

function drawShipBody(ctx, ship, cam, time) {
  const x = ship.x - cam.x;
  const y = ship.y - cam.y;
  if (x < -90 || y < -90 || x > VIEW_W + 90 || y > VIEW_H + 90) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.45, 1.45);
  if (ship.sinking > 0) {
    const t = 1 - Math.max(0, ship.sinking) / 2.6;
    ctx.globalAlpha = 1 - t * 0.85;
    ctx.rotate(ship.heading + t * 0.5);
    ctx.translate(0, t * 12);
  } else {
    ctx.rotate(ship.heading);
  }
  const L = SHIP.length;
  const W = SHIP.width;
  // Wake.
  if (Math.abs(ship.speed) > 12 && ship.sinking === 0) {
    ctx.fillStyle = 'rgba(230,250,252,0.35)';
    ctx.beginPath();
    ctx.moveTo(-L * 0.5, -W * 0.4);
    ctx.lineTo(-L * 0.5 - Math.abs(ship.speed) * 0.35, 0);
    ctx.lineTo(-L * 0.5, W * 0.4);
    ctx.closePath();
    ctx.fill();
  }
  // Hull.
  ctx.fillStyle = ship.flash > 0 ? '#a4552f' : COLORS.hullWood;
  if (ship.kind === 'enemy') ctx.fillStyle = ship.flash > 0 ? '#8c3a34' : '#503231';
  if (ship.kind === 'merchant') ctx.fillStyle = ship.flash > 0 ? '#a4552f' : '#7a5a2e';
  ctx.beginPath();
  ctx.moveTo(L * 0.55, 0);
  ctx.quadraticCurveTo(L * 0.3, -W * 0.62, -L * 0.42, -W * 0.5);
  ctx.lineTo(-L * 0.52, 0);
  ctx.lineTo(-L * 0.42, W * 0.5);
  ctx.quadraticCurveTo(L * 0.3, W * 0.62, L * 0.55, 0);
  ctx.fill();
  ctx.strokeStyle = COLORS.hullDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Deck stripe and gun ports.
  ctx.strokeStyle = 'rgba(30,18,8,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-L * 0.4, -W * 0.32);
  ctx.lineTo(L * 0.38, -W * 0.32);
  ctx.moveTo(-L * 0.4, W * 0.32);
  ctx.lineTo(L * 0.38, W * 0.32);
  ctx.stroke();
  ctx.fillStyle = '#1c1108';
  for (let i = 0; i < 4; i++) {
    const gx = -L * 0.28 + i * (L * 0.18);
    ctx.fillRect(gx, -W * 0.52, 5, 4);
    ctx.fillRect(gx, W * 0.42, 5, 4);
  }
  // Masts and sails — sail height follows the sail setting.
  const sailScale = [0.25, 0.65, 1][ship.sail] ?? 0.65;
  for (const mastX of [-6, 14]) {
    ctx.strokeStyle = '#3d2712';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(mastX, -16);
    ctx.lineTo(mastX, 16);
    ctx.stroke();
    ctx.fillStyle = ship.kind === 'enemy' ? '#3a3a42' : ship.kind === 'merchant' ? '#e8dcc0' : COLORS.sailCream;
    const sw = 22 * sailScale;
    ctx.beginPath();
    ctx.moveTo(mastX - 3, -sw);
    ctx.quadraticCurveTo(mastX + 15, -sw * 0.3, mastX + 13, 0);
    ctx.quadraticCurveTo(mastX + 15, sw * 0.3, mastX - 3, sw);
    ctx.quadraticCurveTo(mastX + 4, 0, mastX - 3, -sw);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,70,40,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  // Flag.
  ctx.fillStyle = ship.kind === 'player' ? '#14100c' : ship.kind === 'enemy' ? COLORS.sailRed : '#2e6b8a';
  ctx.beginPath();
  ctx.moveTo(14, -16);
  ctx.lineTo(26 + Math.sin(time * 6 + ship.id) * 2, -12);
  ctx.lineTo(14, -8);
  ctx.closePath();
  ctx.fill();
  if (ship.kind === 'player') {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(18.5, -12, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Name and hull bar above the ship.
  if (ship.sinking === 0) {
    ctx.font = '600 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(6,24,34,0.65)';
    const label = ship.kind === 'player' ? 'Brinewake (you)' : ship.name;
    ctx.fillText(label, x + 1, y - 51);
    ctx.fillStyle = '#eaf7fa';
    ctx.fillText(label, x, y - 52);
    const frac = clamp(ship.hull / ship.hullMax, 0, 1);
    ctx.fillStyle = 'rgba(6,24,34,0.7)';
    ctx.fillRect(x - 27, y - 47, 54, 6);
    ctx.fillStyle = frac > 0.45 ? '#57c46a' : frac > 0.2 ? '#f2c14e' : '#e05240';
    ctx.fillRect(x - 26, y - 46, 52 * frac, 4);
  }
}

function drawLoot(ctx, world, cam) {
  for (const item of world.loot) {
    const x = item.x - cam.x;
    const y = item.y - cam.y + Math.sin(item.bob) * 3;
    if (x < -40 || y < -40 || x > VIEW_W + 40 || y > VIEW_H + 40) continue;
    if (item.kind === 'barrel') {
      ctx.fillStyle = '#8a5a2b';
      ctx.beginPath();
      ctx.ellipse(x, y, 10, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#4a2c15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, y, 10, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 10, y);
      ctx.lineTo(x + 10, y);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#6d4423';
      ctx.fillRect(x - 12, y - 8, 24, 16);
      ctx.fillStyle = COLORS.gold;
      ctx.fillRect(x - 12, y - 3, 24, 5);
      ctx.fillRect(x - 2, y - 8, 4, 16);
      ctx.strokeStyle = '#3d2712';
      ctx.lineWidth = 2;
      ctx.strokeRect(x - 12, y - 8, 24, 16);
    }
  }
}

function drawParticles(ctx, world, cam) {
  for (const p of world.particles) {
    const t = 1 - p.age / p.life;
    const x = p.x - cam.x;
    const y = p.y - cam.y;
    if (p.kind === 'splash') ctx.fillStyle = `rgba(220,245,250,${t * 0.9})`;
    else if (p.kind === 'smoke') ctx.fillStyle = `rgba(60,60,60,${t * 0.4})`;
    else if (p.kind === 'spark') ctx.fillStyle = `rgba(242,193,78,${t})`;
    else ctx.fillStyle = `rgba(160,100,50,${t * 0.9})`;
    ctx.beginPath();
    ctx.arc(x, y, p.size * (p.kind === 'smoke' ? 2 - t : 1), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBalls(ctx, world, cam) {
  ctx.fillStyle = '#181410';
  for (const ball of world.balls) {
    ctx.beginPath();
    ctx.arc(ball.x - cam.x, ball.y - cam.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function bar(ctx, x, y, w, frac, color, label) {
  ctx.fillStyle = 'rgba(6,24,34,0.72)';
  ctx.fillRect(x - 2, y - 2, w + 4, 16);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(x, y, w, 12);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), 12);
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf7fa';
  ctx.fillText(label, x + 4, y + 10);
}

function drawCompass(ctx, world) {
  const cx = VIEW_W - 64;
  const cy = 64;
  ctx.save();
  ctx.fillStyle = 'rgba(6,24,34,0.66)';
  ctx.beginPath();
  ctx.arc(cx, cy, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORS.gold;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Wind arrow.
  ctx.translate(cx, cy);
  ctx.rotate(world.windAngle);
  ctx.fillStyle = '#bfe8ef';
  ctx.beginPath();
  ctx.moveTo(26, 0);
  ctx.lineTo(8, -7);
  ctx.lineTo(8, 7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf7fa';
  ctx.fillText('WIND', cx, cy + 56);
}

function reloadPips(ctx, player, x, y, label, frac) {
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf7fa';
  ctx.fillText(label, x, y + 4);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x + 74, y - 6, 90, 10);
  ctx.fillStyle = frac >= 1 ? '#57c46a' : '#f2c14e';
  ctx.fillRect(x + 74, y - 6, 90 * clamp(frac, 0, 1), 10);
  if (frac >= 1) {
    ctx.fillStyle = '#57c46a';
    ctx.fillText('READY', x + 170, y + 4);
  }
}

export function drawWorld(ctx, world) {
  const cam = cameraFor(world);
  drawSea(ctx, world, cam);
  for (const island of world.islands) drawIsland(ctx, island, cam);
  drawLoot(ctx, world, cam);
  // Draw other ships first, the player's ship last so it stays readable.
  for (const ship of world.ships) if (ship.kind !== 'player') drawShipBody(ctx, ship, cam, world.time);
  drawShipBody(ctx, world.player, cam, world.time);
  drawBalls(ctx, world, cam);
  drawParticles(ctx, world, cam);

  // HUD.
  const p = world.player;
  bar(ctx, 18, 16, 220, p.hull / p.hullMax, '#57c46a', `HULL ${Math.max(0, Math.ceil(p.hull))}/${p.hullMax}`);
  bar(ctx, 18, 40, 220, p.crew / 24, '#6db3e8', `CREW ${p.crew}`);
  bar(ctx, 18, 64, 220, world.gold / CARGO.winGold, '#f2c14e', `GOLD ${world.gold} / ${CARGO.winGold}`);
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#eaf7fa';
  ctx.fillText(`Ships sunk: ${world.sunkCount}   Sails: ${['Furled', 'Half', 'Full'][p.sail]}   Speed: ${Math.round(Math.abs(p.speed))} kn`, 18, 104);
  reloadPips(ctx, p, 18, 128, 'PORT guns', 1 - p.reloadPort / 3.4);
  reloadPips(ctx, p, 18, 150, 'STARBOARD', 1 - p.reloadStar / 3.4);
  drawCompass(ctx, world);

  // Messages.
  ctx.textAlign = 'center';
  ctx.font = '600 17px system-ui, sans-serif';
  world.messages.forEach((m, i) => {
    const y = VIEW_H - 96 + i * 24;
    ctx.fillStyle = 'rgba(6,24,34,0.6)';
    const w = ctx.measureText(m.text).width + 24;
    ctx.fillRect(VIEW_W / 2 - w / 2, y - 17, w, 24);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(m.text, VIEW_W / 2, y);
  });

  // Minimap.
  const mw = 156;
  const mh = 98;
  const mx = VIEW_W - mw - 16;
  const my = VIEW_H - mh - 16;
  ctx.fillStyle = 'rgba(6,24,34,0.7)';
  ctx.fillRect(mx - 2, my - 2, mw + 4, mh + 4);
  ctx.fillStyle = '#0f4a66';
  ctx.fillRect(mx, my, mw, mh);
  for (const island of world.islands) {
    ctx.fillStyle = COLORS.sand;
    ctx.beginPath();
    ctx.arc(mx + (island.x / WORLD_W) * mw, my + (island.y / WORLD_H) * mh, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const ship of world.ships) {
    ctx.fillStyle = ship.kind === 'player' ? '#fff' : ship.kind === 'enemy' ? '#e05240' : '#f2c14e';
    ctx.fillRect(mx + (ship.x / WORLD_W) * mw - 2, my + (ship.y / WORLD_H) * mh - 2, 4, 4);
  }
}

export function drawTitle(ctx, world, started) {
  drawWorld(ctx, world);
  ctx.fillStyle = 'rgba(5,18,28,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = '700 64px Georgia, serif';
  ctx.fillText('BRINEWAKE', VIEW_W / 2, 190);
  ctx.fillStyle = '#eaf7fa';
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillText('Powder & Plunder — a pirate game of wind, cannon and stolen gold', VIEW_W / 2, 232);
  ctx.font = '17px system-ui, sans-serif';
  const lines = [
    'Sail the Brinewake, sink the Salt Reavers, and send the merchant',
    'brig Gilded Gull to the bottom. Haul floating strongboxes and',
    `barrels aboard until your hold carries ${CARGO.winGold} gold — then the bay is yours.`,
    '',
    'A / D or ← / →  rudder      W / S or ↑ / ↓  sails up / down',
    'Q  fire PORT broadside      E  fire STARBOARD broadside',
    'Click the sea to steer toward your pointer.  P pause · M mute · R restart',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 300 + i * 27));
  ctx.fillStyle = COLORS.gold;
  ctx.font = '700 24px system-ui, sans-serif';
  ctx.fillText(started ? 'Click or press Enter to keep sailing' : 'Click or press Enter to set sail', VIEW_W / 2, 560);
}

export function drawEnd(ctx, world) {
  drawWorld(ctx, world);
  ctx.fillStyle = 'rgba(5,18,28,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = world.won ? COLORS.gold : '#e05240';
  ctx.font = '700 54px Georgia, serif';
  ctx.fillText(world.won ? 'THE BAY IS YOURS!' : 'DOWN TO DAVY JONES', VIEW_W / 2, 250);
  ctx.fillStyle = '#eaf7fa';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(
    world.won
      ? `You plundered ${world.gold} gold and sank ${world.sunkCount} ships. Legend of the Brinewake!`
      : `The Brinewake breaks apart with ${world.gold} gold aboard. The sea keeps it now.`,
    VIEW_W / 2, 310,
  );
  ctx.font = '700 22px system-ui, sans-serif';
  ctx.fillStyle = COLORS.gold;
  ctx.fillText('Press R to sail again', VIEW_W / 2, 380);
}

export function drawPaused(ctx, world) {
  drawWorld(ctx, world);
  ctx.fillStyle = 'rgba(5,18,28,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf7fa';
  ctx.font = '700 42px Georgia, serif';
  ctx.fillText('BECALMED — PAUSED', VIEW_W / 2, 340);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Press P to resume', VIEW_W / 2, 382);
}
