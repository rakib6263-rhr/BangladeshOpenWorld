export const RIVER_BANK_X = [10, 30];
export const BRIDGE_HALF_WIDTH = 5.2;

export function roadVehicleBlockedByWater(currentX, nextX, z) {
  const [westBank, eastBank] = RIVER_BANK_X;
  const entersFromWest = currentX < westBank && nextX >= westBank && nextX <= eastBank;
  const entersFromEast = currentX > eastBank && nextX <= eastBank && nextX >= westBank;
  const continuesThroughWater = currentX >= westBank && currentX <= eastBank &&
    nextX >= westBank && nextX <= eastBank;
  return (entersFromWest || entersFromEast || continuesThroughWater) &&
    Math.abs(z) > BRIDGE_HALF_WIDTH;
}

export function boatBounds(waterZone, worldBounds, spec) {
  const bridgeClearance = BRIDGE_HALF_WIDTH + spec.length / 2 + 0.5;
  return {
    minX: RIVER_BANK_X[0] + spec.width / 2,
    maxX: RIVER_BANK_X[1] - spec.width / 2,
    minZ: waterZone < 0 ? worldBounds.minZ + spec.length / 2 : bridgeClearance,
    maxZ: waterZone < 0 ? -bridgeClearance : worldBounds.maxZ - spec.length / 2,
  };
}
