import * as THREE from 'three';
import { Builder } from '../world/Builder.js';
import { bridgeSurfaceAfterMove, bridgeSlopeAt } from '../world/Bridge.js';
import { resolveCollisions, resolveCircleCollisions } from '../player/collision.js';
import { boatFitsWater, roadVehicleBlockedByWater } from './vehicleRules.js';

// speed in metres/second. mud = how much speed is kept on muddy roads.
export const VEHICLE_TYPES = {
  car:        { name: 'Car', speed: 22, accel: 8, turn: 1.9, width: 2, length: 4.2, mud: 0.45 },
  motorcycle: { name: 'Motorcycle', speed: 24, accel: 11, turn: 2.6, width: 0.8, length: 2, mud: 0.45 },
  bus:        { name: 'Bus', speed: 16, accel: 4, turn: 1.1, width: 2.8, length: 9.5, mud: 0.3 },
  truck:      { name: 'Truck', speed: 15, accel: 3.5, turn: 1.1, width: 2.7, length: 7.5, mud: 0.4 },
  rickshaw:   { name: 'Rickshaw', speed: 6, accel: 3, turn: 2.2, width: 1.3, length: 2.6, mud: 0.6 },
  auto:       { name: 'CNG Auto-rickshaw', speed: 13, accel: 6, turn: 2.3, width: 1.5, length: 2.8, mud: 0.45 },
  bicycle:    { name: 'Bicycle', speed: 8, accel: 4, turn: 2.6, width: 0.6, length: 1.8, mud: 0.55 },
  tractor:    { name: 'Tractor', speed: 9, accel: 3.5, turn: 1.7, width: 2.2, length: 3.8, mud: 0.95 },
  van:        { name: 'Cargo Van (cycle)', speed: 6, accel: 2.5, turn: 2.1, width: 1.4, length: 3, mud: 0.6 },
  boat:       { name: 'Passenger Boat', speed: 8, accel: 2.8, turn: 1.1, width: 2.4, length: 6.5, mud: 1 },
};

const material = new THREE.MeshLambertMaterial({ vertexColors: true });
const geometries = new Map();
const DEFAULT_DRIVER_APPEARANCE = { shirt: '#e8e8e8', trousers: '#2f4a8a', skin: '#b97a50', hair: '#171210' };

