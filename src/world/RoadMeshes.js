// Draws the 3D roads directly from the RoadNetwork points.
import * as THREE from 'three';
import { Builder } from './Builder.js';
import { ZEBRA_CROSSING_DEPTH, ZEBRA_CROSSING_OFFSET } from './RoadNetwork.js';

export function buildRoads(net, random) {
  const base = new Builder();  // footpaths
  const paved = new Builder();
  const mud = new Builder();
  const puddles = new Builder();

  const strip = (builder, a, b, width, color, y, offset = 0, trim = 0) => {
    const dx = b.x - a.x, dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    if (length <= trim * 2) return;
    builder.flat(width, length - trim * 2, color,
      (a.x + b.x) / 2 + (dz / length) * offset, y, (a.z + b.z) / 2 - (dx / length) * offset, Math.atan2(dx, dz));
  };

  for (const e of net.edges) {
    for (let i = 1; i < e.points.length; i++) {
      const a = e.points[i - 1], b = e.points[i];
      if (e.type === 'mud') {
        strip(mud, a, b, e.width, '#8a6239', 0.04);
        strip(mud, a, b, 0.5, '#5e3f22', 0.05, 1.3);  // wheel ruts
        strip(mud, a, b, 0.5, '#5e3f22', 0.05, -1.3);
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        for (let s = 4; s < length; s += 7) {
          const t = s / length, side = (random() - 0.5) * 3.5;
          const px = a.x + (b.x - a.x) * t + ((b.z - a.z) / length) * side;
          const pz = a.z + (b.z - a.z) * t - ((b.x - a.x) / length) * side;
          puddles.disc(0.5 + random() * 0.8, '#5a4a36', px, 0.06, pz);
          mud.cone(0.25, 0.14, '#7a5430', px + 1.2, 0.07, pz + 0.8); // lumps
        }
      } else {
        if (e.type === 'city') strip(base, a, b, e.width + 6, '#b9a99a', 0.02);
        else strip(base, a, b, e.width + 2, '#9c8462', 0.02);
        strip(paved, a, b, e.width, '#3c3f44', 0.04);
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        const ux = (b.x - a.x) / length, uz = (b.z - a.z) / length;
        for (let s = 9; s < length - 9; s += 6) {
          paved.flat(0.2, 3, '#f1ead2', a.x + ux * s, 0.06, a.z + uz * s, Math.atan2(ux, uz));
        }
        strip(paved, a, b, 0.15, '#d8d8d0', 0.06, e.width / 2 - 0.4, 8);
        strip(paved, a, b, 0.15, '#d8d8d0', 0.06, -(e.width / 2 - 0.4), 8);
      }
      // Round off every joint so there are no gaps at bends and junctions
      for (const p of [a, b]) {
        const isMud = e.type === 'mud';
        (isMud ? mud : paved).disc(e.width / 2, isMud ? '#8a6239' : '#3c3f44', p.x, isMud ? 0.035 : 0.045, p.z);
      }
    }
  }
  // Zebra crossings at city junctions
  for (const n of net.nodes.values()) {
    if (n.area !== 'city') continue;
    for (const e of net.adjacency.get(n.id)) {
      const other = net.nodes.get(e.a === n.id ? e.b : e.a);
      const d = Math.hypot(other.x - n.x, other.z - n.z);
      const ux = (other.x - n.x) / d, uz = (other.z - n.z) / d;
      for (let k = -4; k <= 4; k += 1.4) {
        paved.flat(0.7, ZEBRA_CROSSING_DEPTH, '#eeeeee',
          n.x + ux * ZEBRA_CROSSING_OFFSET + uz * k, 0.07,
          n.z + uz * ZEBRA_CROSSING_OFFSET - ux * k, Math.atan2(ux, uz));
      }
    }
  }
  const group = new THREE.Group();
  const meshes = { base: base.mesh(false), paved: paved.mesh(false), mud: mud.mesh(false), puddles: puddles.mesh(false) };
  group.add(meshes.base, meshes.paved, meshes.mud, meshes.puddles);
  return { group, meshes };
}
