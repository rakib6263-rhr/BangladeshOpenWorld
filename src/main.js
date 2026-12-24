import * as THREE from 'three';
import { World } from './world/World.js';
import { createDebugView } from './world/DebugView.js';
import { Player } from './player/Player.js';
import { VehicleManager } from './vehicles/VehicleManager.js';
import { TrafficManager } from './traffic/TrafficManager.js';
import { Minimap } from './map/Minimap.js';
import { WorldMap } from './map/WorldMap.js';
import { Navigation } from './navigation/NavigationUI.js';
import { ShopManager } from './shops/ShopManager.js';
import { InputManager } from './systems/InputManager.js';
import { SaveSystem } from './systems/SaveSystem.js';
import { GameUI } from './ui/GameUI.js';
import { isBridgeSurfaceAt } from './world/Bridge.js';

const canvas = document.getElementById('game');
const isMobile = navigator.maxTouchPoints > 0 && window.matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('mobile', isMobile);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.25 : 1.5));
renderer.shadowMap.enabled = true;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 600);
const settings = SaveSystem.load();
const world = new World(scene);
const player = new Player(scene, settings.appearance);
const vehicles = new VehicleManager(scene, world);
const traffic = new TrafficManager(scene, world);
const debugView = createDebugView(world.net);
scene.add(debugView);
const input = new InputManager(canvas);
const save = () => SaveSystem.save(settings);
const navigation = new Navigation(world.net);
let state = 'start'; // 'start', 'playing', 'paused', 'map' or 'shop'
let orientationResumeState = null;

// Position and direction of whatever the player controls right now
const focus = () => {
  const v = vehicles.current;
  const p = v ? v.position : player.position;
  return { x: p.x, z: p.z, heading: v ? v.heading : player.model.rotation.y };
};
const mapData = () => ({
  world, player: focus(), route: navigation.route, destination: navigation.destination,
  routeError: navigation.error, debug: debugView.visible,
});

const ui = new GameUI({
  settings,
  input,
  onMap: () => openMap(),
  onPause: () => { if (state === 'playing') setState('paused'); },
  onExitVehicle: () => exitVehicle(),
  onCamera() {
    settings.firstPerson = !settings.firstPerson;
    save();
  },
  onStart(name) {
    settings.name = name;
    save();
    ui.setPlayerName(name);
    if (settings.destination && !navigation.destination) navigation.set(settings.destination, focus(), vehicles.current?.type);
    resume();
  },
  onResume: () => resume(),
  onRestart() {
    player.reset();
    vehicles.spawnStarters();
    navigation.clear();
    settings.destination = null;
    save();
    resume();
  },
  onRename() { setState('start'); },
  onSensitivity(value) { settings.sensitivity = value; save(); },
  onAppearance(appearance) {
    settings.appearance = appearance;
    player.setAppearance(appearance);
    if (vehicles.current) vehicles.current.setOccupied(true, appearance);
    save();
  },
});

const worldMap = new WorldMap(world, {
  getData: mapData,
  onSet(target) {
    navigation.set(target, focus(), vehicles.current?.type);
    settings.destination = navigation.destination;
    save();
  },
  onClear() { navigation.clear(); settings.destination = null; save(); },
  onClose: () => resume(),
});
const minimap = new Minimap(() => { if (state === 'playing' || state === 'paused') openMap(); });
const shops = new ShopManager(world.locations, vehicles, {
  settings, save,
  onClose(message) { resume(); if (typeof message === 'string') ui.message(message); },
});

function setState(next) {
  state = next;
  input.clear();
  ui.show(next);
  if (next !== 'map') worldMap.close();
  if (next !== 'shop') shops.close();
  if (next !== 'playing' && document.pointerLockElement) document.exitPointerLock();
}
function resume() { setState('playing'); input.lockMouse(); }
function openMap() { setState('map'); worldMap.open(); }

function syncOrientation() {
  const portrait = isMobile && window.innerHeight >= window.innerWidth;
  ui.setOrientationGate(portrait);
  if (portrait && state === 'playing') {
    orientationResumeState = 'playing';
    state = 'paused';
    input.clear();
    ui.show('paused');
    if (document.pointerLockElement) document.exitPointerLock();
  } else if (!portrait && orientationResumeState) {
    state = orientationResumeState;
    orientationResumeState = null;
    input.clear();
    ui.show(state);
  }
}

canvas.addEventListener('click', () => { if (state === 'playing') input.lockMouse(); });

// Pressing Esc while the mouse is captured releases it, so pause then
document.addEventListener('pointerlockchange', () => {
  if (!input.locked && state === 'playing') setState('paused');
});
window.addEventListener('keydown', (e) => {
  if (e.repeat || e.target.tagName === 'INPUT' || state === 'start') return;
  if (e.code === 'Escape') {
    if (state === 'playing') setState('paused');
    else setState('playing');
  } else if (e.code === 'KeyM') {
    if (state === 'map') resume();
    else if (state === 'playing') openMap();
  } else if (e.code === 'F2') {
    e.preventDefault();
    debugView.visible = !debugView.visible;
    if (state === 'map') worldMap.draw();
    ui.message(world.problems.length ? world.problems.join('; ') : `Road check passed: ${world.net.nodes.size} junctions, ${world.net.edges.length} roads`);
  }
});

