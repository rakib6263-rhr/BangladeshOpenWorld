// F2: shows road nodes, edges and road IDs in 3D. Disconnected roads are red.
import * as THREE from 'three';

function label(text) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 48;
  const g = c.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, 128, 48);
  g.fillStyle = '#fff';
  g.font = '28px monospace';
  g.textAlign = 'center';
  g.fillText(text, 64, 34);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  s.scale.set(5, 1.9, 1);
  return s;
}

export function createDebugView(net) {
  const group = new THREE.Group();
  const connected = net.reachableFrom(net.nodes.keys().next().value);
  for (const e of net.edges) {
    const points = e.points.map((p) => new THREE.Vector3(p.x, 0.6, p.z));
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({ color: connected.has(e.a) ? 0xff00cc : 0xff0000 })));
    const i = Math.floor((points.length - 1) / 2);
    const l = label(e.id);
    l.position.lerpVectors(points[i], points[i + 1], 0.5).setY(2);
    group.add(l);
  }
  const ball = new THREE.SphereGeometry(0.8);
  for (const n of net.nodes.values()) {
    const m = new THREE.Mesh(ball, new THREE.MeshBasicMaterial({ color: connected.has(n.id) ? 0x00e5ff : 0xff0000 }));
    m.position.set(n.x, 0.8, n.z);
    group.add(m);
  }
  group.visible = false;
  return group;
}
