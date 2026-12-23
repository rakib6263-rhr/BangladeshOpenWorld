import assert from 'node:assert';
import { createRoadNetwork } from '../src/world/RoadNetwork.js';
import {
  advanceTrafficSpeed, canEnterIntersection, chooseAvailableRoad, connectedRoadChoices,
  hasCircleCollision, intersectionApproachSpeed, lanePosition, makeTurnTransition,
  signalStopBuffer, stopAtLine, trafficRecoveryDue, turnPoint, updateProgress, vehicleBodyCircles,
} from '../src/traffic/trafficSafety.js';

const net = createRoadNetwork();
for (const edge of net.edges) {
  const start = net.nodes.get(edge.a), end = net.nodes.get(edge.b);
  assert.deepStrictEqual(edge.points[0], { x: start.x, z: start.z });
  assert.deepStrictEqual(edge.points[edge.points.length - 1], { x: end.x, z: end.z });
  assert.ok(edge.points.length >= 2 && edge.length > 1, `${edge.id} has usable geometry`);
}

const eastRoad = net.edges.find((edge) => edge.a === 'C12' && edge.b === 'C22');
assert.ok(eastRoad, 'city grid contains an eastbound road');
const east = lanePosition(eastRoad, true, 12);
const west = lanePosition(eastRoad, false, 12);
assert.ok(east.z < 0, 'eastbound traffic keeps left on the north side');
assert.ok(west.z > 0, 'westbound traffic keeps left on the south side');
assert.ok(east.heading > 0 && east.heading < Math.PI, 'heading follows eastbound road geometry');
assert.ok(Math.abs(Math.abs(west.heading) - Math.PI / 2) < 1e-9, 'heading reverses with road travel direction');

const junction = 'C22';
const incoming = net.adjacency.get(junction).find((edge) => edge.a === 'C12' || edge.b === 'C12');
const exits = connectedRoadChoices(net, junction, incoming, 'car');
assert.ok(exits.length >= 2, 'junction offers connected turning choices');
assert.ok(exits.every((edge) => edge !== incoming && (edge.a === junction || edge.b === junction)));
assert.ok(exits.every((edge) => net.allows(edge, 'car')));
const truckExits = connectedRoadChoices(net, 'V1', net.adjacency.get('V1')[0], 'truck');
assert.ok(truckExits.every((edge) => net.allows(edge, 'truck')), 'turn choices respect vehicle road restrictions');
const available = chooseAvailableRoad(exits, (edge) => edge === exits[0], exits[1], () => 0);
assert.ok(available && available !== exits[0] && available !== exits[1], 'stalled traffic can choose a clear alternative route');
const fallback = chooseAvailableRoad(exits, () => true, exits[0], () => 0);
assert.ok(fallback && exits.includes(fallback), 'blocked exits retain a connected route rather than teleporting');

assert.strictEqual(canEnterIntersection({ signalized: true, green: false, occupied: false, exitBlocked: false }), false);
assert.strictEqual(canEnterIntersection({ signalized: false, green: false, occupied: false, exitBlocked: false }), true);
assert.strictEqual(canEnterIntersection({ signalized: false, green: true, occupied: true, exitBlocked: false }), false);
assert.strictEqual(canEnterIntersection({ signalized: false, green: true, occupied: false, exitBlocked: true }), false);
assert.strictEqual(intersectionApproachSpeed(5, 5), 0);
assert.ok(intersectionApproachSpeed(10, 5) > 0, 'approach braking permits movement when clear');
for (const length of [4.2, 7.5, 9.5]) {
  assert.ok(signalStopBuffer(length) - length / 2 > 6.1,
    `vehicle body of length ${length} stops before the painted zebra crossing`);
}
const stoppedBus = stopAtLine(40, 51, 60, signalStopBuffer(9.5));
assert.ok(stoppedBus.distance >= 40, 'red-light handling never moves a vehicle backwards');
assert.ok(stoppedBus.distance <= 60 - signalStopBuffer(9.5), 'red-light handling clamps before the vehicle-specific stop line');
assert.strictEqual(stopAtLine(49, 51, 60, signalStopBuffer(9.5)).distance, 49,
  'an already-overshot vehicle is held in place instead of teleported backwards');

const turn = {
  start: { x: -2.5, z: 0 }, control1: { x: 0, z: 0 },
  control2: { x: 0, z: -5 }, end: { x: 0, z: -8 }, length: 8,
};
const turnStart = turnPoint(turn, 0), turnEnd = turnPoint(turn, turn.length);
assert.deepStrictEqual({ x: turnStart.x, z: turnStart.z }, turn.start);
assert.deepStrictEqual({ x: turnEnd.x, z: turnEnd.z }, turn.end);
assert.ok(turnEnd.dz < 0 && Math.abs(turnEnd.dx) < 1e-9, 'turn exits aligned to its connected road');
const southbound = net.adjacency.get(junction).find((edge) => edge.b === 'C23' || edge.a === 'C23');
const roadTurn = makeTurnTransition(eastRoad, true, southbound, junction);
const roadTurnEnd = turnPoint(roadTurn, roadTurn.length);
const exitDirection = lanePosition(southbound, southbound.a === junction, 1);
assert.ok(Math.abs(roadTurnEnd.heading - exitDirection.heading) < 0.05, 'intersection turn follows the connected exit direction');
assert.strictEqual(vehicleBodyCircles(roadTurnEnd, roadTurnEnd.heading, { width: 2, length: 4.2 }).length, 2);

const obstacle = [{ x: 0, z: 0, r: 1 }];
assert.ok(hasCircleCollision([{ x: 1.5, z: 0, r: 1 }], obstacle), 'colliding path is rejected');
assert.ok(!hasCircleCollision([{ x: 3, z: 0, r: 1 }], obstacle), 'clear path remains available');

const agent = {};
updateProgress(agent, { x: 0, z: 0 }, 1, 'junction');
updateProgress(agent, { x: 0, z: 0 }, 15, 'junction');
assert.ok(trafficRecoveryDue(agent, 15), 'non-signal stalls trigger safe recovery');
agent.stalledFor = 15;
agent.waitingReason = 'signal';
assert.ok(!trafficRecoveryDue(agent, 15), 'red-light waits are not misclassified as deadlocks');
updateProgress(agent, { x: 1, z: 0 }, 0.1, null);
assert.strictEqual(agent.stalledFor, 0, 'real progress clears the stall timer');
updateProgress(agent, { x: 1.1, z: 0 }, 1, 'obstacle');
assert.strictEqual(agent.stalledFor, 1, 'slow continuous motion does not look like a deadlock');
assert.strictEqual(advanceTrafficSpeed(0, 5, 4, 0.1), 0.4, 'traffic resumes acceleration when its path clears');
assert.ok(Math.abs(advanceTrafficSpeed(2, 0, 4, 0.1) - 0.6) < 1e-9, 'traffic brakes smoothly for a blocked path');

console.log('Traffic route, lane, intersection, collision and recovery tests passed');
