// Keyboard and pointer input. Held keys give the car's controls every step; one-shot presses
// (start or restart, pause) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const DRIFT = new Set(['Space']);
const NITRO = new Set(['ShiftLeft', 'ShiftRight', 'KeyN']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  const held = { left: false, right: false, up: false, down: false, drift: false, nitro: false };
  let actions = 0;

  function setHeld(code, value) {
    if (LEFT.has(code)) held.left = value;
    else if (RIGHT.has(code)) held.right = value;
    else if (UP.has(code)) held.up = value;
    else if (DOWN.has(code)) held.down = value;
    else if (DRIFT.has(code)) held.drift = value;
    else if (NITRO.has(code)) held.nitro = value;
    else return false;
    return true;
  }

  window.addEventListener('keydown', (event) => {
    if (setHeld(event.code, true)) {
      event.preventDefault();
      return;
    }
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      event.preventDefault();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    if (setHeld(event.code, false)) event.preventDefault();
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    for (const key of Object.keys(held)) held[key] = false;
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM;
  });

  return {
    /** The car's controls right now: steer -1..1 plus the four pedals and handbrake. */
    control() {
      return {
        steer: (held.right ? 1 : 0) - (held.left ? 1 : 0),
        accel: held.up,
        brake: held.down,
        drift: held.drift,
        nitro: held.nitro,
      };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