function exitVehicle() {
  const v = vehicles.current;
  if (!v) return;
  if (Math.abs(v.speed) > 2) return ui.message('Slow down before getting out.');
  const spot = vehicles.exit([...vehicles.obstacles(v), ...traffic.circles(v.position)]);
  if (!spot) return ui.message('No room to get out here.');
  player.position.set(spot.x, world.groundHeight(spot.x, spot.z, v.onBridge), spot.z);
  player.onBridge = v.onBridge && isBridgeSurfaceAt(spot.x, spot.z);
  player.model.rotation.y = v.heading;
  player.vy = 0;
  ui.setVehicleControls(false);
  ui.setVehicle('');
  ui.setPrompt('');
}

function interact() {
  if (vehicles.current) return exitVehicle();
  const vehicle = nearestVehicle(player.position);
  if (vehicle) {
    if (Math.abs(vehicle.speed) > 2) return ui.message('Wait for the vehicle to stop before driving it.');
    traffic.removeForDriving(vehicle);
    if (!vehicles.enter(vehicle, player.appearance)) return;
    shops.last = vehicle;
    player.lookOffset = 0;
    ui.setVehicleControls(true, vehicle.type, vehicle.speed);
    return;
  }
  const place = shops.near(player.position);
  if (place) { setState('shop'); shops.open(place); }
}

function vehicleDistance(vehicle, position) {
  return Math.min(...vehicle.circles().map((c) => Math.hypot(c.x - position.x, c.z - position.z) - c.r));
}

function nearestVehicle(position) {
  const available = [vehicles.nearest(position), traffic.nearest(position)].filter(Boolean);
  available.sort((a, b) => vehicleDistance(a, position) - vehicleDistance(b, position));
  return available[0] || null;
}

function surface(p) {
  const road = world.net.surfaceAt(p.x, p.z);
  if (road) return road;
  if (world.isRiverAt(p.x, p.z)) return 'water';
  return world.areas.some((a) => a.kind !== 'water' && p.x > a.minX && p.x < a.maxX && p.z > a.minZ && p.z < a.maxZ) ? 'field' : null;
}

function step(dt) {
  if (input.pressed.has('KeyV')) { settings.firstPerson = !settings.firstPerson; save(); }
  if (input.pressed.has('KeyR')) { world.setRain(!world.raining); ui.message(world.raining ? 'Monsoon rain' : 'Rain stopped'); }
  if (input.pressed.has('KeyE')) interact();
  if (state !== 'playing') return;

  const v = vehicles.current;
  player.look(dt, input, settings.sensitivity, v);
  ui.setVehicleControls(!!v, v?.type, v?.speed);
  if (v) {
    const throttle = input.getAxis('forward');
    const steer = input.getAxis('steer');
    const others = [...vehicles.obstacles(v), ...traffic.circles(v.position)];
    v.drive(dt, throttle, steer, input.isDown('Space'), surface(v.position), world.raining, world, others);
  } else {
    player.update(dt, input, world, [...vehicles.obstacles(), ...traffic.circles(player.position)]);
  }
  const me = v ? v.circles() : [{
    x: player.position.x, y: player.position.y, z: player.position.z, r: 0.5,
  }];
  traffic.update(dt, [...me, ...vehicles.obstacles(v)]);
  navigation.update(dt, focus(), v?.type === 'boat' ? undefined : v?.type);

  if (v) {
    ui.setVehicle(`${v.spec.name} · ${Math.round(Math.abs(v.speed) * 3.6)} km/h${surface(v.position) === 'mud' ? ' · MUD' : ''}`);
    ui.setPrompt(Math.abs(v.speed) < 2 ? 'E: get out' : '');
  } else {
    ui.setVehicle('');
    const near = nearestVehicle(player.position);
    const place = shops.near(player.position);
    ui.setPrompt(near ? `Press E to Drive ${near.spec.name}` : place ? `E: enter ${place.name}` : '');
  }
}

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  if (state === 'map') worldMap.open();
  syncOrientation();
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
if (screen.orientation?.addEventListener) screen.orientation.addEventListener('change', resize);
resize();

const clock = new THREE.Clock();
let mapTimer = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05); // avoid huge jumps after switching tabs
  if (state === 'playing') step(dt);
  ui.update(dt);
  world.update(state === 'playing' ? dt : 0, focus());
  player.updateCamera(camera, dt, world, settings.firstPerson && state !== 'start', vehicles.current);
  mapTimer -= dt;
  if (mapTimer <= 0 && state !== 'start') { minimap.draw(mapData()); mapTimer = 0.1; }
  renderer.render(scene, camera);
  input.endFrame();
});

setState('start');
// For testing in the browser console
window.game = { player, world, vehicles, traffic, navigation, camera, renderer, shops, get state() { return state; } };
