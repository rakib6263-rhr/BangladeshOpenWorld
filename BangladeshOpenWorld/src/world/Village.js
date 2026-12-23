import { polylineLength, projectOnPolyline } from './RoadNetwork.js';
import { LOCATIONS } from './Locations.js';

export function buildVillage(world) {
  const { builder: b, random, net } = world;
  const roadDistance = (x, z) => Math.min(...net.edges.map((e) => projectOnPolyline(e.points, x, z).distance - e.width / 2));
  const clear = (x, z, r) => roadDistance(x, z) > r &&
    !world.colliders.some((c) => x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r) &&
    !world.areas.some((a) => x > a.minX - r && x < a.maxX + r && z > a.minZ - r && z < a.maxZ + r) &&
    !LOCATIONS.some((l) => l.type !== 'landmark' && Math.hypot(l.x - x, l.z + -l.face * 4 - z) < r + 9);

  // Fields. Each rectangle also appears on the maps (world.areas).
  field(world, 'paddy', 172, 22, 222, 68);
  field(world, 'paddy', 90, 30, 138, 72);
  field(world, 'mustard', 172, -76, 216, -20);
  field(world, 'mustard', 92, -130, 150, -96);
  field(world, 'paddy', 170, 100, 230, 135);
  pond(world, 108, 103, 132, 122);
  pond(world, 108, -70, 132, -50);

  // Tin-roof homesteads around courtyards
  const homes = [[66, -30], [66, 25], [68, -70], [100, -20], [138, -20], [165, -20], [100, 18], [152, 100],
    [178, -105], [215, -108], [245, -40], [248, 40], [205, 100], [62, 110], [75, 130], [140, 135], [135, -70], [246, 100]];
  for (const [x, z] of homes) {
    if (!clear(x, z, 8)) continue;
    b.disc(7, '#b98d5f', x, 0.03, z);
    house(world, x - 2, z - 3, random() < 0.5 ? '#8d9aa3' : '#a34a36');
    if (random() < 0.7) b.cone(1.4, 2.4, '#d8b04a', x + 4, 1.2, z + 3); // straw stack
  }

  // Bamboo groves, palms and leafy trees, never on roads or fields
  let palms = 0, groves = 0, trees = 0;
  for (let tries = 0; tries < 4000 && (palms < 90 || groves < 25 || trees < 90); tries++) {
    const x = 45 + random() * 210, z = -165 + random() * 330;
    if (!clear(x, z, 3)) continue;
    if (groves < 25) { bamboo(world, x, z); groves++; }
    else if (palms < 90) { palm(world, x, z); palms++; }
    else { tree(world, x, z); trees++; }
  }
  // Banks and trees on the city side of the river
  for (let z = -160; z < 165; z += 14) {
    if (Math.abs(z) > 12) { palm(world, 3, z); palm(world, 37 + random() * 3, z + 6); }
  }
  // Electricity poles beside the village highway
  for (let x = 46; x < 150; x += 18) b.cylinder(0.14, 7, '#6b5138', x, 3.5, -7);
}

function field(world, kind, minX, minZ, maxX, maxZ) {
  const { builder: b, random } = world;
  world.areas.push({ kind, minX, maxX, minZ, maxZ });
  const mustard = kind === 'mustard';
  b.flat(maxX - minX, maxZ - minZ, mustard ? '#9aa528' : '#5c8f3a', (minX + maxX) / 2, 0.03, (minZ + maxZ) / 2);
  const gap = mustard ? 1.4 : 1.7;
  for (let x = minX + 1; x < maxX; x += gap) {
    for (let z = minZ + 1; z < maxZ; z += gap) {
      const px = x + random() * 0.7, pz = z + random() * 0.7;
      if (mustard) {
        b.cone(0.22, 0.5, '#6f8f2a', px, 0.25, pz);
        for (const [dx, dy, dz] of [[0, 0.62, 0], [0.3, 0.5, 0.2], [-0.25, 0.54, -0.25]]) {
          b.box(0.3, 0.16, 0.3, '#f7d90f', px + dx, dy, pz + dz, 0.3, random() * 3);
        }
      } else {
        b.cone(0.3, 0.7, random() < 0.5 ? '#4fae3a' : '#77c043', px, 0.35, pz);
      }
    }
  }
}

function pond(world, minX, minZ, maxX, maxZ) {
  const b = world.builder;
  world.areas.push({ kind: 'water', minX, maxX, minZ, maxZ });
  const x = (minX + maxX) / 2, z = (minZ + maxZ) / 2, w = maxX - minX, d = maxZ - minZ;
  b.flat(w + 3, d + 3, '#7b6a46', x, 0.02, z);
  b.flat(w, d, '#3f8796', x, 0.05, z);
  for (let k = 0; k < 9; k++) b.disc(0.6, '#3f8f45', minX + 2 + world.random() * (w - 4), 0.07, minZ + 2 + world.random() * (d - 4));
  world.solid(x, z, w, d, 0.3);
}

function house(world, x, z, roof) {
  const b = world.builder;
  b.box(7, 2.8, 5, '#d9d2bd', x, 1.4, z);
  for (const side of [-1, 1]) b.box(8, 0.12, 3.3, roof, x, 3.45, z + side * 1.4, side * 0.43);
  b.box(1.1, 2, 0.08, '#5a3b24', x, 1, z + 2.53);
  b.box(1, 0.9, 0.08, '#2f6f4f', x - 2.2, 1.6, z + 2.53);
  b.box(1, 0.9, 0.08, '#2f6f4f', x + 2.2, 1.6, z + 2.53);
  world.solid(x, z, 7, 5, 4.2);
}

function palm(world, x, z) {
  const b = world.builder, h = 5 + world.random() * 2.5;
  b.cylinder(0.22, h, '#8a6b45', x, h / 2, z);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    b.box(0.6, 0.08, 3, '#2f7d32', x + Math.sin(a) * 1.35, h - 0.2, z + Math.cos(a) * 1.35, 0.3, a);
  }
  world.solid(x, z, 0.5, 0.5, h);
}

function bamboo(world, x, z) {
  const b = world.builder, r = world.random;
  for (let k = 0; k < 9; k++) {
    const px = x + r() * 2.4 - 1.2, pz = z + r() * 2.4 - 1.2, h = 5 + r() * 3;
    b.cylinder(0.07, h, '#9bae45', px, h / 2, pz, r() * 0.2 - 0.1, 0, r() * 0.2 - 0.1);
    b.cone(0.5, 1.6, '#5f9c3a', px, h, pz);
  }
  world.solid(x, z, 2.4, 2.4, 6);
}

function tree(world, x, z) {
  const b = world.builder, s = 0.8 + world.random() * 0.7;
  b.cylinder(0.3 * s, 2.6 * s, '#6e5034', x, 1.3 * s, z);
  b.cone(2.2 * s, 2.6 * s, '#2e6b2f', x, 3.3 * s, z);
  b.cone(1.6 * s, 2.2 * s, '#3b8238', x, 4.5 * s, z);
  world.solid(x, z, 0.7, 0.7, 5);
}
