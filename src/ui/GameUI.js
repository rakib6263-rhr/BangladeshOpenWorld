// Controls the menus and on-screen text.
const $ = (id) => document.getElementById(id);
const APPEARANCE_PARTS = ['shirt', 'trousers', 'skin', 'hair'];

export class GameUI {
  constructor({ settings, input, onStart, onResume, onRestart, onRename, onSensitivity, onAppearance, onMap, onPause, onExitVehicle, onCamera }) {
    this.input = input;
    this.joystickPointer = null;
    this.controlReleases = new Set();
    $('name').value = settings.name;
    $('sensitivity').value = settings.sensitivity;
    this.messageTimer = 0;
    this.appearanceInputs = APPEARANCE_PARTS.map((part) => $(`color-${part}`));
    this.appearanceInputs.forEach((input, index) => {
      input.value = settings.appearance[APPEARANCE_PARTS[index]];
      input.addEventListener('input', () => {
        const appearance = Object.fromEntries(
          APPEARANCE_PARTS.map((part) => [part, $(`color-${part}`).value]),
        );
        this.updateAppearancePreview(appearance);
        onAppearance(appearance);
      });
    });
    this.updateAppearancePreview(settings.appearance);

    $('start-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('name').value.trim();
      if (!name) {
        $('name-error').textContent = 'Please type a name before starting.';
        $('name').focus();
        return;
      }
      $('name-error').textContent = '';
      document.activeElement.blur();
      if (document.body.classList.contains('mobile')) this.enterFullscreen();
      onStart(name);
    });
    $('resume').addEventListener('click', (e) => { e.target.blur(); onResume(); });
    $('restart').addEventListener('click', (e) => { e.target.blur(); onRestart(); });
    $('rename').addEventListener('click', (e) => { e.target.blur(); onRename(); });
    $('sensitivity').addEventListener('input', (e) => onSensitivity(Number(e.target.value)));
    $('sensitivity').addEventListener('change', (e) => e.target.blur());

    this.setOrientationGate(this.isMobilePortrait());
    const mobileMap = $('mobile-map');
    if (mobileMap) mobileMap.addEventListener('click', onMap);
    const mobilePause = $('mobile-pause');
    if (mobilePause) mobilePause.addEventListener('click', onPause);
    const mobileCamera = $('mobile-camera');
    if (mobileCamera) mobileCamera.addEventListener('click', onCamera);
    const mobileFullscreen = $('mobile-fullscreen');
    if (mobileFullscreen) mobileFullscreen.addEventListener('click', () => this.toggleFullscreen());
    const mobileExit = $('mobile-exit');
    if (mobileExit) mobileExit.addEventListener('click', onExitVehicle);
    document.addEventListener('fullscreenchange', () => this.updateFullscreenButton());
    this.updateFullscreenButton();

