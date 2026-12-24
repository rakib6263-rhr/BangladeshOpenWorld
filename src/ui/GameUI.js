// Controls the menus and on-screen text.
const $ = (id) => document.getElementById(id);
const APPEARANCE_PARTS = ['shirt', 'trousers', 'skin', 'hair'];

export class GameUI {
  constructor({ settings, input, onStart, onResume, onRestart, onRename, onSensitivity, onAppearance, onMap, onPause }) {
    this.input = input;
    this.joystickPointer = null;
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
      onStart(name);
    });
    $('resume').addEventListener('click', (e) => { e.target.blur(); onResume(); });
    $('restart').addEventListener('click', (e) => { e.target.blur(); onRestart(); });
    $('rename').addEventListener('click', (e) => { e.target.blur(); onRename(); });
    $('sensitivity').addEventListener('input', (e) => onSensitivity(Number(e.target.value)));
    $('sensitivity').addEventListener('change', (e) => e.target.blur());

    this.setOrientationGate(this.isMobilePortrait());
    $('mobile-map').addEventListener('click', onMap);
    $('mobile-pause').addEventListener('click', onPause);
    $('mobile-settings').addEventListener('click', onPause);

    document.querySelectorAll('.touch-key').forEach((button) => {
      let pointerId = null;
      const release = () => {
        if (pointerId === null) return;
        this.input.touchUp(pointerId);
        pointerId = null;
      };
      button.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (pointerId !== null) return;
        pointerId = e.pointerId;
        this.input.touchDown(pointerId, button.dataset.key);
        button.setPointerCapture(pointerId);
      });
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
    });

    const stick = $('move-stick');
    const knob = stick.querySelector('.joystick-knob');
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
      if (e.pointerId !== this.joystickPointer) return;
      this.joystickPointer = null;
      this.input.setJoystick(0, 0);
      knob.style.setProperty('--stick-x', '0px');
      knob.style.setProperty('--stick-y', '0px');
    };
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

  isMobilePortrait() {
    return document.body.classList.contains('mobile') && window.innerHeight >= window.innerWidth;
  }

  setOrientationGate(visible) {
    $('orientation-screen').classList.toggle('hidden', !visible);
    $('start-game').disabled = visible;
  }

  setVehicleControls(active) {
    $('mobile-controls').classList.toggle('vehicle-mode', active);
    $('mobile-vehicle-controls').classList.toggle('hidden', !active);
    $('move-stick').classList.toggle('hidden', active);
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
