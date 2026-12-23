// Every important place. The 3D buildings, both maps, GPS and shop menus all use this list.
// (x, z) is the doorstep the player walks to. "face" is the direction from the doorstep to the road (z).
export const LOCATION_TYPES = {
  dealer: { icon: '🚗', label: 'Vehicle showroom (free)' },
  grocery: { icon: '🛒', label: 'Grocery store' },
  tea: { icon: '☕', label: 'Tea stall' },
  market: { icon: '🧺', label: 'Market' },
  garage: { icon: '🔧', label: 'Garage' },
  farm: { icon: '🌾', label: 'Agriculture shop' },
  landmark: { icon: '📍', label: 'Landmark' },
};

export const LOCATIONS = [
  { id: 'cars', name: 'Padma Car Showroom', type: 'dealer', x: -130, z: -8.5, face: 1, sells: ['car'] },
  { id: 'bikes', name: 'Meghna Bike Shop', type: 'dealer', x: -70, z: 8.5, face: -1, sells: ['motorcycle', 'bicycle'] },
  { id: 'rickshaw', name: 'Rickshaw and CNG Garage', type: 'dealer', x: -190, z: 8.5, face: -1, sells: ['rickshaw', 'auto'] },
  { id: 'depot', name: 'Jamuna Bus and Truck Depot', type: 'dealer', x: -190, z: -68.5, face: 1, sells: ['bus', 'truck'] },
  { id: 'farm', name: 'Krishi Tractor and Van Shop', type: 'dealer', x: 115, z: -9, face: 1, sells: ['tractor', 'van'] },
  { id: 'kitchen', name: 'Karwan Kitchen Market', type: 'market', x: -70, z: -8.5, face: 1 },
  { id: 'garage', name: 'City Motor Garage', type: 'garage', x: -130, z: 68.5, face: -1 },
  { id: 'grocery1', name: 'Bismillah Grocery', type: 'grocery', x: -130, z: 8.5, face: -1 },
  { id: 'tea1', name: 'Mamar Tea Stall', type: 'tea', x: -104 - 26, z: -51.5, face: -1 },
  { id: 'grocery2', name: 'Village Grocery', type: 'grocery', x: 98, z: 8.5, face: -1 },
  { id: 'tea2', name: 'Banyan Tea Stall', type: 'tea', x: 135, z: 8.5, face: -1 },
  { id: 'haat', name: 'Village Haat', type: 'market', x: 117, z: 8.5, face: -1 },
  { id: 'krishi', name: 'Seed and Fertiliser Shop', type: 'farm', x: 135, z: -9, face: 1 },
  { id: 'bridge', name: 'River Bridge', type: 'landmark', x: 20, z: 0, face: 0 },
  { id: 'mustard', name: 'Mustard Fields', type: 'landmark', x: 195, z: -90, face: 0 },
  { id: 'pond', name: 'Village Pond', type: 'landmark', x: 120, z: 92, face: 0 },
];
