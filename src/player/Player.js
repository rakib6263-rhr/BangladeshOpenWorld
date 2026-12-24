import * as THREE from 'three';
import { resolveCollisions, resolveCircleCollisions, clearFraction } from './collision.js';
import { normalizeAppearance } from './appearance.js';
import { bridgeSurfaceAfterMove } from '../world/Bridge.js';

const WALK = 4, RUN = 8, JUMP = 7.5, GRAVITY = 22, RADIUS = 0.45;
const SPAWN = { x: -130, z: 6.5 };

export class Player {
  constructor(scene, appearance) {
    this.model = new THREE.Group();
    this.legs = [];
    this.arms = [];
    this.appearance = normalizeAppearance(appearance);
    this.build();
    scene.add(this.model);
    this.cameraTarget = new THREE.Vector3();
    this.reset();
  }

  build() {
    const mat = (color) => new THREE.MeshLambertMaterial({ color });
    this.materials = {
      skin: mat(this.appearance.skin),
      shirt: mat(this.appearance.shirt),
      trousers: mat(this.appearance.trousers),
      hair: mat(this.appearance.hair),
    };
    const { skin, shirt, trousers, hair } = this.materials;
    const box = (w, h, d, material, y, parent = this.model) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.y = y;
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    };
    box(0.62, 0.7, 0.34, shirt, 1.2);
    box(0.38, 0.38, 0.36, skin, 1.75);
    box(0.42, 0.13, 0.4, hair, 1.98);
    box(0.07, 0.07, 0.04, hair, 1.78).position.set(-0.09, 1.78, 0.19);
    box(0.07, 0.07, 0.04, hair, 1.78).position.set(0.09, 1.78, 0.19);
    for (const side of [-1, 1]) {
      // Each limb hangs from a pivot so it swings from the hip or shoulder
      const leg = new THREE.Group();
      leg.position.set(side * 0.17, 0.85, 0);
      box(0.24, 0.85, 0.28, trousers, -0.425, leg);
      const arm = new THREE.Group();
      arm.position.set(side * 0.42, 1.5, 0);
      box(0.18, 0.66, 0.22, shirt, -0.3, arm);
      box(0.16, 0.16, 0.2, skin, -0.7, arm);
      this.model.add(leg, arm);
      this.legs.push(leg);
      this.arms.push(arm);
    }
  }

  get position() { return this.model.position; }

  setAppearance(appearance) {
    this.appearance = normalizeAppearance(appearance);
    for (const [part, material] of Object.entries(this.materials)) {
      material.color.set(this.appearance[part]);
    }
  }

  reset() {
    this.model.position.set(SPAWN.x, 0, SPAWN.z);
    this.model.rotation.y = Math.PI / 2; // facing east, towards the village
    this.yaw = -Math.PI / 2;
    this.pitch = 0.28;
    this.lookOffset = 0;
    this.lookTimer = 0;
    this.vy = 0;
    this.walkTime = 0;
    this.onBridge = false;
    this.snapCamera = true;
  }

  look(dt, input, sensitivity, vehicle) {
    this.pitch = THREE.MathUtils.clamp(this.pitch + input.mouseY * 0.002 * sensitivity, -0.5, 1.2);
    const turn = input.mouseX * 0.0025 * sensitivity;
    if (!vehicle) { this.yaw -= turn; return; }
    // In a vehicle the camera drifts back behind it when the mouse is still
    this.lookOffset -= turn;
    this.lookTimer = input.mouseX ? 1.5 : this.lookTimer - dt;
    if (this.lookTimer <= 0) this.lookOffset *= Math.exp(-3 * dt);
    const wanted = vehicle.heading + Math.PI + this.lookOffset;
    const diff = Math.atan2(Math.sin(wanted - this.yaw), Math.cos(wanted - this.yaw));
    this.yaw += diff * Math.min(1, dt * 5);
  }

  update(dt, input, world, obstacles) {
    const forward = input.getAxis('forward');
    const side = input.getAxis('side');
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    let dx = -sin * forward + cos * side;
    let dz = -cos * forward - sin * side;
    const length = Math.hypot(dx, dz);
    const speed = input.isDown('ShiftLeft', 'ShiftRight') ? RUN : WALK;
    const pos = this.model.position;

    if (length > 0) {
      dx /= length;
      dz /= length;
      const b = world.bounds;
      let next = resolveCollisions(
        THREE.MathUtils.clamp(pos.x + dx * speed * dt, b.minX, b.maxX),
        THREE.MathUtils.clamp(pos.z + dz * speed * dt, b.minZ, b.maxZ),
        RADIUS, world.colliders);
      next = resolveCircleCollisions(next.x, next.z, RADIUS, obstacles, pos);
      next = resolveCollisions(next.x, next.z, RADIUS, world.colliders);
      next = resolveCircleCollisions(next.x, next.z, RADIUS, obstacles, pos);
      const onBridge = bridgeSurfaceAfterMove(this.onBridge, pos.x, next.x, next.z);
      if (world.isPlayerOverRiver(next.x, next.z, RADIUS, onBridge)) next = { x: pos.x, z: pos.z };
      else this.onBridge = onBridge;
      pos.x = next.x;
      pos.z = next.z;
      // Turn smoothly towards the walking direction (shortest way round)
      const wanted = Math.atan2(dx, dz);
      const diff = Math.atan2(Math.sin(wanted - this.model.rotation.y), Math.cos(wanted - this.model.rotation.y));
      this.model.rotation.y += diff * Math.min(1, dt * 12);
      this.walkTime += dt * speed * 2.2;
    }

    const groundY = world.groundHeight(pos.x, pos.z, this.onBridge);
    const grounded = pos.y <= groundY + 0.001;
    if (input.pressed.has('Space') && grounded) this.vy = JUMP;
    this.vy -= GRAVITY * dt;
    pos.y = Math.max(groundY, pos.y + this.vy * dt);
    if (pos.y <= groundY + 0.001) {
      pos.y = groundY;
      this.vy = 0;
    }

    const swing = length > 0 ? Math.sin(this.walkTime) * (speed === RUN ? 0.9 : 0.55) : 0;
    this.legs[0].rotation.x = swing;
    this.legs[1].rotation.x = -swing;
    this.arms[0].rotation.x = -swing;
    this.arms[1].rotation.x = swing;
  }

  updateCamera(camera, dt, world, firstPerson, vehicle) {
    const pos = vehicle ? vehicle.position : this.model.position;
    const look = new THREE.Vector3(
      -Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch),
      -Math.cos(this.yaw) * Math.cos(this.pitch));
    this.model.visible = !firstPerson && !vehicle;
    const size = vehicle ? vehicle.spec.length : 0;
    const eye = !vehicle ? 1.75 : vehicle.type === 'bus' || vehicle.type === 'truck' ? 2.7 :
      vehicle.type === 'boat' ? 2.1 : 1.8;

    if (firstPerson) {
      const seats = {
        car: [0.45, 0.2], bus: [0.55, 3.3], truck: [0.45, 2.3], motorcycle: [0, -0.15],
        bicycle: [0, -0.3], rickshaw: [0, 0.25], auto: [0.25, 0.55], tractor: [0.35, -0.8],
        van: [0, 0.25], boat: [0, -0.4],
      };
      const [seatX, seatZ] = vehicle ? seats[vehicle.type] : [0, 0];
      const cos = vehicle ? Math.cos(vehicle.heading) : 0;
      const sin = vehicle ? Math.sin(vehicle.heading) : 0;
      camera.position.set(pos.x + cos * seatX + sin * seatZ, pos.y + eye,
        pos.z - sin * seatX + cos * seatZ);
      camera.lookAt(camera.position.clone().add(look));
      this.snapCamera = true;
      return;
    }
    const target = new THREE.Vector3(pos.x, pos.y + (vehicle ? eye : 1.6), pos.z);
    if (this.snapCamera) this.cameraTarget.copy(target);
    else this.cameraTarget.lerp(target, 1 - Math.exp(-(vehicle ? 30 : 15) * dt));
    this.snapCamera = false;

    const wanted = this.cameraTarget.clone().addScaledVector(look, -(7 + size));
    wanted.y = Math.max(0.4, wanted.y);
    const t = clearFraction(this.cameraTarget, wanted, world.colliders);
    camera.position.lerpVectors(this.cameraTarget, wanted, t);
    camera.lookAt(this.cameraTarget);
  }
}
