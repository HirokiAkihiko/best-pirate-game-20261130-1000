// Brinewake entry point: wires input, simulation and drawing,
// and runs the title → sailing → end flow.

import { VIEW_W, VIEW_H } from './config.js';
import { createWorld, updateWorld, playerFire, addMessage } from './world.js';
import { drawWorld, drawTitle, drawEnd, drawPaused } from './render.js';
import { initInput, initMouse, isDown, wasPressed, endFrameInput, getMouse, consumeClick } from './input.js';
import { unlockAudio, toggleMute, sfx } from './audio.js';
import { buildShotWorld } from './shots.js';
import { clamp } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed') || '7');

let world;
let mode; // 'title' | 'play' | 'paused' | 'end' | 'shot'

if (shotName) {
  world = buildShotWorld(shotName, seedParam);
  mode = 'shot';
} else {
  world = createWorld(seedParam || 7);
  mode = 'title';
}

initInput(window);
initMouse(canvas);

let lastTs = 0;
let shotFrozen = false;

function startPlay() {
  unlockAudio();
  if (mode === 'title') {
    world.started = true;
    mode = 'play';
    addMessage(world, 'Set sail! Find the Gilded Gull and fill the hold.');
  }
}

function restart() {
  world = createWorld((Math.random() * 100000) | 0);
  world.started = true;
  mode = 'play';
  unlockAudio();
  addMessage(world, 'A new tide, a new Brinewake.');
}

function step(dt) {
  const p = world.player;
  // Rudder from keys, or steer toward a held mouse pointer.
  let rudder = 0;
  if (isDown('KeyA', 'ArrowLeft')) rudder -= 1;
  if (isDown('KeyD', 'ArrowRight')) rudder += 1;
  const mouse = getMouse();
  if (mouse.down && mode === 'play') {
    // Convert the pointer back to world space through the camera.
    const camX = clamp(p.x - VIEW_W / 2, 0, 2600 - VIEW_W);
    const camY = clamp(p.y - VIEW_H / 2, 0, 1600 - VIEW_H);
    const wx = mouse.x + camX;
    const wy = mouse.y + camY;
    const want = Math.atan2(wy - p.y, wx - p.x);
    let diff = want - p.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    rudder = clamp(diff * 1.6, -1, 1);
    if (Math.abs(diff) < 0.08) rudder = 0;
  }
  p.rudder = rudder;

  if (wasPressed('KeyW', 'ArrowUp')) p.sail = Math.min(2, p.sail + 1);
  if (wasPressed('KeyS', 'ArrowDown')) p.sail = Math.max(0, p.sail - 1);
  if (wasPressed('KeyQ')) playerFire(world, -1);
  if (wasPressed('KeyE')) playerFire(world, 1);

  updateWorld(world, dt);
  if (world.over) mode = 'end';
}

function frame(ts) {
  const dt = Math.min(0.05, lastTs ? (ts - lastTs) / 1000 : 0.016);
  lastTs = ts;

  if (mode === 'shot') {
    // Render one composed frame and hold it for the screenshot.
    if (!shotFrozen) {
      drawWorld(ctx, world);
      shotFrozen = true;
      document.title = `Brinewake — shot ${shotName}`;
    }
    requestAnimationFrame(frame);
    return;
  }

  if (wasPressed('KeyM')) toggleMute();
  if (wasPressed('KeyR') && (mode === 'end' || mode === 'play' || mode === 'paused')) restart();

  if (mode === 'title') {
    updateWorld(world, dt * 0.25);
    // The title world drifts gently; keep the player from ending it.
    world.over = false;
    drawTitle(ctx, world, world.started);
    if (wasPressed('Enter', 'Space') || consumeClick()) startPlay();
  } else if (mode === 'play') {
    if (wasPressed('KeyP')) mode = 'paused';
    else step(dt);
    drawWorld(ctx, world);
  } else if (mode === 'paused') {
    if (wasPressed('KeyP', 'Enter')) mode = 'play';
    drawPaused(ctx, world);
  } else if (mode === 'end') {
    updateWorld(world, dt);
    drawEnd(ctx, world);
  }

  endFrameInput();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
