// Controls the menus and on-screen text.
const $ = (id) => document.getElementById(id);
const APPEARANCE_PARTS = ['shirt', 'trousers', 'skin', 'hair'];

export class GameUI {
  constructor({ settings, onStart, onResume, onRestart, onRename, onSensitivity, onAppearance }) {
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
    if (screen === 'start') $('name').focus();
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
