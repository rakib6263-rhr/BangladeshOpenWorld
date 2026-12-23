// THE single source of road data. The 3D roads, traffic, minimap, world map and GPS all read this.
// Pure data and maths (no 3D), so it can be tested on its own. x = east, z = south, units = metres.

export const ROAD_TYPES = {
  city: { label: 'Paved city road', width: 10, speed: 11, heavy: true },
  rural: { label: 'Paved rural road', width: 9, speed: 13, heavy: true },
  mud: { label: 'Muddy village road', width: 6, speed: 6, heavy: false }, // no buses or trucks
};
export const ZEBRA_CROSSING_OFFSET = 7.2;
export const ZEBRA_CROSSING_DEPTH = 2.2;
export const HEAVY_VEHICLES = ['bus', 'truck'];
export const CITY_X = [-220, -160, -100, -40];
export const CITY_Z = [-120, -60, 0, 60, 120];

export class RoadNetwork {
  constructor() {
    this.nodes = new Map();
    this.edges = [];
    this.adjacency = new Map();
    this.duplicates = [];
  }

  addNode(id, x, z, area) {
    if (this.nodes.has(id)) this.duplicates.push(id);
    this.nodes.set(id, { id, x, z, area });
    if (!this.adjacency.has(id)) this.adjacency.set(id, []);
  }

  // "via" holds extra points for bends between the two nodes
  addEdge(a, b, type, via = [], name = '') {
    const na = this.nodes.get(a), nb = this.nodes.get(b);
    const id = 'R' + String(this.edges.length + 1).padStart(2, '0');
    const points = na && nb ? [{ x: na.x, z: na.z }, ...via.map(([x, z]) => ({ x, z })), { x: nb.x, z: nb.z }] : [];
    const edge = { id, a, b, type, name, points, ...ROAD_TYPES[type], length: polylineLength(points) };
    this.edges.push(edge);
    for (const n of [a, b]) {
      if (!this.adjacency.has(n)) this.adjacency.set(n, []);
      this.adjacency.get(n).push(edge);
    }
    return edge;
  }

  allows(edge, vehicle) { return edge.heavy || !HEAVY_VEHICLES.includes(vehicle); }

  // Closest point on any usable road
  nearest(x, z, vehicle) {
    let best = null;
    for (const edge of this.edges) {
      if (!this.allows(edge, vehicle)) continue;
      const hit = projectOnPolyline(edge.points, x, z);
      if (!best || hit.distance < best.distance) best = { ...hit, edge };
    }
    return best;
  }

  // Which road surface is under this position? null means off road.
  surfaceAt(x, z) {
    let found = null;
    for (const edge of this.edges) {
      if (projectOnPolyline(edge.points, x, z).distance <= edge.width / 2) {
        if (edge.type !== 'mud') return edge.type;
        found = 'mud';
      }
    }
    return found;
  }

  reachableFrom(startId) {
    const seen = new Set([startId]);
    const todo = [startId];
    while (todo.length) {
      const id = todo.pop();
      for (const e of this.adjacency.get(id) || []) {
        const other = e.a === id ? e.b : e.a;
        if (!seen.has(other) && this.nodes.has(other)) { seen.add(other); todo.push(other); }
      }
    }
    return seen;
  }

  // Returns a list of problems. An empty list means the network is healthy.
  validate(destinations = []) {
    const problems = this.duplicates.map((id) => `Duplicate node ID ${id}`);
    const ids = new Set();
    for (const e of this.edges) {
      if (ids.has(e.id)) problems.push(`Duplicate road ID ${e.id}`);
      ids.add(e.id);
      if (!this.nodes.has(e.a) || !this.nodes.has(e.b)) problems.push(`${e.id}: missing node`);
      else {
        const start = this.nodes.get(e.a), end = this.nodes.get(e.b);
        const firstPoint = e.points[0], lastPoint = e.points[e.points.length - 1];
        if (!firstPoint || Math.hypot(firstPoint.x - start.x, firstPoint.z - start.z) > 0.001 ||
            !lastPoint || Math.hypot(lastPoint.x - end.x, lastPoint.z - end.z) > 0.001) {
          problems.push(`${e.id}: road geometry does not match its graph nodes`);
        }
        if (!(e.length > 1)) problems.push(`${e.id}: zero or invalid length`);
      }
    }
    const first = this.nodes.keys().next().value;
    const seen = this.reachableFrom(first);
    for (const id of this.nodes.keys()) if (!seen.has(id)) problems.push(`Node ${id} is disconnected`);
    const areas = new Set([...seen].map((id) => this.nodes.get(id)?.area));
    if (!areas.has('city') || !areas.has('village')) problems.push('City and village are not connected');
    // Roads that cross without a shared junction node
    for (let i = 0; i < this.edges.length; i++) {
      for (let j = i + 1; j < this.edges.length; j++) {
        const p = this.edges[i], q = this.edges[j];
        if ([p.a, p.b].some((n) => n === q.a || n === q.b)) continue;
        if (polylinesCross(p.points, q.points)) problems.push(`${p.id} crosses ${q.id} without a junction`);
      }
    }
    for (const d of destinations) {
      const hit = this.nearest(d.x, d.z);
      if (!hit || hit.distance > 40 || !seen.has(hit.edge.a)) problems.push(`Destination "${d.name}" is not reachable`);
    }
    return problems;
  }
}