// One merged model per type and colour, shared between all copies
function model(type, color, occupied, appearance = DEFAULT_DRIVER_APPEARANCE) {
  const riderKey = occupied ? Object.values(appearance).join('') : '';
  const key = type + color + occupied + riderKey;
  if (geometries.has(key)) return geometries.get(key);
  const b = new Builder();
  const wheel = (x, z, r, w = 0.25) => {
    b.cylinder(r, w, '#141414', x, r, z, 0, 0, Math.PI / 2);
    b.cylinder(r * 0.4, w + 0.04, '#b8bcc0', x, r, z, 0, 0, Math.PI / 2);
  };
  const lights = (w, y, z) => {
    for (const x of [-w, w]) { b.box(0.3, 0.2, 0.06, '#fff2a8', x, y, z); b.box(0.3, 0.2, 0.06, '#d61f1f', x, y, -z); }
  };
  const rider = (x, y, z) => {
    b.box(0.45, 0.6, 0.3, appearance.shirt, x, y + 0.3, z);
    b.box(0.3, 0.3, 0.3, appearance.skin, x, y + 0.76, z);
    b.box(0.32, 0.1, 0.32, appearance.hair, x, y + 0.94, z);
  };
  if (type === 'car') {
    b.box(1.9, 0.6, 4.2, color, 0, 0.7, 0);
    b.box(1.75, 0.65, 2.1, '#27333d', 0, 1.3, -0.25);
    b.box(1.8, 0.1, 1.9, color, 0, 1.68, -0.25);
    lights(0.6, 0.75, 2.11);
    for (const x of [-0.95, 0.95]) for (const z of [-1.35, 1.35]) wheel(x, z, 0.38);
  } else if (type === 'bus') {
    b.box(2.7, 2.3, 9.5, color, 0, 1.75, 0);
    b.box(2.74, 0.8, 8.4, '#27333d', 0, 2.2, -0.2);
    b.box(2.4, 1.1, 0.06, '#27333d', 0, 2.2, 4.76);
    b.box(2.75, 0.25, 9.55, '#f4f1e6', 0, 1.35, 0);
    b.box(2.2, 0.2, 7, '#cfcabb', 0, 3, 0);
    lights(1, 0.95, 4.76);
    for (const x of [-1.3, 1.3]) for (const z of [-3, 3]) wheel(x, z, 0.55, 0.35);
  } else if (type === 'truck') {
    b.box(2.5, 2, 2, color, 0, 1.75, 2.6);
    b.box(2.2, 0.8, 0.06, '#27333d', 0, 2.2, 3.62);
    b.box(2.6, 0.3, 7.4, '#333', 0, 0.8, 0);
    b.box(2.6, 1.6, 4.8, '#c8892e', 0, 1.75, -1.2);
    for (let z = -3.2; z < 1; z += 0.8) b.box(2.66, 1.3, 0.15, ['#1f8a5b', '#c4162c'][Math.round((z + 3.2) / 0.8) % 2], 0, 1.75, z);
    b.box(2.4, 0.5, 0.2, '#f0c33c', 0, 2.95, 3.3);
    lights(0.9, 1, 3.72);
    for (const x of [-1.25, 1.25]) for (const z of [-2.6, -1.3, 2.6]) wheel(x, z, 0.55, 0.35);
  } else if (type === 'motorcycle') {
    wheel(0, 0.75, 0.38, 0.14); wheel(0, -0.75, 0.38, 0.14);
    b.box(0.3, 0.3, 1.3, color, 0, 0.7, 0);
    b.box(0.28, 0.12, 0.7, '#181818', 0, 0.9, -0.25);
    b.box(0.08, 0.6, 0.08, '#999', 0, 0.8, 0.65, -0.3);
    b.box(0.7, 0.07, 0.07, '#222', 0, 1.12, 0.55);
  } else if (type === 'bicycle') {
    wheel(0, 0.65, 0.36, 0.06); wheel(0, -0.65, 0.36, 0.06);
    b.box(0.06, 0.06, 1.1, color, 0, 0.7, 0);
    b.box(0.06, 0.6, 0.06, color, 0, 0.62, -0.3);
    b.box(0.06, 0.75, 0.06, color, 0, 0.7, 0.55, -0.25);
    b.box(0.6, 0.05, 0.05, '#222', 0, 1.1, 0.45);
    b.box(0.18, 0.08, 0.35, '#222', 0, 0.95, -0.32);
  } else if (type === 'rickshaw' || type === 'van') {
    wheel(0, 1.05, 0.42, 0.08); wheel(-0.65, -0.75, 0.42, 0.08); wheel(0.65, -0.75, 0.42, 0.08);
    b.box(0.08, 0.08, 1.7, '#333', 0, 0.75, 0.25);
    b.box(0.6, 0.06, 0.06, '#333', 0, 1.15, 0.9);
    b.box(0.06, 0.7, 0.06, '#333', 0, 0.75, 0.95, -0.2);
    if (type === 'rickshaw') {
      b.box(1.2, 0.3, 0.7, '#b3202e', 0, 0.95, -0.75);
      b.box(1.2, 0.8, 0.12, color, 0, 1.45, -1.1);
      b.box(1.3, 0.1, 0.9, color, 0, 2.15, -0.95, -0.25);            // painted hood
      b.box(1.3, 0.55, 0.08, '#f0c33c', 0, 1.85, -1.3);
      b.box(1.3, 0.15, 0.09, '#1f8a5b', 0, 1.85, -1.31);
    } else {
      b.box(1.3, 0.15, 1.7, '#8b5a2b', 0, 0.9, -0.65);
      for (const x of [-0.62, 0.62]) b.box(0.08, 0.3, 1.7, '#8b5a2b', x, 1.1, -0.65);
      b.box(0.7, 0.45, 0.7, '#c9b27a', 0, 1.2, -0.9);
    }
  } else if (type === 'auto') {
    wheel(0, 1.05, 0.33, 0.2); wheel(-0.65, -0.8, 0.33, 0.2); wheel(0.65, -0.8, 0.33, 0.2);
    b.box(1.45, 0.6, 2.1, color, 0, 0.7, -0.25);
    b.box(0.8, 0.8, 0.7, color, 0, 0.8, 1);
    for (const x of [-0.68, 0.68]) for (const z of [-1.2, 0.65]) b.box(0.08, 0.9, 0.08, '#c8c8c8', x, 1.45, z);
    b.box(1.5, 0.14, 2.2, '#f0c33c', 0, 1.95, -0.25);
    b.box(1.3, 0.8, 0.08, color, 0, 1.4, -1.25);
    b.box(0.6, 0.5, 0.05, '#27333d', 0, 1.5, 0.75);
  } else if (type === 'tractor') {
    for (const x of [-1, 1]) { wheel(x, -0.9, 0.9, 0.45); wheel(x * 0.8, 1.35, 0.45, 0.3); }
    b.box(0.9, 0.8, 2.4, color, 0, 1.15, 0.7);
    b.box(1.4, 0.3, 1.4, color, 0, 1.15, -0.8);
    b.box(0.5, 0.6, 0.15, '#222', 0, 1.6, -1.35);
    b.cylinder(0.08, 1.2, '#333', 0.3, 2, 1.2);
    b.box(1.8, 0.12, 1.6, '#c4162c', 0, 2.9, -0.8);
    for (const x of [-0.8, 0.8]) b.box(0.08, 1.7, 0.08, '#333', x, 2.05, -1.45);
  } else if (type === 'boat') {
    b.box(2.2, 0.5, 6.5, color, 0, 0.38, 0);
    b.box(1.6, 0.35, 5.7, '#6d4627', 0, 0.68, 0);
    b.box(1.5, 0.18, 0.45, '#8b5a2b', 0, 0.95, 1.5);
    b.box(1.5, 0.18, 0.45, '#8b5a2b', 0, 0.95, -1.3);
    b.box(1.9, 0.12, 0.2, '#c5a06c', 0, 1.45, 0.3);
    b.box(0.08, 1.4, 0.08, '#6d4627', 0, 1.1, 0);
    b.box(1.9, 0.1, 1.8, '#d7bd85', 0, 1.8, 0);
  }
  // Open vehicles show their rider
  if (occupied) {
    const seats = {
      car: [-0.45, 0.82, 0.4], bus: [-0.65, 1.45, 3.8], truck: [-0.5, 1.1, 3.1],
      motorcycle: [0, 0.95, -0.2], bicycle: [0, 0.95, -0.25],
      rickshaw: [0, 0.95, 0.25], auto: [-0.3, 0.75, 0.55],
      tractor: [0, 0.72, 0.55], van: [0, 0.95, 0.25], boat: [0, 0.95, -0.35],
    };
    const [x, y, z] = seats[type];
    rider(x, y, z);
    for (const legX of [-0.14, 0.14]) {
      b.box(0.16, 0.6, 0.18, appearance.trousers, x + legX, y - 0.23, z + 0.15, -0.4);
    }
  }
  const geometry = b.geometry();
  geometries.set(key, geometry);
  return geometry;
}

