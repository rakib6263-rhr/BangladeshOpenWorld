import * as THREE from 'three';
import { createRoadNetwork } from './RoadNetwork.js';
import { buildRoads } from './RoadMeshes.js';
import { buildCity } from './City.js';
import { buildVillage } from './Village.js';
import { buildPlaces } from './Places.js';
import { LOCATIONS } from './Locations.js';
import { Builder, seeded } from './Builder.js';
import { bridgeHeightAt, groundHeightAt } from './Bridge.js';
import { RIVER_WATERWAYS } from './RiverNetwork.js';
import { pointInRiver } from '../vehicles/vehicleRules.js';

export class World {
  constructor(scene) {
    this.scene = scene;
    this.bounds = { minX: -280, maxX: 285, minZ: -230, maxZ: 230 };
    this.colliders = [];
    this.areas = [];   // fields and water, shared with the maps
    this.waterways = RIVER_WATERWAYS;
    this.docks = [];
    this.random = seeded(11);
    this.builder = new Builder();
    this.net = createRoadNetwork();
    this.locations = LOCATIONS;
    this.problems = this.net.validate(LOCATIONS);
    if (this.problems.length) console.warn('Road network problems:', this.problems);

    this.addSky();
    this.addGround();
    const roads = buildRoads(this.net, this.random);
    this.roadMeshes = roads.meshes;
    scene.add(roads.group);
    this.addRiver();
    buildCity(this);
    buildPlaces(this);
    buildVillage(this);
    scene.add(this.builder.mesh());
    this.addRain();
  }

  addSky() {
    const { scene } = this;
    scene.background = new THREE.Color(0xbfe3f2);
    scene.fog = new THREE.Fog(0xbfe3f2, 90, 300);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x6b7f4a, 1.6);
    this.sun = new THREE.DirectionalLight(0xfff1d0, 1.8);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    Object.assign(this.sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, far: 220 });
    this.sun.shadow.bias = -0.0005;
    scene.add(this.hemi, this.sun, this.sun.target);
  }

  addGround() {
    const patch = (minX, maxX, color, y) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(maxX - minX, 500), new THREE.MeshLambertMaterial({ color }));
      m.rotation.x = -Math.PI / 2;
      m.position.set((minX + maxX) / 2, y, 0);
      m.receiveShadow = true;
      this.scene.add(m);
    };
    patch(-300, 10, 0x8f9179, -0.01);  // city ground
    patch(10, 320, 0x6f9e4c, -0.01);   // countryside
  }

  addRiver() {
    const b = this.builder;
    for (const waterway of this.waterways) {
      const halfWidth = waterway.width / 2;
      for (let i = 1; i < waterway.points.length; i++) {
        const a = waterway.points[i - 1], c = waterway.points[i];
        const dx = c.x - a.x, dz = c.z - a.z, length = Math.hypot(dx, dz);
        const nx = dz / length, nz = -dx / length;
        b.flat(waterway.width, length, '#4b91a8', (a.x + c.x) / 2, 0.01,
          (a.z + c.z) / 2, Math.atan2(dx, dz));
        this.areas.push({
          kind: 'water',
          minX: Math.min(a.x, c.x) - Math.abs(nx) * halfWidth,
          maxX: Math.max(a.x, c.x) + Math.abs(nx) * halfWidth,
          minZ: Math.min(a.z, c.z) - Math.abs(nz) * halfWidth,
          maxZ: Math.max(a.z, c.z) + Math.abs(nz) * halfWidth,
        });
      }
      for (const p of waterway.points.slice(1, -1)) {
        b.disc(halfWidth, '#4b91a8', p.x, 0.011, p.z);
        this.areas.push({
          kind: 'water', minX: p.x - halfWidth, maxX: p.x + halfWidth,
          minZ: p.z - halfWidth, maxZ: p.z + halfWidth,
        });
      }
    }

    for (const [x, z] of [[8.5, -45], [31.5, 60]]) {
      b.box(2, 0.6, 7, '#6b4226', x, 0.35, z);
      b.cylinder(1, 3, '#c9a35a', x, 1, z, Math.PI / 2);
    }

    for (const x of [9.4, 30.6]) {
      for (const z of [-5.7, 5.7]) {
        b.box(0.9, 6.3, 0.9, '#9a8a72', x, 3.15, z);
        this.solid(x, z, 0.9, 0.9, 6.3);
      }
    }
  }

  groundHeight(x, z, onBridge = false) {
    return groundHeightAt(x, z, onBridge);
  }

  isRiverAt(x, z, margin = 0) {
    return pointInRiver(x, z, this.waterways, margin);
  }

  isPlayerOverRiver(x, z, radius, onBridge = false) {
    if ((onBridge && bridgeHeightAt(x, z) > 0.1) || !this.isRiverAt(x, z, radius)) return false;
    return !this.docks.some((dock) =>
      x >= dock.minX - radius && x <= dock.maxX + radius &&
      z >= dock.minZ - radius && z <= dock.maxZ + radius);
  }

  addRain() {
    const points = new Float32Array(1500 * 6);
    for (let i = 0; i < 1500; i++) {
      const x = Math.random() * 60 - 30, y = Math.random() * 25, z = Math.random() * 60 - 30;
      points.set([x, y, z, x, y - 0.7, z], i * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(points, 3));
    this.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xdde8f5, transparent: true, opacity: 0.55 }));
    this.rain.visible = false;
    this.raining = false;
    this.scene.add(this.rain);
  }

  setRain(on) {
    this.raining = this.rain.visible = on;
    const sky = on ? 0x8b9aa6 : 0xbfe3f2;
    this.scene.background.set(sky);
    this.scene.fog.color.set(sky);
    this.scene.fog.near = on ? 40 : 90;
    this.sun.intensity = on ? 0.6 : 1.8;
    this.roadMeshes.mud.material.color.set(on ? 0x9a8a80 : 0xffffff);  // darker, wet mud
    this.roadMeshes.puddles.material.color.set(on ? 0xb8d8f0 : 0xffffff);
    this.roadMeshes.puddles.scale.y = 1;
    this.roadMeshes.puddles.position.y = on ? 0.02 : 0;
  }

  update(dt, focus) {
    // The sun's shadow area follows the player
    this.sun.position.set(focus.x + 40, 80, focus.z + 30);
    this.sun.target.position.set(focus.x, 0, focus.z);
    if (this.raining) {
      this.rain.position.set(focus.x, (this.rain.position.y - dt * 22) % 8, focus.z);
    }
  }

  solid(x, z, w, d, height) {
    this.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, height });
  }
}
