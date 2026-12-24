import assert from 'node:assert';
import { InputManager } from '../src/systems/InputManager.js';

const input = Object.create(InputManager.prototype);
Object.assign(input, {
  keys: new Set(['KeyD']),
  touchKeys: new Set(),
  touchPointers: new Map(),
  pressed: new Set(),
  joystickX: 0,
  joystickY: 0,
});

input.touchDown(1, 'KeyA');
input.touchDown(2, 'KeyW');
input.touchDown(3, 'KeyW');
assert.strictEqual(input.getAxis('forward'), 1, 'forward input works while multiple touch controls are held');
assert.strictEqual(input.getAxis('side'), 0, 'opposing keyboard and touch steering cancel');

input.touchUp(2);
assert.strictEqual(input.isDown('KeyW'), true, 'releasing one pointer preserves another pointer holding the same control');
input.touchUp(3);
assert.strictEqual(input.isDown('KeyW'), false, 'forward control releases when its final pointer lifts');
assert.strictEqual(input.getAxis('steer'), 0, 'opposing touch and keyboard steering cancel');
input.touchUp(1);
assert.strictEqual(input.getAxis('steer'), -1, 'keyboard steering continues when the touch control is released');

input.setJoystick(0.5, -0.75);
assert.strictEqual(input.getAxis('forward'), 0.75, 'joystick provides analog forward movement');
assert.strictEqual(input.getAxis('side'), 1, 'joystick and keyboard movement combine without exceeding full input');
console.log('Keyboard and simultaneous touch input tests passed');