const COLORS = {
  car: ['#c4162c', '#e8e8e8', '#1d4e89', '#222a30'], motorcycle: ['#b3202e', '#1d4e89'], bus: ['#1f8a5b', '#2b62a8', '#b3432f'],
  truck: ['#e0a020', '#2b62a8'], rickshaw: ['#1f6fb2', '#1f8a5b', '#b3202e'], auto: ['#1f8a5b'], bicycle: ['#1d4e89', '#222'],
  tractor: ['#c4162c', '#1d4e89'], van: ['#444'], boat: ['#8b5a2b', '#a34a36'],
};

export class Vehicle {
  constructor(type, x, z, heading = 0, variant = 0) {
    this.type = type;
    this.spec = VEHICLE_TYPES[type];
    this.color = COLORS[type][variant % COLORS[type].length];
    this.mesh = new THREE.Mesh(model(type, this.color, false), material);
    this.mesh.castShadow = true;
    this.heading = heading;
    this.speed = 0;
    this.onBridge = false;
    this.mesh.position.set(x, 0, z);
    this.mesh.rotation.y = heading;
  }

  get position() { return this.mesh.position; }

  setOccupied(occupied, appearance = DEFAULT_DRIVER_APPEARANCE) {
    this.mesh.geometry = model(this.type, this.color, occupied, appearance);
    this.driverAppearance = occupied ? { ...appearance } : null;
  }

  // Circles along the body, used for collisions
  circles(x = this.position.x, z = this.position.z, heading = this.heading) {
    const r = this.spec.width / 2 + 0.05;
    const reach = Math.max(0, this.spec.length / 2 - r);
    const n = Math.max(2, Math.ceil(reach / r) + 1);
    return Array.from({ length: n }, (_, i) => {
      const o = -reach + (2 * reach * i) / (n - 1);
      return { offset: o, r, x: x + Math.sin(heading) * o, y: this.position.y,
        z: z + Math.cos(heading) * o };
    });
  }

