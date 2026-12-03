// RED ROCK RUSH — keyboard and mouse input.
// WASD / arrows drive and steer, Enter starts, P pauses, R restarts,
// M mutes. Holding the mouse button and moving it steers, for players
// who prefer the mouse.

export function createInput() {
  const input = {
    throttle: false,
    brake: false,
    steer: 0,
    mouseSteer: 0,
    mouseDown: false,
    keys: {},
  };

  const KEYMAP = {
    ArrowUp: 'throttle', KeyW: 'throttle',
    ArrowDown: 'brake', KeyS: 'brake',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
  };

  function refresh() {
    input.throttle = !!(input.keys.throttle);
    input.brake = !!(input.keys.brake);
    const left = !!(input.keys.left);
    const right = !!(input.keys.right);
    input.steer = (right ? 1 : 0) - (left ? 1 : 0);
  }

  input.attach = function attach(onAction) {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Enter') { onAction('start'); return; }
      if (e.code === 'KeyP') { onAction('pause'); return; }
      if (e.code === 'KeyR') { onAction('restart'); return; }
      if (e.code === 'KeyM') { onAction('mute'); return; }
      const mapped = KEYMAP[e.code];
      if (mapped) {
        input.keys[mapped] = true;
        refresh();
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => {
      const mapped = KEYMAP[e.code];
      if (mapped) {
        input.keys[mapped] = false;
        refresh();
      }
    });
    window.addEventListener('mousedown', (e) => {
      input.mouseDown = true;
      input.mouseSteer = 0;
      if (e.target && e.target.tagName === 'CANVAS') onAction('canvasClick');
    });
    window.addEventListener('mouseup', () => {
      input.mouseDown = false;
      input.mouseSteer = 0;
    });
    window.addEventListener('mousemove', (e) => {
      if (!input.mouseDown) return;
      input.mouseSteer = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth - 0.5) * 2.4));
    });
    window.addEventListener('blur', () => {
      input.keys = {};
      input.mouseDown = false;
      input.mouseSteer = 0;
      refresh();
    });
  };

  return input;
}
