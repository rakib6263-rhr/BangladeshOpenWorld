import assert from 'node:assert';
import { resolveCircleCollisions } from '../src/player/collision.js';

const obstacle = { x: 0, z: 0, r: 1 };
const overlap = resolveCircleCollisions(0, 0, 0.5, [obstacle]);
assert.ok(Math.hypot(overlap.x, overlap.z) >= 1.5 - 1e-9, 'exact-centre overlaps are resolved');

const pushedFromMotion = resolveCircleCollisions(0, 0, 0.5, [obstacle], { x: -0.5, z: 0 });
assert.ok(pushedFromMotion.x < 0, 'overlap resolution preserves the approach side');

const clear = resolveCircleCollisions(3, 0, 0.5, [obstacle]);
assert.deepStrictEqual(clear, { x: 3, z: 0 });
console.log('Player and vehicle circle collision tests passed');
