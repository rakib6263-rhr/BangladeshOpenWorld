import { pointAlong, ZEBRA_CROSSING_DEPTH, ZEBRA_CROSSING_OFFSET } from '../world/RoadNetwork.js';

const STOP_LINE_MARGIN = 1.25;
const SIGNAL_DECELERATION = 14;
const YELLOW_REACTION_TIME = 0.05;

export function safeFollowingSpeed(clearance, deceleration = 8) {
  return Math.sqrt(2 * deceleration * Math.max(0, clearance));
}

export function intersectionApproachSpeed(distanceToNode, stopBuffer, deceleration = SIGNAL_DECELERATION) {
  return Math.sqrt(2 * deceleration * Math.max(0, distanceToNode - stopBuffer));
}

export function vehicleExtentAlong(spec, heading, direction) {
  const directionLength = Math.hypot(direction.dx, direction.dz);
  const along = Math.abs(Math.sin(heading) * direction.dx + Math.cos(heading) * direction.dz) / directionLength;
  const across = Math.abs(Math.sin(heading) * direction.dz - Math.cos(heading) * direction.dx) / directionLength;
  return along * spec.length / 2 + across * spec.width / 2;
}

export function frontDistanceToCrossing(distanceToNode, frontExtent) {
  const crossingFarEdge = ZEBRA_CROSSING_OFFSET + ZEBRA_CROSSING_DEPTH / 2;
  return distanceToNode - crossingFarEdge - frontExtent;
}

export function intersectionStopBuffer(spec, heading, direction, hasCrossing) {
  const crossingFarEdge = hasCrossing ? ZEBRA_CROSSING_OFFSET + ZEBRA_CROSSING_DEPTH / 2 : 0;
  return vehicleExtentAlong(spec, heading, direction) + crossingFarEdge + STOP_LINE_MARGIN;
}

export function trafficSpawnRange(edgeLength, startBuffer, endBuffer, minimumClearance = 12) {
  const minimum = Math.max(minimumClearance, startBuffer);
  const maximum = edgeLength - Math.max(minimumClearance, endBuffer);
  return maximum > minimum ? { minimum, maximum } : null;
}

export function shouldCommitOnYellow(distanceToCrossing, speed, deceleration = SIGNAL_DECELERATION) {
  const stoppingDistance = speed * speed / (2 * deceleration) + speed * YELLOW_REACTION_TIME;
  return distanceToCrossing <= 0 || distanceToCrossing <= stoppingDistance;
}

export function stopAtLine(currentDistance, nextDistance, roadLength, stopBuffer) {
  const stopDistance = roadLength - stopBuffer;
  return nextDistance > stopDistance
    ? { distance: Math.max(currentDistance, stopDistance), stopped: true }
    : { distance: nextDistance, stopped: false };
}

export function canEnterIntersection({ signalized, green, occupied, exitBlocked }) {
  return (!signalized || green) && !occupied && !exitBlocked;
}

export function connectedRoadChoices(net, nodeId, incoming, vehicle) {
  const choices = (net.adjacency.get(nodeId) || [])
    .filter((edge) => edge !== incoming && net.allows(edge, vehicle));
  return choices.length ? choices : [incoming];
}

export function chooseAvailableRoad(options, isBlocked, exclude, random) {
  const clear = options.filter((edge) => edge !== exclude && !isBlocked(edge));
  if (clear.length) return clear[Math.floor(random() * clear.length)];
  const alternate = options.filter((edge) => edge !== exclude);
  const fallback = alternate.length ? alternate : options;
  return fallback.length ? fallback[Math.floor(random() * fallback.length)] : null;
}

export function advanceTrafficSpeed(speed, target, acceleration, dt, deceleration = 14) {
  const delta = Math.max(-deceleration * dt, Math.min(acceleration * dt, target - speed));
  return Math.max(0, speed + delta);
}

export function lanePosition(edge, forward, distance, laneOffset = 1) {
  const p = pointAlong(edge.points, forward ? distance : edge.length - distance);
  const dx = forward ? p.dx : -p.dx, dz = forward ? p.dz : -p.dz;
  const offset = edge.width / 4 * laneOffset;
  return {
    x: p.x + dz * offset,
    z: p.z - dx * offset,
    dx, dz,
    heading: Math.atan2(dx, dz),
  };
}

export function makeTurnTransition(incomingEdge, incomingForward, outgoingEdge, nodeId, length = 8) {
  const incoming = lanePosition(incomingEdge, incomingForward, incomingEdge.length, 1);
  const forward = outgoingEdge.a === nodeId;
  const outgoing = lanePosition(outgoingEdge, forward, 0, 1);
  const turnLength = Math.min(length, outgoingEdge.length / 3);
  const end = lanePosition(outgoingEdge, forward, turnLength, 1);
  return {
    start: { x: incoming.x, z: incoming.z },
    control1: { x: incoming.x + incoming.dx * 2.7, z: incoming.z + incoming.dz * 2.7 },
    control2: { x: end.x - outgoing.dx * 2.7, z: end.z - outgoing.dz * 2.7 },
    end: { x: end.x, z: end.z }, length: turnLength,
  };
}

export function vehicleBodyCircles(position, heading, spec) {
  const radius = spec.width / 2 + 0.05;
  const reach = Math.max(0, spec.length / 2 - radius);
  const count = Math.max(2, Math.ceil(reach / radius) + 1);
  return Array.from({ length: count }, (_, index) => {
    const offset = -reach + (2 * reach * index) / (count - 1);
    return {
      r: radius,
      x: position.x + Math.sin(heading) * offset,
      z: position.z + Math.cos(heading) * offset,
    };
  });
}

export function hasCircleCollision(body, obstacles, margin = 0.05) {
  return body.some((a) => obstacles.some((b) =>
    Math.hypot(a.x - b.x, a.z - b.z) < a.r + b.r + margin));
}

export function updateProgress(agent, position, dt, waitingReason = null) {
  if (!agent.progressAnchor) {
    agent.progressAnchor = { x: position.x, z: position.z };
    agent.stalledFor = 0;
  } else if (Math.hypot(position.x - agent.progressAnchor.x, position.z - agent.progressAnchor.z) >= 0.8) {
    agent.progressAnchor = { x: position.x, z: position.z };
    agent.stalledFor = 0;
  } else {
    agent.stalledFor = (agent.stalledFor || 0) + dt;
  }
  agent.waitingReason = waitingReason;
  return agent.stalledFor;
}

export function trafficRecoveryDue(agent, timeout = 15) {
  return agent.stalledFor >= timeout && agent.waitingReason !== 'signal';
}

export function turnPoint(transition, distance) {
  const t = Math.max(0, Math.min(1, distance / transition.length));
  const u = 1 - t;
  const { start, control1, control2, end } = transition;
  const x = u * u * u * start.x + 3 * u * u * t * control1.x +
    3 * u * t * t * control2.x + t * t * t * end.x;
  const z = u * u * u * start.z + 3 * u * u * t * control1.z +
    3 * u * t * t * control2.z + t * t * t * end.z;
  const dx = 3 * u * u * (control1.x - start.x) + 6 * u * t * (control2.x - control1.x) +
    3 * t * t * (end.x - control2.x);
  const dz = 3 * u * u * (control1.z - start.z) + 6 * u * t * (control2.z - control1.z) +
    3 * t * t * (end.z - control2.z);
  return { x, z, dx, dz, heading: Math.atan2(dx, dz) };
}