    document.querySelectorAll('.touch-key').forEach((button) => {
      let pointerId = null;
      const release = () => {
        if (pointerId === null) return;
        this.input.touchUp(pointerId);
        pointerId = null;
        button.classList.remove('pressed');
      };
      this.controlReleases.add(release);
      button.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (pointerId !== null) return;
        pointerId = e.pointerId;
        this.input.touchDown(pointerId, button.dataset.key);
        button.classList.add('pressed');
        button.setPointerCapture(pointerId);
      });
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
    });

    const stick = $('move-stick');
    const knob = stick?.querySelector('.joystick-knob');
    const moveStick = (e) => {
      if (e.pointerId !== this.joystickPointer) return;
      e.preventDefault();
      const rect = stick.getBoundingClientRect();
      const radius = rect.width * 0.34;
      let x = e.clientX - (rect.left + rect.width / 2);
      let y = e.clientY - (rect.top + rect.height / 2);
      const distance = Math.hypot(x, y);
      if (distance > radius) { x *= radius / distance; y *= radius / distance; }
      const offsetX = x / radius, offsetY = y / radius;
      this.input.setJoystick(offsetX, offsetY);
      knob.style.setProperty('--stick-x', `${x}px`);
      knob.style.setProperty('--stick-y', `${y}px`);
    };
    const releaseStick = (e) => {
      if (e && e.pointerId !== this.joystickPointer) return;
      this.joystickPointer = null;
      this.input.setJoystick(0, 0);
      knob.style.setProperty('--stick-x', '0px');
      knob.style.setProperty('--stick-y', '0px');
    };
    if (stick && knob) {
      this.controlReleases.add(() => releaseStick());
      stick.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (this.joystickPointer !== null) return;
        this.joystickPointer = e.pointerId;
        stick.setPointerCapture(e.pointerId);
        moveStick(e);
      });
      stick.addEventListener('pointermove', moveStick);
      stick.addEventListener('pointerup', releaseStick);
      stick.addEventListener('pointercancel', releaseStick);
      stick.addEventListener('lostpointercapture', releaseStick);
    }
    window.addEventListener('blur', () => this.releaseControls());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.releaseControls();
    });
  }

  releaseControls() {
    for (const release of this.controlReleases) release();
  }

  enterFullscreen() {
    const request = document.documentElement.requestFullscreen;
    if (!request) {
      this.message('Fullscreen is unavailable. You can continue playing or use your browser controls.');
    } else {
      try {
        Promise.resolve(request.call(document.documentElement)).catch(() => {
          this.message('Fullscreen was blocked. Use the fullscreen button to try again.');
        });
      } catch {
        this.message('Fullscreen was blocked. Use the fullscreen button to try again.');
      }
    }

    const lock = screen.orientation && screen.orientation.lock;
    if (lock) {
      try { Promise.resolve(lock.call(screen.orientation, 'landscape')).catch(() => {}); } catch { /* optional browser feature */ }
    }
  }

  toggleFullscreen() {
    if (document.fullscreenElement) {
      if (document.exitFullscreen) {
        try { Promise.resolve(document.exitFullscreen()).catch(() => this.message('Could not exit fullscreen.')); }
        catch { this.message('Could not exit fullscreen.'); }
      }
      return;
    }
    this.enterFullscreen();
  }

  updateFullscreenButton() {
    const fullscreen = !!document.fullscreenElement;
    const button = $('mobile-fullscreen');
    if (!button) return;
    button.textContent = fullscreen ? 'Window' : 'Fullscreen';
    button.setAttribute('aria-label', fullscreen ? 'Exit fullscreen' : 'Enter fullscreen');
  }

  isMobilePortrait() {
    return document.body.classList.contains('mobile') && window.innerHeight >= window.innerWidth;
  }

  setOrientationGate(visible) {
    $('orientation-screen').classList.toggle('hidden', !visible);
    $('start-game').disabled = visible;
  }

  setVehicleControls(active, type, speed = 0) {
    const controls = $('mobile-controls');
    if (controls) controls.classList.toggle('vehicle-mode', active);
    const vehicleControls = $('mobile-vehicle-controls');
    if (vehicleControls) vehicleControls.classList.toggle('hidden', !active);
    const stick = $('move-stick');
    if (stick) stick.classList.toggle('hidden', active);
    const exitButton = $('mobile-exit');
    if (exitButton) exitButton.textContent = type === 'boat' ? 'EXIT BOAT' : 'EXIT CAR';
    const speedValue = $('mobile-speed-value');
    if (speedValue) speedValue.textContent = String(Math.round(Math.abs(speed) * 3.6));
    document.body.classList.toggle('driving', active);
  }

  updateAppearancePreview(appearance) {
    const preview = $('appearance-preview');
    preview.style.setProperty('--shirt-color', appearance.shirt);
    preview.style.setProperty('--trousers-color', appearance.trousers);
    preview.style.setProperty('--skin-color', appearance.skin);
    preview.style.setProperty('--hair-color', appearance.hair);
  }

  // screen is 'start', 'playing', 'paused', 'map' or 'shop'
  show(screen) {
    $('loading').classList.add('hidden');
    $('start').classList.toggle('hidden', screen !== 'start');
    $('pause').classList.toggle('hidden', screen !== 'paused');
    $('hud').classList.toggle('hidden', screen === 'start');
    $('mobile-controls').classList.toggle('hidden', screen !== 'playing');
    if (screen !== 'playing') this.releaseControls();
    if (screen === 'start' && !document.body.classList.contains('mobile')) $('name').focus();
  }

  setPlayerName(name) { $('player-name').textContent = name; }
  setPrompt(text) { $('prompt').textContent = text; $('prompt').classList.toggle('hidden', !text); }
  setVehicle(text) { $('vehicle-info').textContent = text; $('vehicle-info').classList.toggle('hidden', !text); }

  message(text) { $('message').textContent = text; $('message').classList.remove('hidden'); this.messageTimer = 3; }

  update(dt) {
    this.messageTimer -= dt;
    if (this.messageTimer <= 0) $('message').classList.add('hidden');
  }
}
