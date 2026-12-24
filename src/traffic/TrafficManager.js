// Traffic vehicles, traffic lights, traffic police and pedestrians. All follow the RoadNetwork.
// Bangladesh drives on the LEFT.
import * as THREE from 'three';
import { Vehicle, VEHICLE_TYPES } from '../vehicles/Vehicle.js';
import { pointAlong } from '../world/RoadNetwork.js';
import { bridgeSlopeAt } from '../world/Bridge.js';
import { Builder, seeded } from '../world/Builder.js';
import {
  advanceTrafficSpeed, canEnterIntersection, chooseAvailableRoad, connectedRoadChoices, frontDistanceToCrossing,
  intersectionStopBuffer, trafficSpawnRange,
  hasCircleCollision, intersectionApproachSpeed, lanePosition, makeTurnTransition,
  safeFollowingSpeed, shouldCommitOnYellow, stopAtLine, trafficRecoveryDue, turnPoint,
  updateProgress, vehicleBodyCircles, vehicleExtentAlong,
} from './trafficSafety.js';

const SIGNAL_NODES = ['C12', 'C22', 'C11', 'C23'];
const POLICE_NODES = ['C12', 'C22'];
const CITY_MIX = ['rickshaw', 'car', 'auto', 'rickshaw', 'motorcycle', 'bus', 'car', 'auto', 'truck', 'rickshaw', 'motorcycle'];
const VILLAGE_MIX = ['rickshaw', 'van', 'bicycle', 'motorcycle', 'tractor', 'rickshaw'];
const GREEN_DURATION = 10;
const YELLOW_DURATION = 3;
const CYCLE = 2 * (GREEN_DURATION + YELLOW_DURATION);

