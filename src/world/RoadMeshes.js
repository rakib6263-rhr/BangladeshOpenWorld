// Draws the 3D roads directly from the RoadNetwork points.
import * as THREE from 'three';
import { Builder } from './Builder.js';
import { ZEBRA_CROSSING_DEPTH, ZEBRA_CROSSING_OFFSET } from './RoadNetwork.js';
import {
  BRIDGE_DECK_END_X, BRIDGE_DECK_START_X, BRIDGE_END_X, BRIDGE_START_X, bridgeHeightAt,
} from './Bridge.js';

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
    if (e.name === 'Bridge Highway') {
      buildBridgeRoad(base, paved, e);
      continue;
    }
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

function buildBridgeRoad(base, paved, edge) {
  const start = edge.points[0], end = edge.points[edge.points.length - 1];
  const forward = end.x >= start.x;
  const knots = [start.x, BRIDGE_START_X, BRIDGE_DECK_START_X, BRIDGE_DECK_END_X, BRIDGE_END_X, end.x]
    .filter((x, i, values) => x >= Math.min(start.x, end.x) && x <= Math.max(start.x, end.x) &&
      values.indexOf(x) === i)
    .sort((a, b) => forward ? a - b : b - a);
  const zAt = (x) => start.z + (end.z - start.z) * (x - start.x) / (end.x - start.x);

  for (let i = 1; i < knots.length; i++) {
    const x1 = knots[i - 1], x2 = knots[i];
    const z1 = zAt(x1), z2 = zAt(x2);
    const y1 = bridgeHeightAt(x1, z1), y2 = bridgeHeightAt(x2, z2);
    const dx = x2 - x1, dz = z2 - z1, dy = y2 - y1;
    const horizontalLength = Math.hypot(dx, dz);
    const length = Math.hypot(horizontalLength, dy);
    const angle = Math.atan2(dy, dx);
    const midX = (x1 + x2) / 2, midY = (y1 + y2) / 2, midZ = (z1 + z2) / 2;

    base.box(length, 0.36, edge.width + 2, '#9c8462', midX, midY - 0.22, midZ, 0, 0, angle);
    paved.box(length, 0.08, edge.width, '#3c3f44', midX, midY - 0.04, midZ, 0, 0, angle);
    for (const side of [-1, 1]) {
      paved.box(length, 0.035, 0.15, '#d8d8d0', midX, midY + 0.025,
        midZ + side * (edge.width / 2 - 0.4), 0, 0, angle);
      if (Math.min(x1, x2) >= BRIDGE_START_X && Math.max(x1, x2) <= BRIDGE_END_X) {
        paved.box(length, 1.1, 0.2, '#d8d2c4', midX, midY + 0.65,
          midZ + side * 5.2, 0, 0, angle);
      }
    }

    for (let s = 4; s < horizontalLength - 2; s += 7) {
      const t = s / horizontalLength;
      const x = x1 + dx * t, z = z1 + dz * t;
      paved.box(2.5, 0.035, 0.2, '#f1ead2', x, bridgeHeightAt(x, z) + 0.025, z, 0, 0, angle);
    }
  }

  for (let x = -20; x <= 60; x += 5) {
    const y = bridgeHeightAt(x, zAt(x)) + 0.58;
    for (const side of [-1, 1]) {
      paved.box(0.22, 1.1, 0.24, '#d8d2c4', x, y, zAt(x) + side * 5.2);
    }
  }
}
