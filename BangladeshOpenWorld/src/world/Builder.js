// Collects thousands of simple shapes and merges them into ONE mesh, so the game stays fast.
import * as THREE from 'three';

const cache = new Map();
function shape(key, make) {
  if (!cache.has(key)) {
    const g = make().toNonIndexed();
    cache.set(key, { position: g.attributes.position.array, normal: g.attributes.normal.array });
  }
  return cache.get(key);
}

const matrix = new THREE.Matrix4(), normalMatrix = new THREE.Matrix3(), quat = new THREE.Quaternion();
const euler = new THREE.Euler(), v = new THREE.Vector3(), color = new THREE.Color();

export class Builder {
  constructor() { this.position = []; this.normal = []; this.color = []; }

  add(geo, x, y, z, sx, sy, sz, hex, rx = 0, ry = 0, rz = 0) {
    quat.setFromEuler(euler.set(rx, ry, rz, 'YXZ'));
    matrix.compose(new THREE.Vector3(x, y, z), quat, new THREE.Vector3(sx, sy, sz));
    normalMatrix.getNormalMatrix(matrix);
    color.set(hex);
    for (let i = 0; i < geo.position.length; i += 3) {
      v.fromArray(geo.position, i).applyMatrix4(matrix);
      this.position.push(v.x, v.y, v.z);
      v.fromArray(geo.normal, i).applyMatrix3(normalMatrix).normalize();
      this.normal.push(v.x, v.y, v.z);
      this.color.push(color.r, color.g, color.b);
    }
  }

  box(w, h, d, hex, x, y, z, rx, ry, rz) {
    this.add(shape('box', () => new THREE.BoxGeometry(1, 1, 1)), x, y, z, w, h, d, hex, rx, ry, rz);
  }
  cylinder(r, h, hex, x, y, z, rx, ry, rz) {
    this.add(shape('cyl', () => new THREE.CylinderGeometry(1, 1, 1, 10)), x, y, z, r, h, r, hex, rx, ry, rz);
  }
  cone(r, h, hex, x, y, z, rx, ry, rz) {
    this.add(shape('cone', () => new THREE.ConeGeometry(1, 1, 6)), x, y, z, r, h, r, hex, rx, ry, rz);
  }
  // Flat disc and flat rectangle lying on the ground
  disc(r, hex, x, y, z) {
    this.add(shape('disc', () => new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2)), x, y, z, r, 1, r, hex);
  }
  flat(w, d, hex, x, y, z, ry = 0) {
    this.add(shape('flat', () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)), x, y, z, w, 1, d, hex, 0, ry, 0);
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    g.computeBoundingSphere();
    return g;
  }

  mesh(shadows = true) {
    const m = new THREE.Mesh(this.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.castShadow = shadows;
    m.receiveShadow = true;
    return m;
  }
}

// A text board, used for Bangla shop signs
export function sign(text, width, x, y, z, ry = 0, background = '#006a4e') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const g = canvas.getContext('2d');
  g.fillStyle = background;
  g.fillRect(0, 0, 512, 112);
  g.fillStyle = '#fff';
  g.font = 'bold 60px "Nirmala UI", Vrinda, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 58, 490);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 112 / 512), new THREE.MeshBasicMaterial({ map }));
  board.position.set(x, y, z);
  board.rotation.y = ry;
  return board;
}

// Same "random" numbers every run, so the town never changes between visits
export function seeded(seed = 7) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}