export class TrafficManager {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.net = world.net;
    this.random = seeded(99);
    this.time = 0;
    this.agents = [];
    this.pedestrians = [];
    this.lamps = [];
    this.officers = [];
    this.spawnVehicles(22, 'city', CITY_MIX);
    this.spawnVehicles(8, 'village', VILLAGE_MIX);
    this.spawnPedestrians(50);
    this.addSignals();
  }

  spawnVehicles(count, area, mix) {
    const edges = this.net.edges.filter((e) => this.net.nodes.get(e.a).area === area);
    let made = 0;
    for (let tries = 0; tries < 2000 && made < count; tries++) {
      const type = mix[made % mix.length];
      const edge = edges[Math.floor(this.random() * edges.length)];
      if (!this.net.allows(edge, type)) continue;
      const forward = this.random() < 0.5;
      const startNode = forward ? edge.a : edge.b;
      const endNode = forward ? edge.b : edge.a;
      const start = lanePosition(edge, forward, 0);
      const end = lanePosition(edge, forward, edge.length);
      const spec = VEHICLE_TYPES[type];
      const range = trafficSpawnRange(
        edge.length,
        intersectionStopBuffer(spec, start.heading, start, this.net.nodes.get(startNode).area === 'city'),
        intersectionStopBuffer(spec, end.heading, end, this.net.nodes.get(endNode).area === 'city'),
      );
      if (!range) continue;
      const agent = {
        edge, forward, s: range.minimum + this.random() * (range.maximum - range.minimum),
        speed: 0, laneOffset: 1, area, nextEdge: null, stalledFor: 0,
        signalCommitNode: null, reservedNode: null,
      };
      const p = this.lanePoint(agent);
      // Keep new traffic clear of junctions, other traffic and the player's spawn.
      if (Math.hypot(p.x + 125, p.z) < 25) continue;
      agent.vehicle = new Vehicle(type, p.x, p.z, p.heading, made);
      agent.vehicle.position.y = this.world.groundHeight(p.x, p.z);
      const body = agent.vehicle.circles();
      if (this.agents.some((o) => hasCircleCollision(body, o.vehicle.circles(), 3))) continue;
      agent.vehicle.setOccupied(true);
      this.scene.add(agent.vehicle.mesh);
      this.agents.push(agent);
      made++;
    }
  }

  // Position in the left lane at distance s along the agent's road
  lanePoint(agent) {
    if (agent.turnTransition && agent.s < agent.turnTransition.length) {
      return turnPoint(agent.turnTransition, agent.s);
    }
    return lanePosition(agent.edge, agent.forward, agent.s, agent.laneOffset);
  }

  greenAxis() {
    const t = this.time % CYCLE;
    if (t < GREEN_DURATION) return 'x';
    if (t < GREEN_DURATION + YELLOW_DURATION) return null;
    if (t < 2 * GREEN_DURATION + YELLOW_DURATION) return 'z';
    return null;
  }

  yellowAxis() {
    const t = this.time % CYCLE;
    if (t >= GREEN_DURATION && t < GREEN_DURATION + YELLOW_DURATION) return 'x';
    if (t >= 2 * GREEN_DURATION + YELLOW_DURATION) return 'z';
    return null;
  }

  hasYellowClearance(axis) {
    return !!axis && this.agents.some((agent) => {
      const nodeId = agent.reservedNode || agent.signalCommitNode;
      if (!SIGNAL_NODES.includes(nodeId)) return false;
      const p = this.lanePoint(agent);
      return (Math.abs(p.dx) > Math.abs(p.dz) ? 'x' : 'z') === axis;
    });
  }

  update(dt, playerCircles) {
    if (!this.hasYellowClearance(this.yellowAxis())) this.time += dt;
    const green = this.greenAxis();
    const yellow = this.yellowAxis();
    for (const a of this.agents) {
      const v = a.vehicle;
      const p = this.lanePoint(a);
      let target = Math.min(a.edge.speed, v.spec.speed * (a.edge.type === 'mud' ? v.spec.mud : 0.7));
      if (this.world.raining && a.edge.type === 'mud') target *= 0.7;
      const endNode = a.forward ? a.edge.b : a.edge.a;
      const toEnd = a.edge.length - a.s;
      const obstacles = playerCircles.concat(this.agents
        .filter((o) => o !== a).flatMap((o) => o.vehicle.circles()))
        .filter((circle) => circle.y === undefined ||
          Math.abs(circle.y - this.world.groundHeight(v.position.x, v.position.z)) < 2.5);
      const front = vehicleExtentAlong(v.spec, p.heading, p);
      const blockers = obstacles.map((c) => {
        const rx = c.x - v.position.x, rz = c.z - v.position.z;
        const ahead = rx * p.dx + rz * p.dz;
        const side = Math.abs(rx * p.dz - rz * p.dx);
        return { circle: c, ahead, side, gap: ahead - front - c.r - 2 };
      }).filter((o) => o.ahead > 0 && o.ahead < 28 && o.side < v.spec.width / 2 + o.circle.r + 0.2)
        .sort((x, y) => x.gap - y.gap);
      const blocker = blockers[0];
      if (blocker) target = Math.min(target, safeFollowingSpeed(blocker.gap));
      let waitingReason = blocker && safeFollowingSpeed(blocker.gap) < 0.2 ? 'obstacle' : null;

      if (!a.nextEdge && toEnd < 18) a.nextEdge = this.selectNextRoad(a, endNode, obstacles);
      if (trafficRecoveryDue(a) && ['exit', 'junction', 'obstacle'].includes(a.waitingReason)) {
        a.nextEdge = this.selectNextRoad(a, endNode, obstacles, a.nextEdge);
        a.stalledFor = 0;
      }

      const signalized = SIGNAL_NODES.includes(endNode);
      const exitBlocked = a.nextEdge
        ? this.exitLaneBlocked(a, endNode, a.nextEdge, obstacles)
        : true;
      const intersectionOccupied = this.agents.some((other) =>
        other !== a && (other.junctionNode === endNode ||
          other.reservedNode === endNode || other.signalCommitNode === endNode));
      const reserved = a.reservedNode === endNode;
      const approachAxis = Math.abs(p.dx) > Math.abs(p.dz) ? 'x' : 'z';
      const greenForRoad = green === approachAxis;
      const yellowForRoad = yellow === approachAxis;
      const node = this.net.nodes.get(endNode);
      const hasCrossing = node.area === 'city';
      const stopBuffer = intersectionStopBuffer(v.spec, p.heading, p, hasCrossing);
      const distanceToCrossing = hasCrossing
        ? frontDistanceToCrossing(toEnd, front)
        : Infinity;
      const retainedCommit = a.signalCommitNode === endNode &&
        shouldCommitOnYellow(distanceToCrossing, a.speed);
      const newCommit = signalized && yellowForRoad && !exitBlocked && !intersectionOccupied && !blocker &&
        shouldCommitOnYellow(distanceToCrossing, a.speed);
      const signalCommit = retainedCommit || newCommit;
      if (signalCommit) a.signalCommitNode = endNode;
      else if (a.signalCommitNode === endNode) a.signalCommitNode = null;
      const mayEnter = canEnterIntersection({
        signalized, green: greenForRoad || signalCommit || reserved,
        occupied: !reserved && intersectionOccupied, exitBlocked: !reserved && exitBlocked,
      });
      if (toEnd < 18) target = Math.min(target, 5);
      if (!mayEnter) {
        target = Math.min(target, intersectionApproachSpeed(toEnd, stopBuffer));
        if (signalized && !greenForRoad && !signalCommit) waitingReason = 'signal';
        else if (exitBlocked) waitingReason = 'exit';
        else if (intersectionOccupied) waitingReason = 'junction';
        else waitingReason = 'junction';
      }

      a.speed = advanceTrafficSpeed(a.speed, target, v.spec.accel, dt);

      const previous = {
        edge: a.edge, forward: a.forward, s: a.s, turnTransition: a.turnTransition,
        nextEdge: a.nextEdge, junctionNode: a.junctionNode,
        signalCommitNode: a.signalCommitNode, reservedNode: a.reservedNode,
      };
      let nextS = a.s + a.speed * dt;
      if (!mayEnter) {
        const stopped = stopAtLine(a.s, nextS, a.edge.length, stopBuffer);
        nextS = stopped.distance;
        if (stopped.stopped) a.speed = 0;
      } else if (nextS >= a.edge.length) {
        this.chooseNextRoad(a, endNode, nextS - a.edge.length);
        nextS = a.s;
        a.junctionNode = endNode;
        a.signalCommitNode = null;
        a.reservedNode = null;
      } else if (mayEnter && nextS >= a.edge.length - stopBuffer) {
        a.signalCommitNode = null;
        a.reservedNode = endNode;
      }
      a.s = nextS;
      let next = this.lanePoint(a);
      const proposedBody = v.circles(next.x, next.z, next.heading);
      if (hasCircleCollision(proposedBody, obstacles)) {
        Object.assign(a, previous);
        a.speed = 0;
        next = this.lanePoint(a);
        waitingReason = 'obstacle';
      }
      if (a.turnTransition && a.s >= a.turnTransition.length) a.turnTransition = null;
      v.position.x = next.x;
      v.position.z = next.z;
      v.position.y = this.world.groundHeight(next.x, next.z);
      v.heading = next.heading;
      v.mesh.rotation.set(-Math.atan(bridgeSlopeAt(next.x, next.z) * Math.sin(v.heading)),
        v.heading, 0, 'YXZ');

      if (a.junctionNode) {
        const node = this.net.nodes.get(a.junctionNode);
        if (Math.hypot(v.position.x - node.x, v.position.z - node.z) > 8 + front) a.junctionNode = null;
      }
      updateProgress(a, v.position, dt, waitingReason);
    }
    this.updatePedestrians(dt, playerCircles.filter((circle) =>
      circle.y === undefined || circle.y < 2.5));
    this.updateSignals(green);
  }

  exitLaneBlocked(agent, nodeId, edge, obstacles) {
    const forward = edge.a === nodeId;
    const lane = lanePosition(edge, forward, 0, 1);
    const halfWidth = agent.vehicle.spec.width / 2;
    const clearance = halfWidth + 6;
    const downstreamBlocked = obstacles.some((c) => {
      const rx = c.x - lane.x, rz = c.z - lane.z;
      const ahead = rx * lane.dx + rz * lane.dz;
      const side = Math.abs(rx * lane.dz - rz * lane.dx);
      return ahead > -halfWidth - c.r && ahead < clearance + c.r &&
        side < halfWidth + c.r + 0.25;
    });
    if (downstreamBlocked) return true;

    const transition = makeTurnTransition(agent.edge, agent.forward, edge, nodeId);
    for (let distance = 1; distance <= transition.length; distance += 1) {
      const point = turnPoint(transition, distance);
      if (hasCircleCollision(vehicleBodyCircles(point, point.heading, agent.vehicle.spec), obstacles)) return true;
    }
    return false;
  }

  selectNextRoad(a, nodeId, obstacles, exclude = null) {
    const type = a.vehicle.type;
    const options = connectedRoadChoices(this.net, nodeId, a.edge, type);
    return chooseAvailableRoad(options,
      (edge) => this.exitLaneBlocked(a, nodeId, edge, obstacles), exclude, this.random);
  }

  chooseNextRoad(a, nodeId, excess = 0) {
    const previous = a.edge;
    const edge = a.nextEdge || this.selectNextRoad(a, nodeId, []);
    const forward = edge.a === nodeId;
    const transition = makeTurnTransition(previous, a.forward, edge, nodeId);
    a.edge = edge;
    a.forward = forward;
    a.s = excess;
    a.laneOffset = 1;
    a.nextEdge = null;
    a.turnTransition = transition;
  }

  nearest(position) {
    let best = null, bestDistance = Infinity;
    for (const agent of this.agents) {
      const v = agent.vehicle;
      const distance = Math.min(...v.circles().map((c) => Math.hypot(c.x - position.x, c.z - position.z) - c.r));
      if (distance < 2 && distance < bestDistance) { best = v; bestDistance = distance; }
    }
    return best;
  }

  removeForDriving(vehicle) {
    const index = this.agents.findIndex((agent) => agent.vehicle === vehicle);
    if (index >= 0) this.agents.splice(index, 1);
  }

  circles(near) {
    return this.agents
      .filter((a) => Math.abs(a.vehicle.position.x - near.x) < 14 && Math.abs(a.vehicle.position.z - near.z) < 14)
      .flatMap((a) => a.vehicle.circles());
  }

  person(shirt, lower, extra) {
    const b = new Builder();
    for (const x of [-0.14, 0.14]) b.box(0.2, 0.85, 0.22, lower, x, 0.43, 0);
    b.box(0.55, 0.65, 0.3, shirt, 0, 1.18, 0);
    b.box(0.34, 0.34, 0.32, '#b97a50', 0, 1.68, 0);
    b.box(0.37, 0.12, 0.35, '#171210', 0, 1.9, 0);
    extra?.(b);
    const mesh = b.mesh(false);
    this.scene.add(mesh);
    return mesh;
  }

  spawnPedestrians(count) {
    const shirts = ['#c4162c', '#1d4e89', '#e0a020', '#f4f1e6', '#7a3d8a', '#2f7d32', '#d96a8a'];
    const edges = this.net.edges.filter((e) => e.type !== 'mud' && e.id !== 'R33' && e.name !== 'Bridge Highway');
    for (let i = 0; i < count; i++) {
      const edge = edges[Math.floor(this.random() * edges.length)];
      const margin = edge.width / 2 + 4;
      this.pedestrians.push({
        mesh: this.person(shirts[i % shirts.length], i % 2 ? '#2f4a8a' : '#444a50'),
        edge, margin, s: margin + this.random() * (edge.length - 2 * margin), dir: this.random() < 0.5 ? 1 : -1,
        side: this.random() < 0.5 ? 1 : -1, speed: 0.9 + this.random() * 0.8, phase: this.random() * 6,
      });
    }
    this.updatePedestrians(0, []);
  }

  updatePedestrians(dt, playerCircles) {
    for (const p of this.pedestrians) {
      const at = pointAlong(p.edge.points, p.s);
      const off = (p.edge.width / 2 + 1.7) * p.side;
      const x = at.x + at.dz * off, z = at.z - at.dx * off;
      const blocked = playerCircles.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 0.8);
      if (!blocked) p.s += p.speed * p.dir * dt;
      if (p.s > p.edge.length - p.margin) p.dir = -1;
      if (p.s < p.margin) p.dir = 1;
      p.phase += dt * 8;
      p.mesh.position.set(x, blocked ? 0 : Math.abs(Math.sin(p.phase)) * 0.06, z);
      p.mesh.rotation.y = Math.atan2(at.dx * p.dir, at.dz * p.dir);
    }
  }

  addSignals() {
    const post = new THREE.MeshLambertMaterial({ color: 0x333333 });
    for (const id of SIGNAL_NODES) {
      const n = this.net.nodes.get(id);
      for (const [dx, dz, axis] of [[-6.5, -6.5, 'x'], [6.5, 6.5, 'x'], [6.5, -6.5, 'z'], [-6.5, 6.5, 'z']]) {
        const pole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4, 0.2), post);
        pole.position.set(n.x + dx, 2, n.z + dz);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), new THREE.MeshBasicMaterial({ color: 0xff0000 }));
        lamp.position.set(n.x + dx, 4.2, n.z + dz);
        this.scene.add(pole, lamp);
        this.lamps.push({ lamp, axis });
        this.world.solid(n.x + dx, n.z + dz, 0.3, 0.3, 4);
      }
      if (POLICE_NODES.includes(id)) {
        const officer = this.person('#3d6fa5', '#1c2a44', (b) => {
          b.box(0.42, 0.14, 0.4, '#f4f4f4', 0, 2, 0);
          b.box(0.57, 0.2, 0.32, '#e8f000', 0, 1.3, 0);
          b.box(0.15, 0.15, 0.9, '#3d6fa5', 0.35, 1.4, 0.4);
        });
        officer.position.set(n.x - 5.8, 0, n.z + 7.6);
        this.world.solid(n.x - 5.8, n.z + 7.6, 0.6, 0.6, 2);
        this.officers.push(officer);
      }
    }
  }

  updateSignals(green) {
    const yellow = this.yellowAxis();
    for (const { lamp, axis } of this.lamps) {
      lamp.material.color.set(green === axis ? 0x18d84a : yellow === axis ? 0xffc400 : 0xe0182d);
    }
    // The officer points along the road that may go
    for (const o of this.officers) o.rotation.y = green === 'x' ? Math.PI / 2 : green === 'z' ? Math.PI : o.rotation.y;
  }
}
