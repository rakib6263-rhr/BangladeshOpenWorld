// A* route finding on the RoadNetwork. Pure maths, testable without 3D.
import { polylineLength, projectOnPolyline, pointAlong } from '../world/RoadNetwork.js';

const MAX_WALK_TO_ROAD = 120;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Part of a road line between two distances (works backwards too)
function slice(points, from, to) {
  if (from > to) return slice(points, to, from).reverse();
  const out = [pointAlong(points, from)];
  let walked = 0;
  for (let i = 1; i < points.length; i++) {
    walked += dist(points[i], points[i - 1]);
    if (walked > from + 0.01 && walked < to - 0.01) out.push(points[i]);
  }
  out.push(pointAlong(points, to));
  return out.map((p) => ({ x: p.x, z: p.z }));
}

export function findRoute(net, from, to, vehicle) {
  const start = net.nearest(from.x, from.z, vehicle);
  const end = net.nearest(to.x, to.z, vehicle);
  if (!start || start.distance > MAX_WALK_TO_ROAD) return { error: 'You are too far from any suitable road.' };
  if (!end || end.distance > 60) return { error: 'No suitable road reaches that destination for this vehicle.' };

  const links = new Map(); // node -> [{ to, points, cost, node }]
  const link = (a, b, points) => {
    if (!links.has(a)) links.set(a, []);
    links.get(a).push({ to: b, points, cost: polylineLength(points) });
  };
  for (const e of net.edges) {
    if (!net.allows(e, vehicle)) continue;
    link(e.a, e.b, e.points);
    link(e.b, e.a, [...e.points].reverse());
  }
  // Temporary START and END points in the middle of roads
  link('START', start.edge.a, slice(start.edge.points, start.along, 0));
  link('START', start.edge.b, slice(start.edge.points, start.along, start.edge.length));
  link(end.edge.a, 'END', slice(end.edge.points, 0, end.along));
  link(end.edge.b, 'END', slice(end.edge.points, end.edge.length, end.along));
  if (start.edge === end.edge) link('START', 'END', slice(start.edge.points, start.along, end.along));

  const position = (id) => (id === 'START' ? start : id === 'END' ? end : net.nodes.get(id));
  const cost = new Map([['START', 0]]);
  const came = new Map();
  const open = new Set(['START']);
  const score = (id) => cost.get(id) + dist(position(id), end);
  while (open.size) {
    let current = null;
    for (const id of open) if (current === null || score(id) < score(current)) current = id;
    if (current === 'END') break;
    open.delete(current);
    for (const l of links.get(current) || []) {
      const total = cost.get(current) + l.cost;
      if (total < (cost.get(l.to) ?? Infinity)) {
        cost.set(l.to, total);
        came.set(l.to, { from: current, link: l });
        open.add(l.to);
      }
    }
  }
  if (!came.has('END')) return { error: 'No valid route exists for this vehicle.' };

  const pieces = [];
  for (let id = 'END'; id !== 'START'; id = came.get(id).from) pieces.unshift({ ...came.get(id).link, via: came.get(id).from });
  const points = [{ x: start.x, z: start.z }];
  const junctions = []; // { index, node } where we pass through a junction
  for (const piece of pieces) {
    if (piece.via !== 'START') junctions.push({ index: points.length - 1, node: piece.via });
    for (const p of piece.points) if (dist(p, points[points.length - 1]) > 0.05) points.push({ x: p.x, z: p.z });
  }
  return {
    points,
    length: polylineLength(points),
    maneuvers: maneuvers(net, points, junctions),
    start: { x: start.x, z: start.z },
    end: { x: end.x, z: end.z },
    walkToRoad: start.distance,
  };
}

// Turn instructions from the real direction of the road before and after each junction
function maneuvers(net, points, junctions) {
  const list = [];
  for (const { index, node } of junctions) {
    if (index <= 0 || index >= points.length - 1) continue;
    const s = polylineLength(points.slice(0, index + 1));
    const before = pointAlong(points, s - 0.5);
    const after = pointAlong(points, s + 0.5);
    // Positive angle = right turn (because z points south)
    const angle = Math.atan2(before.dx * after.dz - before.dz * after.dx, before.dx * after.dx + before.dz * after.dz) * 180 / Math.PI;
    const size = Math.abs(angle);
    let text = null;
    if (size > 150) text = 'Make a U-turn';
    else if (size > 40) text = angle > 0 ? 'Turn right' : 'Turn left';
    else if (size > 18 && net.adjacency.get(node).length > 2) text = angle > 0 ? 'Bear right' : 'Bear left';
    if (text) list.push({ s, text });
  }
  return list;
}

export function progressOnRoute(route, x, z) {
  const hit = projectOnPolyline(route.points, x, z);
  const remaining = Math.max(0, route.length - hit.along);
  const next = route.maneuvers.find((m) => m.s > hit.along + 1);
  return {
    offRoute: hit.distance,
    remaining,
    arrived: dist({ x, z }, route.end) < 9,
    instruction: next ? next.text : 'Continue straight to destination',
    toNext: next ? next.s - hit.along : remaining,
  };
}
