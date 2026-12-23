// What happens when you press E at a shop.
import { LOCATION_TYPES } from '../world/Locations.js';
import { VEHICLE_TYPES } from '../vehicles/Vehicle.js';

const GOODS = {
  grocery: ['Rice', 'Lentils', 'Biscuits', 'Soybean oil'],
  market: ['Hilsa fish', 'Potatoes', 'Mangoes', 'Green chillies'],
  farm: ['Paddy seed', 'Mustard seed', 'Fertiliser'],
  tea: ['Cup of milk tea', 'Singara', 'Banana'],
};

const $ = (id) => document.getElementById(id);

export class ShopManager {
  constructor(locations, vehicles, { settings, save, onClose }) {
    this.locations = locations;
    this.vehicles = vehicles;
    this.settings = settings;
    this.save = save;
    this.onClose = onClose;
    $('shop-close').addEventListener('click', (e) => { e.target.blur(); onClose(); });
  }

  near(position) {
    return this.locations.find((l) => l.type !== 'landmark' && Math.hypot(l.x - position.x, l.z - position.z) < 4.5);
  }

  open(place) {
    $('shop').classList.remove('hidden');
    $('shop-title').textContent = `${LOCATION_TYPES[place.type].icon} ${place.name}`;
    $('shop-message').textContent = '';
    const items = $('shop-items');
    items.textContent = '';
    const button = (label, action) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.addEventListener('click', () => { b.blur(); action(); });
      items.append(b);
    };
    if (place.type === 'dealer') {
      $('shop-message').textContent = 'All vehicles are free.';
      for (const type of place.sells) {
        button(`Take a ${VEHICLE_TYPES[type].name}`, () => {
          this.vehicles.takeFromDealer(place, type);
          this.onClose(`Your ${VEHICLE_TYPES[type].name} is parked in the yard.`);
        });
      }
    } else if (place.type === 'garage') {
      button('Bring my last vehicle here', () => {
        const v = this.last;
        if (!v || !this.vehicles.list.includes(v)) { $('shop-message').textContent = 'Drive a vehicle first.'; return; }
        v.position.set(place.x + 9, 0, place.z + 3.5 * -place.face);
        v.heading = Math.PI / 2;
        v.mesh.rotation.set(0, v.heading, 0);
        v.speed = 0;
        this.onClose('Your vehicle has been towed here.');
      });
    } else {
      for (const item of GOODS[place.type]) {
        button(`Take ${item}`, () => {
          this.settings.bag[item] = (this.settings.bag[item] || 0) + 1;
          this.save();
          this.showBag();
        });
      }
      this.showBag();
    }
  }

  showBag() {
    const list = Object.entries(this.settings.bag).map(([k, n]) => `${k} × ${n}`).join(', ');
    $('shop-message').textContent = `Your bag: ${list || 'empty'}`;
  }

  close() { $('shop').classList.add('hidden'); }
}
