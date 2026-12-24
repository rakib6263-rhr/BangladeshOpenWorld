// Shared by the minimap and the world map, so both show the same RoadNetwork.
import { LOCATION_TYPES } from '../world/Locations.js';

const AREA_COLORS = { water: '#6fb7d6', paddy: '#8fce6a', mustard: '#f2d64b' };

// view = { cx, cz, scale (pixels per metre) }
export function drawMap(g, width, height, view, data) {
  const { world, route, destination, player, debug } = data;
  const X = (x) => (x - view.cx) * view.scale + width / 2;
  const Y = (z) => (z - view.cz) * view.scale + height / 2;
  const line = (points, w, color) => {
    g.strokeStyle = color;
    g.lineWidth = w;
    g.beginPath();
    points.forEach((p, i) => (i ? g.lineTo(X(p.x), Y(p.z)) : g.moveTo(X(p.x), Y(p.z))));
    g.stroke();
  };
  g.fillStyle = '#dfe8d3';
  g.fillRect(0, 0, width, height);
  g.fillStyle = '#e2ddd2';
  g.fillRect(X(world.bounds.minX), Y(world.bounds.minZ),
    (world.bounds.maxX - world.bounds.minX) * view.scale,
    (world.bounds.maxZ - world.bounds.minZ) * view.scale);
  for (const a of world.areas) {
    g.fillStyle = AREA_COLORS[a.kind];
    g.fillRect(X(a.minX), Y(a.minZ), (a.maxX - a.minX) * view.scale, (a.maxZ - a.minZ) * view.scale);
  }
  g.lineCap = g.lineJoin = 'round';
  for (const e of world.net.edges) line(e.points, Math.max(2, e.width * view.scale), e.type === 'mud' ? '#a97c4f' : '#6d727a');
  if (route) line(route.points, Math.max(3, 3 * view.scale), '#0a7bff');

  const size = Math.max(12, Math.min(22, view.scale * 9));
  g.font = `${size}px "Segoe UI Emoji", sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const l of world.locations) {
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(X(l.x), Y(l.z), size * 0.75, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#000';
    g.fillText(LOCATION_TYPES[l.type].icon, X(l.x), Y(l.z) + 1);
  }
  if (debug) {
    g.font = '10px monospace';
    for (const e of world.net.edges) {
      line(e.points, 1, '#ff00cc');
      const m = e.points[Math.floor((e.points.length - 1) / 2)], n = e.points[Math.floor((e.points.length - 1) / 2) + 1];
      g.fillStyle = '#000';
      g.fillText(e.id, X((m.x + n.x) / 2), Y((m.z + n.z) / 2));
    }
    g.fillStyle = '#ff00cc';
    for (const n of world.net.nodes.values()) g.fillRect(X(n.x) - 3, Y(n.z) - 3, 6, 6);
  }
  if (destination) {
    g.fillStyle = '#e0182d';
    g.strokeStyle = '#fff';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(X(destination.x), Y(destination.z), 7, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  }
  // Player arrow. heading 0 points to +z (down the map)
  g.save();
  g.translate(X(player.x), Y(player.z));
  g.rotate(-player.heading);
  g.fillStyle = '#006a4e';
  g.strokeStyle = '#fff';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(0, 10);
  g.lineTo(7, -7);
  g.lineTo(0, -3);
  g.lineTo(-7, -7);
  g.closePath();
  g.fill();
  g.stroke();
  g.restore();
}
