// Remembers which keys are held and how far the mouse moved.
export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set(); // keys pressed since the last frame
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
    // Browsers can refuse this; dragging with the mouse button still works then.
    try { this.canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* not supported */ }
  }

  isDown(...codes) { return codes.some((code) => this.keys.has(code)); }

  clear() {
    this.keys.clear();
    this.pressed.clear();
    this.mouseX = this.mouseY = 0;
    this.dragging = false;
  }

  endFrame() {
    this.pressed.clear();
    this.mouseX = this.mouseY = 0;
  }
}
