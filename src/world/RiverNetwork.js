export const RIVER_WATERWAYS = [
  {
    id: 'main',
    width: 20,
    points: [{ x: 20, z: -180 }, { x: 20, z: 180 }],
  },
  {
    id: 'city-perimeter',
    width: 14,
    points: [
      { x: 20, z: -180 }, { x: -258, z: -180 },
      { x: -258, z: 180 }, { x: 20, z: 180 },
    ],
  },
  {
    id: 'village-perimeter',
    width: 14,
    points: [
      { x: 20, z: -180 }, { x: 55, z: -180 }, { x: 270, z: -180 },
      { x: 270, z: 180 }, { x: 55, z: 180 }, { x: 20, z: 180 },
    ],
  },
];
