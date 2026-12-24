import assert from 'node:assert';
import {
  BRIDGE_END_X, BRIDGE_START_X, bridgeHeightAt, bridgeSurfaceAfterMove, groundHeightAt,
} from '../src/world/Bridge.js';

assert.strictEqual(groundHeightAt(20, 0), 0,
  'ground-level entities remain on the terrain beneath the bridge');
assert.strictEqual(groundHeightAt(20, 0, true), bridgeHeightAt(20, 0),
  'entities approaching on the bridge use the deck elevation');
assert.strictEqual(groundHeightAt(20, 6, true), 0,
  'the elevated surface does not extend beyond the deck width');

assert.strictEqual(bridgeSurfaceAfterMove(false, 20, 21, 0), false,
  'an entity already beneath the deck does not get lifted onto it');
assert.strictEqual(bridgeSurfaceAfterMove(false, BRIDGE_START_X - 0.1, BRIDGE_START_X + 0.1, 0), true,
  'approaching from the west ramp enters the elevated deck');
assert.strictEqual(bridgeSurfaceAfterMove(false, BRIDGE_END_X + 0.1, BRIDGE_END_X - 0.1, 0), true,
  'approaching from the east ramp enters the elevated deck');
assert.strictEqual(bridgeSurfaceAfterMove(true, 20, 21, 6), false,
  'leaving the deck edge drops the entity back to ground level');

console.log('Bridge level and deck boundary tests passed');
