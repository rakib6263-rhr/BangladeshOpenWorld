export const BRIDGE_DECK_HEIGHT = 6.5;
export const BRIDGE_ROAD_HALF_WIDTH = 5.5;

export function bridgeHeightAt(x, z = 0) {
  if (Math.abs(z) > BRIDGE_ROAD_HALF_WIDTH || x < -20 || x > 60) return 0;
  if (x <= 10) return 0.04 + BRIDGE_DECK_HEIGHT * (x + 20) / 30;
  if (x <= 30) return 0.04 + BRIDGE_DECK_HEIGHT;
  return 0.04 + BRIDGE_DECK_HEIGHT * (60 - x) / 30;
}

export function bridgeSlopeAt(x, z = 0) {
  if (Math.abs(z) > BRIDGE_ROAD_HALF_WIDTH || x <= -20 || x >= 60) return 0;
  if (x < 10) return BRIDGE_DECK_HEIGHT / 30;
  if (x > 30) return -BRIDGE_DECK_HEIGHT / 30;
  return 0;
}
