// Remembers which keys are held and how far the mouse moved.
export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.touchKeys = new Set();
    this.touchPointers = new Map();
    this.pressed = new Set(); // keys pressed since the last frame
    this.joystickX = 0;
    this.joystickY = 0;
    this.mouseX = 0;
    this.mouseY = 0;
    this.dragging = false;

    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return; // typing or moving a slider
      if (e.code === 'Space') e.preventDefault();
      // e.code is the physical key, so WASD works even with a Bangla keyboard layout
      this.keys.add(e.code);
      if (!e.repeat) this.pressed.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.clear());
    canvas.addEventListener('mousedown', () => { this.dragging = true; });
    window.addEventListener('mouseup', () => { this.dragging = false; });
    window.addEventListener('mousemove', (e) => {
      if (this.locked || this.dragging) {
        this.mouseX += e.movementX;
        this.mouseY += e.movementY;
      }
    });
  }

  get locked() { return document.pointerLockElement === this.canvas; }

  lockMouse() {
    if (window.matchMedia('(pointer: coarse)').matches) return;
    // Browsers can refuse this; dragging with the mouse button still works then.
    try { this.canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* not supported */ }
  }

  isDown(...codes) { return codes.some((code) => this.keys.has(code) || this.touchKeys.has(code)); }

  getAxis(axis) {
    const keyboard = axis === 'forward'
      ? Number(this.isDown('KeyW', 'ArrowUp')) - Number(this.isDown('KeyS', 'ArrowDown'))
      : axis === 'side'
        ? Number(this.isDown('KeyD', 'ArrowRight')) - Number(this.isDown('KeyA', 'ArrowLeft'))
        : Number(this.isDown('KeyA', 'ArrowLeft')) - Number(this.isDown('KeyD', 'ArrowRight'));
    const joystick = axis === 'forward' ? -this.joystickY
      : axis === 'side' ? this.joystickX : -this.joystickX;
    return Math.max(-1, Math.min(1, keyboard + joystick));
  }

  setJoystick(x, y) {
    this.joystickX = x;
    this.joystickY = y;
  }

  touchDown(pointerId, code) {
    this.touchPointers.set(pointerId, code);
    this.touchKeys.add(code);
    this.pressed.add(code);
  }

  touchUp(pointerId) {
    const code = this.touchPointers.get(pointerId);
    if (!code) return;
    this.touchPointers.delete(pointerId);
    if (![...this.touchPointers.values()].includes(code)) this.touchKeys.delete(code);
  }

  clear() {
    this.keys.clear();
    this.touchKeys.clear();
    this.touchPointers.clear();
    this.pressed.clear();
    this.setJoystick(0, 0);
    this.mouseX = this.mouseY = 0;
    this.dragging = false;
  }

  endFrame() {
    this.pressed.clear();
    this.mouseX = this.mouseY = 0;
  }
}
