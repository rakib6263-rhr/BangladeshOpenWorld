// Keeps the current destination and route, and shows turn-by-turn directions.
import { findRoute, progressOnRoute } from './RoutePlanner.js';

export class Navigation {
  constructor(net) {
    this.net = net;
    this.box = document.getElementById('nav');
    this.destination = null;
    this.route = null;
    this.error = '';
    this.vehicleType = undefined;
    this.cooldown = 0;
    this.arrivedTimer = 0;
  }

  set(destination, position, vehicleType) {
    this.destination = destination;
    this.arrivedTimer = 0;
    this.plan(position, vehicleType);
    this.update(0, position, vehicleType);
  }

  clear() {
    this.destination = this.route = null;
    this.error = '';
    this.box.classList.add('hidden');
  }

  plan(position, vehicleType) {
    this.vehicleType = vehicleType;
    const result = findRoute(this.net, position, this.destination, vehicleType);
    this.route = result.error ? null : result;
    this.error = result.error || '';
    this.cooldown = 1.5;
  }

  update(dt, position, vehicleType) {
    if (this.arrivedTimer > 0) {
      this.arrivedTimer -= dt;
      if (this.arrivedTimer <= 0) this.box.classList.add('hidden');
      return;
    }
    if (!this.destination) return;
    this.cooldown -= dt;
    if (vehicleType !== this.vehicleType || (!this.route && this.cooldown <= 0)) this.plan(position, vehicleType);
    let p = this.route && progressOnRoute(this.route, position.x, position.z);
    if (p && p.offRoute > 14 && this.cooldown <= 0) {
      this.plan(position, vehicleType);
      p = this.route && progressOnRoute(this.route, position.x, position.z);
    }
    this.box.classList.remove('hidden');
    if (Math.hypot(position.x - this.destination.x, position.z - this.destination.z) < 9) {
      this.box.textContent = `✔ Destination reached: ${this.destination.name}`;
      this.destination = this.route = null;
      this.arrivedTimer = 5;
    } else if (!p) {
      this.box.textContent = this.error;
    } else if (p.offRoute > 12) {
      this.box.textContent = `Head to the road: ${Math.round(p.offRoute)} m\n${this.destination.name}`;
    } else if (p.remaining < 4) {
      this.box.textContent = `Your destination is just off the road\n${this.destination.name}`;
    } else {
      const next = p.instruction.startsWith('Continue') ? p.instruction : `${p.instruction} in ${Math.round(p.toNext)} m`;
      const straight = !p.instruction.startsWith('Continue') && p.toNext > 45 ? 'Continue straight · then ' : '';
      this.box.textContent = `${straight}${next}\n${this.destination.name} · ${Math.round(p.remaining)} m left`;
    }
  }
}
