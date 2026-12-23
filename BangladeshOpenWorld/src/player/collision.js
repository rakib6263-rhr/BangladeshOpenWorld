// Pure maths, no 3D code, so it is easy to test.
// A "box" is a solid area on the ground: { minX, maxX, minZ, maxZ, height }

// Moves a round player out of any box it overlaps. Sliding along walls happens naturally.
export function resolveCollisions(x, z, radius, boxes) {
  for (const b of boxes) {
    const nearX = Math.max(b.minX, Math.min(x, b.maxX));
    const nearZ = Math.max(b.minZ, Math.min(z, b.maxZ));
    const dx = x - nearX;
    const dz = z - nearZ;
    const dist = Math.hypot(dx, dz);
    if (dist >= radius) continue;
    if (dist > 0) {
      x = nearX + (dx / dist) * radius;
      z = nearZ + (dz / dist) * radius;
    } else {
      // Centre is inside the box: leave through the closest side
      const sides = [
        [x - b.minX, b.minX - radius, z], [b.maxX - x, b.maxX + radius, z],
        [z - b.minZ, x, b.minZ - radius], [b.maxZ - z, x, b.maxZ + radius],
      ].sort((a, c) => a[0] - c[0]);
      [, x, z] = sides[0];
    }
  }
  return { x, z };
}

// Push a moving circle out of other circles, including exact-centre overlaps.
export function resolveCircleCollisions(x, z, radius, circles, previous = null) {
  for (let pass = 0; pass < 4; pass++) {
    let moved = false;
    for (const circle of circles) {
      const dx = x - circle.x, dz = z - circle.z;
      const min = radius + circle.r;
      const distance = Math.hypot(dx, dz);
      if (distance >= min) continue;

      let nx, nz;
      if (distance > 0.001) {
        nx = dx / distance;
        nz = dz / distance;
      } else {
        const px = previous ? previous.x - circle.x : 1;
        const pz = previous ? previous.z - circle.z : 0;
        const length = Math.hypot(px, pz);
        nx = length > 0.001 ? px / length : 1;
        nz = length > 0.001 ? pz / length : 0;
      }
      x = circle.x + nx * min;
      z = circle.z + nz * min;
      moved = true;
    }
    if (!moved) break;
  }
  return { x, z };
}

// How far (0 to 1) the camera can go from "from" to "to" before hitting a box.
export function clearFraction(from, to, boxes) {
  const steps = 40;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = from.x + (to.x - from.x) * t;
    const y = from.y + (to.y - from.y) * t;
    const z = from.z + (to.z - from.z) * t;
    const hit = boxes.some((b) => y < b.height &&
      x > b.minX - 0.3 && x < b.maxX + 0.3 && z > b.minZ - 0.3 && z < b.maxZ + 0.3);
    if (hit) return Math.max(0.1, (i - 1) / steps);
  }
  return 1;
}
