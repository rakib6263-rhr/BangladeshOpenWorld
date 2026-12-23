// Builds the 3D model for every entry in LOCATIONS.
import { LOCATIONS } from './Locations.js';
import { sign } from './Builder.js';

const BANGLA = {
  cars: 'পদ্মা কার শোরুম', bikes: 'মেঘনা বাইক', rickshaw: 'রিকশা ও সিএনজি', depot: 'যমুনা বাস ডিপো',
  farm: 'কৃষি ট্রাক্টর', kitchen: 'কারওয়ান কাঁচাবাজার', garage: 'মোটর গ্যারেজ', grocery1: 'বিসমিল্লাহ স্টোর',
  tea1: 'মামার চা স্টল', grocery2: 'গ্রামের মুদি দোকান', tea2: 'বটতলা চা স্টল', haat: 'গ্রামের হাট', krishi: 'সার ও বীজ ঘর',
};

export function buildPlaces(world) {
  const b = world.builder;
  for (const l of LOCATIONS) {
    if (l.type === 'landmark') continue;
    const away = -l.face; // direction from the road into the plot
    const facing = l.face > 0 ? 0 : Math.PI;
    const at = (d) => l.z + away * d;
    let signZ, signY = 3.3;
    if (l.type === 'dealer') {
      b.flat(34, 26, '#a8a29a', l.x, 0.035, at(13));
      b.box(30, 4.5, 8, '#eeeae0', l.x, 2.25, at(30));
      b.box(26, 3, 0.1, '#6fa8c9', l.x, 1.6, at(25.9));
      b.box(31, 0.5, 9, '#006a4e', l.x, 4.75, at(30));
      world.solid(l.x, at(30), 30, 8, 5);
      for (const dx of [-17, 17]) { b.cylinder(0.12, 5, '#777', l.x + dx, 2.5, at(1)); b.box(1.6, 1, 0.08, '#f42a41', l.x + dx + 0.8, 4.4, at(1)); }
      signZ = at(25.6); signY = 5.6;
    } else if (l.type === 'market') {
      b.flat(30, 18, '#b59b76', l.x, 0.035, at(10));
      for (const dx of [-10, 0, 10]) {
        for (const d of [6, 13]) {
          b.box(6, 0.8, 2, '#8b5a2b', l.x + dx, 0.4, at(d));
          for (let k = 0; k < 14; k++) b.cylinder(0.2, 0.3, ['#d9432f', '#5fa04e', '#f0a030', '#7a3d8a'][k % 4], l.x + dx - 2.7 + k * 0.4, 0.95, at(d));
          for (const px of [-2.9, 2.9]) b.cylinder(0.08, 2.6, '#6b4a2b', l.x + dx + px, 1.3, at(d));
          b.box(6.6, 0.1, 3, d === 6 ? '#2f6f8f' : '#c4162c', l.x + dx, 2.7, at(d), 0.12 * away);
          world.solid(l.x + dx, at(d), 6, 2, 1.1);
        }
      }
      b.cylinder(0.15, 4, '#777', l.x - 4, 2, at(2));
      b.cylinder(0.15, 4, '#777', l.x + 4, 2, at(2));
      signZ = at(2); signY = 4.3;
    } else if (l.type === 'garage') {
      b.box(14, 4, 7, '#7d8790', l.x, 2, at(12));
      b.box(8, 3, 0.1, '#22262a', l.x, 1.5, at(8.45));
      for (let k = 0; k < 4; k++) b.cylinder(0.6, 0.3, '#151515', l.x + 6, 0.15 + k * 0.32, at(4));
      world.solid(l.x, at(12), 14, 7, 4);
      signZ = at(8.3); signY = 3.6;
    } else {
      // Small tin shop with a counter: grocery, tea stall, seed shop
      b.box(7, 3, 3, l.type === 'tea' ? '#b9854f' : '#c9a97d', l.x, 1.5, at(5.5));
      b.box(7.8, 0.12, 5, '#7f8c95', l.x, 3.15, at(4.8), away * 0.08);
      b.box(5, 0.9, 0.6, '#8b5a2b', l.x, 0.45, at(3.7));
      for (let k = 0; k < 12; k++) b.box(0.28, 0.4, 0.28, ['#f0c33c', '#d9432f', '#3f7fbf'][k % 3], l.x - 2.2 + k * 0.4, 1.1, at(3.7));
      for (const px of [-3.6, 3.6]) b.cylinder(0.08, 3, '#6b4a2b', l.x + px, 1.5, at(2.6));
      b.box(2.4, 0.4, 0.5, '#6b4a2b', l.x + 5, 0.2, at(3));
      world.solid(l.x, at(5), 7, 3.6, 3.2);
      signZ = at(2.3); signY = 3.55;
    }
    world.scene.add(sign(BANGLA[l.id], l.type === 'dealer' ? 14 : 5.5, l.x, signY, signZ, facing));
    b.disc(1, '#f7c948', l.x, 0.08, l.z); // yellow spot: stand here and press E
  }
}
