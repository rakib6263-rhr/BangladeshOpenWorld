import assert from 'node:assert';
import { boatFitsWater, pointInRiver, roadVehicleBlockedByWater, waterwayBankSpots } from '../src/vehicles/vehicleRules.js';
import { bridgeHeightAt, bridgeSlopeAt } from '../src/world/Bridge.js';
import { RIVER_WATERWAYS } from '../src/world/RiverNetwork.js';

assert.strictEqual(roadVehicleBlockedByWater(10.2, 20), true, 'road vehicles cannot enter open water');
assert.strictEqual(roadVehicleBlockedByWater(10.2, 0), true,
  'a ground-level vehicle cannot drive through the river under the bridge');
assert.strictEqual(roadVehicleBlockedByWater(10.2, 0, true), false,
  'vehicles that entered the bridge ramp can cross the river on the deck');
assert.strictEqual(roadVehicleBlockedByWater(29.8, -16), true, 'the far bank is also protected');
assert.strictEqual(roadVehicleBlockedByWater(30.2, 20), false, 'vehicles can drive away from the bank');
assert.strictEqual(roadVehicleBlockedByWater(29.8, 20), true, 'vehicles cannot re-enter from the bank');
assert.strictEqual(roadVehicleBlockedByWater(-252, 0), true, 'cars cannot enter the city perimeter channel');
assert.strictEqual(roadVehicleBlockedByWater(264, 0), true, 'cars cannot enter the village perimeter channel');

const spec = { width: 2.4, length: 6.5 };
const radius = spec.width / 2 + 0.05;
const boatBody = (z, heading) => [-2, 0, 2].map((offset) => ({
  x: 20 + Math.sin(heading) * offset,
  z: z + Math.cos(heading) * offset,
  r: radius,
}));
assert.ok(boatFitsWater(boatBody(-3, 0), RIVER_WATERWAYS),
  'a northbound boat fits beneath the bridge');
assert.ok(boatFitsWater(boatBody(3, Math.PI), RIVER_WATERWAYS),
  'a southbound boat fits beneath the bridge');
assert.ok(bridgeHeightAt(20, 0) - (0.08 + 1.9) > 4,
  'the bridge deck has clearance above a boat cabin');
assert.strictEqual(roadVehicleBlockedByWater(11, 0, true), false,
  'cars on the bridge can use the crossing in the forward direction');
assert.strictEqual(roadVehicleBlockedByWater(29, 0, true), false,
  'cars on the bridge can use the crossing in the reverse direction');
assert.ok(bridgeHeightAt(-5, 0) > 0 && bridgeHeightAt(45, 0) > 0,
  'both bridge approaches rise gradually');
assert.ok(bridgeSlopeAt(-5, 0) > 0 && bridgeSlopeAt(45, 0) < 0,
  'vehicle pitch follows the rising and falling bridge ramps');
assert.strictEqual(bridgeHeightAt(20, 6), 0, 'the bridge elevation is limited to its road deck');

for (const [x, z, label] of [
  [20, 0, 'main river'],
  [11, 90, 'city waterfront'],
  [-258, 0, 'city perimeter'],
  [29, 90, 'village waterfront'],
  [270, 0, 'village perimeter'],
  [0, -180, 'northern connector'],
  [0, 180, 'southern connector'],
]) {
  assert.ok(pointInRiver(x, z, RIVER_WATERWAYS), `${label} is connected water`);
}
for (const [x, z] of [
  [20, -180], [-258, -180], [-258, 180], [20, 180],
  [55, -180], [270, -180], [270, 180], [55, 180],
]) {
  assert.ok(pointInRiver(x, z, RIVER_WATERWAYS), `river junction (${x}, ${z}) remains connected`);
}
assert.strictEqual(pointInRiver(8, 0, RIVER_WATERWAYS), false,
  'boats cannot leave the channel onto land');

const villageBanks = waterwayBankSpots(28.3, -24, RIVER_WATERWAYS);
assert.ok(villageBanks.some((bank) => Math.hypot(bank.x - 30.6, bank.z + 24) < 1),
  'boats can exit at the village-side river dock');
console.log('Boat navigation and bridge clearance tests passed');
