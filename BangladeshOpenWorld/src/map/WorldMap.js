import { drawMap } from './drawMap.js';
import { LOCATION_TYPES } from '../world/Locations.js';

const $ = (id) => document.getElementById(id);

export class WorldMap {
  constructor(world, { getData, onSet, onClear, onClose }) {
    this.world = world;
    this.getData = getData;
    this.canvas = $('worldmap-canvas');
    this.g = this.canvas.getContext('2d');
    this.view = { cx: 0, cz: 0, scale: 1.7 };
    this.selected = null;

    $('legend').textContent = Object.values(LOCATION_TYPES).map((t) => `${t.icon} ${t.label}`).join('   ') + '   ▬ brown = mud road (no bus/truck)';
    const list = $('places');
    for (const l of world.locations) list.add(new Option(`${LOCATION_TYPES[l.type].icon} ${l.name}`, l.id));
    list.addEventListener('change', () => {
      const l = world.locations.find((p) => p.id === list.value);
      if (!l) return;
      this.select({ x: l.x, z: l.z, name: l.name });
      this.view.cx = l.x;
      this.view.cz = l.z;
      this.draw();
      list.blur();
    });
    $('set-destination').addEventListener('click', (e) => {
      e.target.blur();
      if (this.selected) { onSet(this.selected); this.showInfo(); this.draw(); }
      else $('map-info').textContent = 'Click a place on the map first.';
    });
    $('clear-route').addEventListener('click', (e) => { e.target.blur(); this.selected = null; onClear(); $('map-info').textContent = 'Route cleared.'; this.draw(); });
    $('close-map').addEventListener('click', (e) => { e.target.blur(); onClose(); });

    let drag = null;
    this.canvas.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY, cx: this.view.cx, cz: this.view.cz, moved: false };
      this.canvas.setPointerCapture(e.pointerId);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.hypot(dx, dy) > 4) drag.moved = true;
      if (drag.moved) {
        this.view.cx = drag.cx - dx / this.view.scale;
        this.view.cz = drag.cz - dy / this.view.scale;
        this.draw();
      }
    });
    this.canvas.addEventListener('pointerup', (e) => {
      if (drag && !drag.moved) this.click(e);
      drag = null;
    });
    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const before = this.toWorld(e);
      this.view.scale = Math.max(0.8, Math.min(8, this.view.scale * (e.deltaY < 0 ? 1.2 : 1 / 1.2)));
      const after = this.toWorld(e);
      this.view.cx += before.x - after.x; // zoom around the mouse pointer
      this.view.cz += before.z - after.z;
      this.draw();
    }, { passive: false });
  }

  // Screen pixels to world metres
  toWorld(e) {
    const r = this.canvas.getBoundingClientRect();
    const px = (e.clientX - r.left) * (this.canvas.width / r.width);
    const py = (e.clientY - r.top) * (this.canvas.height / r.height);
    return { x: (px - this.canvas.width / 2) / this.view.scale + this.view.cx, z: (py - this.canvas.height / 2) / this.view.scale + this.view.cz };
  }

  click(e) {
    const p = this.toWorld(e);
    const place = this.world.locations.find((l) => Math.hypot(l.x - p.x, l.z - p.z) * this.view.scale < 16);
    if (place) return this.select({ x: place.x, z: place.z, name: place.name });
    const road = this.world.net.nearest(p.x, p.z);
    if (road.distance > 40) { $('map-info').textContent = 'No road near that point. Click closer to a road.'; return; }
    this.select({ x: road.x, z: road.z, name: road.edge.name });
  }

  select(target) {
    this.selected = target;
    this.showInfo();
    this.draw();
  }

  showInfo() {
    const { destination, route, routeError } = this.getData();
    const s = this.selected;
    let text = s ? `Selected: ${s.name}` : 'Click a place or road, then press Set Destination.';
    if (destination && s && destination.x === s.x && destination.z === s.z) {
      text = route ? `Destination: ${s.name} (${Math.round(route.length)} m)` : `${s.name}: ${routeError}`;
    }
    $('map-info').textContent = text;
  }

  open() {
    $('worldmap').classList.remove('hidden');
    const { player, destination } = this.getData();
    this.canvas.width = this.canvas.clientWidth;
    this.canvas.height = this.canvas.clientHeight;
    this.view = { cx: 5, cz: 0, scale: Math.max(0.8, Math.min(this.canvas.width / 540, this.canvas.height / 350)) };
    this.selected = destination;
    this.showInfo();
    this.draw();
    return player;
  }

  close() { $('worldmap').classList.add('hidden'); }

  draw() {
    drawMap(this.g, this.canvas.width, this.canvas.height, this.view, { ...this.getData(), destination: this.selected || this.getData().destination });
  }
}
