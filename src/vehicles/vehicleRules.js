import { projectOnPolyline } from '../world/RoadNetwork.js';
import { RIVER_WATERWAYS } from '../world/RiverNetwork.js';
import { bridgeHeightAt } from '../world/Bridge.js';

export const RIVER_BANK_X = [10, 30];
export const BRIDGE_HALF_WIDTH = 5.2;

export function roadVehicleBlockedByWater(currentX, nextX, z) {
  const onBridgeRoad = Math.abs(z) <= BRIDGE_HALF_WIDTH &&
    bridgeHeightAt(currentX, z) > 0 && bridgeHeightAt(nextX, z) > 0;
  return !onBridgeRoad && pointInRiver(nextX, z, RIVER_WATERWAYS);
}

export function boatFitsWater(circles, waterways) {
  return waterways.length > 0 && circles.every((circle) =>
    waterways.some((waterway) =>
      projectOnPolyline(waterway.points, circle.x, circle.z).distance + circle.r <= waterway.width / 2));
}

export function pointInRiver(x, z, waterways, margin = 0) {
  return waterways.some((waterway) =>
    projectOnPolyline(waterway.points, x, z).distance <= waterway.width / 2 + margin);
}

export function waterwayBankSpots(x, z, waterways, bankOffset = 0.7) {
  let nearest = null;
  for (const waterway of waterways) {
    const hit = projectOnPolyline(waterway.points, x, z);
    if (!nearest || hit.distance < nearest.hit.distance) nearest = { waterway, hit };
  }
  if (!nearest) return [];

  const { points } = nearest.waterway;
  const { segment, x: px, z: pz } = nearest.hit;
  const a = points[segment - 1], b = points[segment];
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  if (!length) return [];
  const nx = (b.z - a.z) / length, nz = -(b.x - a.x) / length;
  const offset = nearest.waterway.width / 2 + bankOffset;
  return [
    { x: px + nx * offset, z: pz + nz * offset },
    { x: px - nx * offset, z: pz - nz * offset },
  ];
}