export function polylineLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
  return total;
}

// along = distance from the start of the line to the closest point
export function projectOnPolyline(points, x, z) {
  let best = { distance: Infinity, x: 0, z: 0, along: 0, segment: 0 };
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const dx = b.x - a.x, dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    const t = length ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (length * length))) : 0;
    const px = a.x + dx * t, pz = a.z + dz * t;
    const distance = Math.hypot(x - px, z - pz);
    if (distance < best.distance) best = { distance, x: px, z: pz, along: walked + length * t, segment: i };
    walked += length;
  }
  return best;
}

export function pointAlong(points, s) {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (length > 0 && (s <= length || i === points.length - 1)) {
      const t = Math.max(0, Math.min(1, s / length));
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: (b.x - a.x) / length, dz: (b.z - a.z) / length };
    }
    s -= length;
  }
  return { x: points[0].x, z: points[0].z, dx: 1, dz: 0 };
}

function polylinesCross(p, q) {
  const side = (a, b, c) => Math.sign((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x));
  for (let i = 1; i < p.length; i++) {
    for (let j = 1; j < q.length; j++) {
      if (side(p[i - 1], p[i], q[j - 1]) * side(p[i - 1], p[i], q[j]) < 0 &&
          side(q[j - 1], q[j], p[i - 1]) * side(q[j - 1], q[j], p[i]) < 0) return true;
    }
  }
  return false;
}

export function createRoadNetwork() {
  const net = new RoadNetwork();
  // City grid
  CITY_X.forEach((x, i) => CITY_Z.forEach((z, j) => net.addNode(`C${i}${j}`, x, z, 'city')));
  CITY_X.forEach((x, i) => {
    for (let j = 1; j < CITY_Z.length; j++) net.addEdge(`C${i}${j - 1}`, `C${i}${j}`, 'city', [], i === 3 ? 'River Road' : `Lane ${i + 1}`);
  });
  CITY_Z.forEach((z, j) => {
    for (let i = 1; i < CITY_X.length; i++) net.addEdge(`C${i - 1}${j}`, `C${i}${j}`, 'city', [], j === 2 ? 'Main Road' : `Road ${j + 1}`);
  });
  // Highway over the river bridge to the village
  net.addNode('V1', 80, 0, 'village');
  net.addNode('V2', 150, 0, 'village');
  net.addEdge('C32', 'V1', 'rural', [], 'Bridge Highway');
  net.addEdge('V1', 'V2', 'rural', [], 'Village Highway');
  // Muddy village lanes
  net.addNode('V3', 160, -85, 'village');
  net.addNode('V4', 225, -60, 'village');
  net.addNode('V5', 155, 75, 'village');
  net.addNode('V6', 85, 95, 'village');
  net.addNode('V7', 230, 80, 'village');
  net.addEdge('V1', 'V3', 'mud', [[82, -45], [105, -78]], 'North Mud Lane');
  net.addEdge('V2', 'V3', 'mud', [[148, -42]], 'School Lane');
  net.addEdge('V3', 'V4', 'mud', [[195, -90]], 'Mustard Lane');
  net.addEdge('V2', 'V5', 'mud', [[146, 36]], 'Bazaar Lane');
  net.addEdge('V5', 'V6', 'mud', [[120, 92]], 'Pond Lane');
  net.addEdge('V6', 'V1', 'mud', [[74, 50]], 'Bamboo Lane');
  net.addEdge('V5', 'V7', 'mud', [[190, 90]], 'Paddy Lane');
  net.addEdge('V7', 'V4', 'mud', [[235, 10]], 'East Lane');
  return net;
}
