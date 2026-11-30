// Keyboard and mouse input for Brinewake.
// Keys are tracked as a set of codes; the game polls the helpers
// each frame instead of reacting to single events, which keeps
// sailing smooth when several keys are held at once.

const held = new Set();
const pressedOnce = new Set();

export function initInput(target) {
  target.addEventListener('keydown', (event) => {
    if (!held.has(event.code)) pressedOnce.add(event.code);
    held.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  });
  target.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  target.addEventListener('blur', () => {
    held.clear();
    pressedOnce.clear();
  });
}

export function isDown(...codes) {
  return codes.some((code) => held.has(code));
}

export function wasPressed(...codes) {
  const hit = codes.some((code) => pressedOnce.has(code));
  if (hit) for (const code of codes) pressedOnce.delete(code);
  return hit;
}

export function endFrameInput() {
  pressedOnce.clear();
}

const mouseState = { x: 0, y: 0, down: false, clicked: false };

export function initMouse(canvas) {
  const toLocal = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };
  canvas.addEventListener('mousemove', (event) => {
    const p = toLocal(event);
    mouseState.x = p.x;
    mouseState.y = p.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toLocal(event);
    mouseState.x = p.x;
    mouseState.y = p.y;
    mouseState.down = true;
    mouseState.clicked = true;
  });
  canvas.addEventListener('mouseup', () => {
    mouseState.down = false;
  });
}

export function getMouse() {
  return mouseState;
}

export function consumeClick() {
  const was = mouseState.clicked;
  mouseState.clicked = false;
  return was;
}
