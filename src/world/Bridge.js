export const BRIDGE_DECK_HEIGHT = 6.5;
export const BRIDGE_ROAD_HALF_WIDTH = 5.5;
export const BRIDGE_START_X = -20;
export const BRIDGE_DECK_START_X = 10;
export const BRIDGE_DECK_END_X = 30;
export const BRIDGE_END_X = 60;

export function isBridgeSurfaceAt(x, z) {
  return Math.abs(z) <= BRIDGE_ROAD_HALF_WIDTH && x >= BRIDGE_START_X && x <= BRIDGE_END_X;
}

export function bridgeSurfaceAfterMove(onBridge, fromX, toX, toZ) {
  if (!isBridgeSurfaceAt(toX, toZ)) return false;
  if (onBridge) return true;
  return (fromX <= BRIDGE_START_X && toX > BRIDGE_START_X) ||
    (fromX >= BRIDGE_END_X && toX < BRIDGE_END_X);
}

export function groundHeightAt(x, z, onBridge = false) {
  return onBridge ? bridgeHeightAt(x, z) : 0;
}

export function bridgeHeightAt(x, z = 0) {
  if (!isBridgeSurfaceAt(x, z)) return 0;
  if (x <= BRIDGE_DECK_START_X) {
    return 0.04 + BRIDGE_DECK_HEIGHT * (x - BRIDGE_START_X) / (BRIDGE_DECK_START_X - BRIDGE_START_X);
  }
  if (x <= BRIDGE_DECK_END_X) return 0.04 + BRIDGE_DECK_HEIGHT;
  return 0.04 + BRIDGE_DECK_HEIGHT * (BRIDGE_END_X - x) / (BRIDGE_END_X - BRIDGE_DECK_END_X);
}

export function bridgeSlopeAt(x, z = 0) {
  if (Math.abs(z) > BRIDGE_ROAD_HALF_WIDTH || x <= BRIDGE_START_X || x >= BRIDGE_END_X) return 0;
  if (x < BRIDGE_DECK_START_X) return BRIDGE_DECK_HEIGHT / (BRIDGE_DECK_START_X - BRIDGE_START_X);
  if (x > BRIDGE_DECK_END_X) return -BRIDGE_DECK_HEIGHT / (BRIDGE_END_X - BRIDGE_DECK_END_X);
  return 0;
}