  // throttle and steer are -1..1. surface: 'city', 'rural', 'mud', 'field' or null (grass)
  drive(dt, throttle, steer, brake, surface, raining, world, others) {
    if (this.type === 'boat') return this.driveBoat(dt, throttle, steer, brake, world, others);

    const s = this.spec;
    let grip = 1;
    if (surface === 'mud') grip = raining ? s.mud * 0.75 : s.mud;
    else if (surface === 'field') grip = s.mud * 0.6;
    else if (!surface) grip = Math.max(0.6, s.mud);
    const top = s.speed * grip;

    if (brake) this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 18 * dt);
    else if (throttle > 0) this.speed += (this.speed < 0 ? 16 : s.accel * grip) * dt;
    else if (throttle < 0) this.speed -= (this.speed > 0 ? 16 : s.accel * 0.6) * dt;
    else this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 3 * dt);
    if (this.speed > top) this.speed = Math.max(top, this.speed - 12 * dt);
    this.speed = Math.max(-Math.min(5, top), this.speed);

    // No turning on the spot; a little less sharp at high speed
    const turnFactor = Math.min(1, Math.abs(this.speed) / 4) * (1 - 0.4 * Math.min(1, Math.abs(this.speed) / 25));
    const oldHeading = this.heading;
    this.heading += steer * s.turn * turnFactor * Math.sign(this.speed) * dt;

    const startX = this.position.x + Math.sin(this.heading) * this.speed * dt;
    const startZ = this.position.z + Math.cos(this.heading) * this.speed * dt;
    let x = startX, z = startZ;
    const b = world.bounds;
    x = Math.max(b.minX + 2, Math.min(b.maxX - 2, x));
    z = Math.max(b.minZ + 2, Math.min(b.maxZ - 2, z));
    let onBridge = bridgeSurfaceAfterMove(this.onBridge, this.position.x, x, z);
    if (roadVehicleBlockedByWater(x, z, onBridge)) {
      x = this.position.x;
      z = this.position.z;
      this.speed = 0;
      onBridge = bridgeSurfaceAfterMove(this.onBridge, this.position.x, x, z);
    }
    for (let pass = 0; pass < 3; pass++) {
      let moved = false;
      const height = world.groundHeight(x, z, onBridge);
      const sameLevel = others.filter((other) =>
        other.y === undefined || Math.abs(other.y - height) < 2.5);
      for (const c of this.circles(x, z)) {
        let fixed = resolveCollisions(c.x, c.z, c.r, world.colliders);
        fixed = resolveCircleCollisions(fixed.x, fixed.z, c.r, sameLevel, {
          x: this.position.x + Math.sin(this.heading) * (c.offset || 0),
          z: this.position.z + Math.cos(this.heading) * (c.offset || 0),
        });
        const correction = Math.hypot(fixed.x - c.x, fixed.z - c.z);
        if (correction > 0.001) moved = true;
        x += fixed.x - c.x;
        z += fixed.z - c.z;
      }
      if (!moved) break;
    }
    const pushed = Math.hypot(x - startX, z - startZ);
    if (pushed > 0.01) {
      this.speed *= pushed > Math.abs(this.speed) * dt * 0.5 ? 0 : 0.95;
      this.heading = oldHeading + (this.heading - oldHeading) * 0.5;
    }
    this.onBridge = bridgeSurfaceAfterMove(this.onBridge, this.position.x, x, z);
    // Bumpy ride on unpaved ground
    const rough = surface === 'mud' || surface === 'field' ? Math.min(1, Math.abs(this.speed) / 4) : 0;
    this.mesh.position.set(x, world.groundHeight(x, z, this.onBridge) + rough * Math.abs(Math.sin((x + z) * 1.7)) * 0.07, z);
    const bridgePitch = this.onBridge ? -Math.atan(bridgeSlopeAt(x, z) * Math.sin(this.heading)) : 0;
    this.mesh.rotation.set(bridgePitch + rough * Math.sin(x * 2.1 + z) * 0.012,
      this.heading, rough * Math.sin(z * 1.9) * 0.02, 'YXZ');
  }

  driveBoat(dt, throttle, steer, brake, world, others) {
    if (brake) this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 12 * dt);
    else if (throttle) this.speed += (this.speed < 0 ? 8 : this.spec.accel) * throttle * dt;
    else this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), 1.1 * dt);
    this.speed = THREE.MathUtils.clamp(this.speed, -2.5, this.spec.speed);
    const turn = Math.min(1, Math.abs(this.speed) / 2.5);
    const oldHeading = this.heading;
    this.heading += steer * this.spec.turn * turn * Math.sign(this.speed) * dt;

    let x = this.position.x + Math.sin(this.heading) * this.speed * dt;
    let z = this.position.z + Math.cos(this.heading) * this.speed * dt;
    if (!boatFitsWater(this.circles(x, z, this.heading), world.waterways)) {
      if (!boatFitsWater(this.circles(this.position.x, this.position.z, this.heading), world.waterways)) {
        this.heading = oldHeading;
      }
      this.speed = 0;
      x = this.position.x;
      z = this.position.z;
    }
    const circles = this.circles(x, z, this.heading);
    const blocked = circles.some((circle) => others.some((other) =>
      (other.y === undefined || Math.abs(other.y - this.position.y) < 2.5) &&
      Math.hypot(circle.x - other.x, circle.z - other.z) < circle.r + other.r));
    if (blocked) {
      this.speed = 0;
      x = this.position.x;
      z = this.position.z;
    }
    this.position.set(x, 0.08, z);
    this.mesh.rotation.set(0, this.heading, 0);
  }
}
