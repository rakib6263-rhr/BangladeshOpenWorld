import { createRoadNetwork } from '../src/world/RoadNetwork.js';
import { findRoute, progressOnRoute } from '../src/navigation/RoutePlanner.js';
import assert from 'node:assert';

const net = createRoadNetwork();
assert.deepStrictEqual(net.validate(), []);

// City to village
const trip = findRoute(net, { x: -220, z: -120 }, { x: 195, z: -90 }, 'car');
assert.ok(!trip.error && trip.length > 400, 'city to village');
console.log('city-village', Math.round(trip.length), trip.maneuvers.map((m) => m.text));

// Heading east then going south must be a right turn
const right = findRoute(net, { x: -200, z: -60 }, { x: -160, z: -20 }, 'car');
assert.strictEqual(right.maneuvers[0].text, 'Turn right');
const left = findRoute(net, { x: -200, z: -60 }, { x: -160, z: -100 }, 'car');
assert.strictEqual(left.maneuvers[0].text, 'Turn left');

// Trucks may not use mud lanes
assert.ok(findRoute(net, { x: -200, z: 0 }, { x: 195, z: -90 }, 'truck').error);
// Same road, too far from roads, progress
assert.ok(Math.abs(findRoute(net, { x: -200, z: 0 }, { x: -180, z: 0 }).length - 20) < 0.1);
assert.ok(findRoute(net, { x: 600, z: 600 }, { x: 0, z: 0 }).error);
assert.ok(progressOnRoute(trip, -190, -90).offRoute > 14);

// A broken network is reported
net.addNode('LONE', 500, 500, 'city');
assert.ok(net.validate().some((p) => p.includes('LONE')));
console.log('All road and route tests passed');
