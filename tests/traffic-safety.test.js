import assert from 'node:assert';
import { hasCircleCollision, safeFollowingSpeed } from '../src/traffic/trafficSafety.js';

assert.strictEqual(safeFollowingSpeed(0), 0);
assert.strictEqual(safeFollowingSpeed(-3), 0, 'negative clearance requires a stop');
assert.ok(Math.abs(safeFollowingSpeed(8) - Math.sqrt(128)) < 1e-9);
assert.ok(safeFollowingSpeed(2) < safeFollowingSpeed(8), 'traffic slows as the safe gap shrinks');
assert.ok(hasCircleCollision([{ x: 0, z: 0, r: 1 }], [{ x: 1.9, z: 0, r: 1 }]));
assert.ok(!hasCircleCollision([{ x: 0, z: 0, r: 1 }], [{ x: 2.2, z: 0, r: 1 }]));
console.log('Traffic following-distance tests passed');
