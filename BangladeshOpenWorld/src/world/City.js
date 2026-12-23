import { CITY_X, CITY_Z } from './RoadNetwork.js';
import { LOCATIONS } from './Locations.js';
import { sign } from './Builder.js';

const WALLS = ['#e8b89a', '#9fc6c0', '#e9d68c', '#d99a8b', '#c8c0e0', '#efe6d4', '#a9c48a', '#d9a066'];
const SIGNS = ['ঔষধের দোকান', 'মিষ্টি ঘর', 'কাপড়ের দোকান', 'হোটেল ও রেস্তোরাঁ', 'মোবাইল সার্ভিস', 'লাইব্রেরি', 'সেলুন', 'হার্ডওয়্যার'];

export function buildCity(world) {
  const { builder: b, random } = world;
  const reserved = [];  // rectangles where ordinary buildings must not go
  for (const l of LOCATIONS) {
    if (l.x > 0 || l.type === 'landmark') continue;
    const big = l.type === 'dealer' || l.id === 'kitchen' || l.id === 'garage';
    const depth = big ? 36 : 12, half = big ? 21 : 7;
    const back = l.z - l.face * depth;
    reserved.push({ minX: l.x - half, maxX: l.x + half, minZ: Math.min(back, l.z + l.face), maxZ: Math.max(back, l.z + l.face) });
  }
  const free = (x, z, w, d) => !reserved.some((r) =>
    x + w / 2 > r.minX && x - w / 2 < r.maxX && z + d / 2 > r.minZ && z - d / 2 < r.maxZ);

  // Fill each block with buildings around its edges, facing the streets
  let signIndex = 0;
  for (let i = 0; i < CITY_X.length - 1; i++) {
    for (let j = 0; j < CITY_Z.length - 1; j++) {
      const x0 = CITY_X[i] + 9, z0 = CITY_Z[j] + 9;
      for (let col = 0; col < 3; col++) {
        for (const row of [0, 1]) {
          const x = x0 + 7 + col * 14, z = z0 + 8 + row * 26;
          const w = 11 + random() * 2, d = 11 + random() * 4, h = 6 + Math.floor(random() * 5) * 3;
          if (!free(x, z, w, d)) continue;
          const face = row === 0 ? -1 : 1;
          building(world, x, z, w, d, h, WALLS[Math.floor(random() * WALLS.length)], face);
          if (random() < 0.45) {
            const front = z + face * (d / 2 + 0.12);
            world.scene.add(sign(SIGNS[signIndex++ % SIGNS.length], w - 2, x, 3.1, front, face > 0 ? 0 : Math.PI,
              ['#006a4e', '#b3202e', '#1d4e89'][signIndex % 3]));
          }
        }
      }
    }
  }
  // Outer ring of tall buildings so the city feels dense
  for (let x = -214; x < -44; x += 15) {
    for (const [z, face] of [[-136, 1], [136, -1]]) {
      building(world, x, z, 12, 12, 9 + Math.floor(random() * 4) * 3, WALLS[Math.floor(random() * WALLS.length)], face);
    }
  }
  for (let z = -108; z <= 108; z += 15) {
    if (CITY_Z.some((rz) => Math.abs(rz - z) < 12)) continue;
    building(world, -236, z, 12, 12, 9 + Math.floor(random() * 3) * 3, WALLS[Math.floor(random() * WALLS.length)], 1);
  }

  // Streetlights, roadside stalls and road signs
  for (const rz of CITY_Z) {
    for (let x = -205; x < -45; x += 20) {
      if (CITY_X.some((rx) => Math.abs(rx - x) < 9)) continue;
      b.cylinder(0.12, 6, '#555b60', x, 3, rz - 7.4);
      b.box(0.2, 0.2, 1.6, '#555b60', x, 6, rz - 6.7);
      b.box(0.5, 0.2, 0.5, '#fff3b0', x, 5.85, rz - 6);
      world.solid(x, rz - 7.4, 0.3, 0.3, 6);
    }
  }
  for (const [x, z] of [[-150, 6.9], [-85, -53], [-205, 67], [-55, -67], [-180, -53], [-90, 67]]) stall(world, x, z);
  for (const [x, z, text] of [[-52, 7.6, 'গ্রাম →'], [-207, -7.6, 'গতি সীমা ৪০']]) {
    b.cylinder(0.08, 2.6, '#666', x, 1.3, z);
    world.scene.add(sign(text, 2.6, x, 2.9, z, -Math.PI / 2));
  }
}

function building(world, x, z, w, d, h, color, face) {
  const b = world.builder;
  const front = z + face * d / 2;
  b.box(w, h, d, color, x, h / 2, z);
  world.solid(x, z, w, d, h);
  b.box(w + 0.3, 0.4, d + 0.3, '#f2efe6', x, h + 0.2, z);                 // roof edge
  b.box(w - 2, 2.4, 0.1, '#3b2f2a', x, 1.2, front + face * 0.02);         // shop shutter
  b.box(w - 1, 0.12, 1.2, '#2f6f8f', x, 2.6, front + face * 0.55, face * 0.25); // awning
  for (let y = 4; y < h; y += 3) {
    b.box(w - 1, 0.2, 0.8, '#f2efe6', x, y - 0.3, front + face * 0.4);    // balcony
    b.box(w - 1, 0.8, 0.08, '#3a474d', x, y + 0.2, front + face * 0.78);  // grille
    for (let dx = -w / 2 + 1.8; dx < w / 2 - 1; dx += 2.8) {
      b.box(1.3, 1.5, 0.06, '#34495c', x + dx, y + 0.6, front + face * 0.03);
      b.box(0.06, 1.3, 1.3, '#34495c', x + w / 2 + 0.03, y + 0.6, z + dx * d / w);
      b.box(0.06, 1.3, 1.3, '#34495c', x - w / 2 - 0.03, y + 0.6, z + dx * d / w);
    }
  }
  b.cylinder(1, 1.5, '#1f252a', x - w / 4, h + 1.1, z);                   // water tank
}

function stall(world, x, z) {
  const b = world.builder;
  b.box(2.4, 0.9, 1.2, '#8b5a2b', x, 0.45, z);
  for (let k = 0; k < 8; k++) b.cylinder(0.16, 0.25, ['#f0c33c', '#d9432f', '#5fa04e'][k % 3], x - 1 + k * 0.28, 1.02, z);
  b.cylinder(0.05, 2.4, '#777', x, 1.2, z);
  b.cone(1.8, 0.6, '#c4162c', x, 2.6, z);
  world.solid(x, z, 2.4, 1.2, 1.1);
}
