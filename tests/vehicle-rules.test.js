import assert from 'node:assert';
import { boatBounds, roadVehicleBlockedByWater } from '../src/vehicles/vehicleRules.js';

assert.strictEqual(roadVehicleBlockedByWater(9, 10.2, 20), true, 'road vehicles cannot enter open water');
assert.strictEqual(roadVehicleBlockedByWater(9, 10.2, 0), false, 'the marked bridge remains traversable');
assert.strictEqual(roadVehicleBlockedByWater(31, 29.8, -16), true, 'the far bank is also protected');
assert.strictEqual(roadVehicleBlockedByWater(30, 30.2, 20), false, 'vehicles can drive away from the bank');
assert.strictEqual(roadVehicleBlockedByWater(30, 29.8, 20), true, 'vehicles cannot re-enter from the bank');

const spec = { width: 2.4, length: 6.5 };
const northBounds = boatBounds(-1, { minZ: -168, maxZ: 168 }, spec);
const southBounds = boatBounds(1, { minZ: -168, maxZ: 168 }, spec);
assert.ok(northBounds.minX > 10 && northBounds.maxX < 30);
assert.ok(northBounds.maxZ < -8, 'boat hull remains clear of the bridge');
assert.ok(southBounds.minZ > 8, 'south-bank boat hull remains clear of the bridge');
assert.ok(northBounds.minZ > -175 && southBounds.maxZ < 175);
console.log('Boat and road-water boundary tests passed');
