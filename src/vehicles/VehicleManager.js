// Owns all vehicles the player can use.
import { Vehicle } from './Vehicle.js';
import { Builder } from '../world/Builder.js';
import { resolveCollisions } from '../player/collision.js';
import { waterwayBankSpots } from './vehicleRules.js';

export class VehicleManager {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.list = [];
    this.current = null; // the vehicle being driven, or null when on foot
    this.variant = 0;
    this.buildDocks();
    this.spawnStarters();
  }

  spawnStarters() {
    for (const v of [...this.list]) this.remove(v);
    this.current = null;
    const east = Math.PI / 2;
    this.add('car', -118, 6.7, east);
    this.add('rickshaw', -124, 6.8, east);
    this.add('motorcycle', -127, 6.8, east);
    this.add('bicycle', -121, -6.8, -east);
    this.add('tractor', 104, -16, east);
    this.spawnBoats();
    this.spawnShowroomDisplays();
  }

  buildDocks() {
    const b = new Builder();
    const docks = [
      ...[9.4, 30.6].flatMap((x) => [-24, 24].map((z) => ({ x, z, width: 3.2 }))),
      ...[-255, 266.8].flatMap((x) => [-132, 0, 132].map((z) => ({ x, z, width: 8 }))),
    ];
    for (const { x, z, width } of docks) {
      b.box(width, 0.3, 8, '#805334', x, 0.18, z);
      for (const dx of [-width / 2 + 0.25, width / 2 - 0.25]) for (const dz of [-3, 3]) {
        b.box(0.25, 0.65, 0.25, '#684226', x + dx, -0.05, z + dz);
      }
      for (let plank = -3; plank <= 3; plank++) {
        b.box(width + 0.05, 0.08, 0.12, '#a2784c', x, 0.36, z + plank * 0.95);
      }
      this.world.docks.push({ minX: x - width / 2, maxX: x + width / 2, minZ: z - 4, maxZ: z + 4 });
    }
    this.scene.add(b.mesh(false));
  }

  spawnBoats() {
    for (const [x, z, heading] of [
      [28.3, -24, 0], [28.3, 24, Math.PI], [11.7, -24, 0], [11.7, 24, Math.PI],
    ]) {
      this.add('boat', x, z, heading);
    }
  }

  spawnShowroomDisplays() {
    for (const place of this.world.locations.filter((location) => location.type === 'dealer')) {
      const types = place.sells.length === 1
        ? [place.sells[0], place.sells[0], place.sells[0]]
        : place.sells;
      const offsets = types.length === 3 ? [-8, 0, 8] : [-5, 5];
      types.forEach((type, index) => {
        const vehicle = this.add(type, place.x + offsets[index], place.z - place.face * 8, place.face > 0 ? 0 : Math.PI);
        vehicle.dealer = place.id;
        vehicle.dealerDisplay = true;
      });
    }
  }

  add(type, x, z, heading) {
    const v = new Vehicle(type, x, z, heading, this.variant++);
    v.position.y = type === 'boat' ? 0.08 : this.world.groundHeight(x, z);
    this.scene.add(v.mesh);
    this.list.push(v);
    return v;
  }

  remove(v) {
    this.scene.remove(v.mesh);
    this.list.splice(this.list.indexOf(v), 1);
  }

  // Free vehicle from a showroom. The old unused one on that spot is taken away.
  takeFromDealer(place, type) {
    for (const v of [...this.list]) {
      if (v !== this.current && v.dealer === place.id) this.remove(v);
    }
    if (this.list.length > 14) this.remove(this.list.find((v) => v !== this.current));
    const z = place.z - place.face * 11;
    const v = this.add(type, place.x + 8, z, Math.PI / 2);
    v.dealer = place.id;
    return v;
  }

  nearest(position) {
    let best = null, bestDistance = Infinity;
    for (const v of this.list) {
      const d = Math.min(...v.circles().map((c) => Math.hypot(c.x - position.x, c.z - position.z) - c.r));
      if (d < 2 && d < bestDistance) { best = v; bestDistance = d; }
    }
    return best;
  }

  adopt(v) {
    if (!this.list.includes(v)) this.list.push(v);
  }

  enter(v, appearance) {
    if (this.current || Math.abs(v.speed) > 2) return false;
    this.adopt(v);
    this.current = v;
    v.speed = 0;
    v.setOccupied(true, appearance);
    return true;
  }

  // Returns a safe standing place beside the vehicle, or null
  exit(obstacles = []) {
    const v = this.current;
    if (!v || Math.abs(v.speed) > 2) return null;
    const side = v.spec.width / 2 + 0.9, end = v.spec.length / 2 + 0.9;
    const fx = Math.sin(v.heading), fz = Math.cos(v.heading);
    const spots = v.type === 'boat'
      ? waterwayBankSpots(v.position.x, v.position.z, this.world.waterways)
      : [[fz * side, -fx * side], [-fz * side, fx * side], [-fx * end, -fz * end], [fx * end, fz * end]];
    if (v.type === 'boat') {
      const dockDistance = (spot) => Math.min(...this.world.docks.map((dock) => {
        const dx = Math.max(dock.minX - spot.x, 0, spot.x - dock.maxX);
        const dz = Math.max(dock.minZ - spot.z, 0, spot.z - dock.maxZ);
        return Math.hypot(dx, dz);
      }), Infinity);
      spots.sort((a, b) => dockDistance(a) - dockDistance(b));
    }
    for (const spot of spots) {
      const x = v.type === 'boat' ? spot.x : v.position.x + spot[0];
      const z = v.type === 'boat' ? spot.z : v.position.z + spot[1];
      if (v.type === 'boat' && Math.hypot(x - v.position.x, z - v.position.z) > 8) continue;
      const free = resolveCollisions(x, z, 0.45, this.world.colliders);
      const clearOfVehicles = obstacles.every((o) => Math.hypot(x - o.x, z - o.z) >= 0.45 + o.r);
      if (clearOfVehicles && Math.hypot(free.x - x, free.z - z) < 0.01) {
        v.speed = 0;
        v.setOccupied(false);
        this.current = null;
        return { x, z };
      }
    }
    return null;
  }

  obstacles(except) {
    return this.list.filter((v) => v !== except).flatMap((v) => v.circles());
  }
}
