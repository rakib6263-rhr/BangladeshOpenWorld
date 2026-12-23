import { DEFAULT_APPEARANCE, normalizeAppearance } from '../player/appearance.js';

// Saves small settings in the browser. Never crashes if storage is blocked.
const KEY = 'bangladesh-open-world';
const defaults = () => ({
  name: '', sensitivity: 1, firstPerson: false, bag: {}, destination: null,
  appearance: { ...DEFAULT_APPEARANCE },
});

export const SaveSystem = {
  load() {
    try {
      const settings = { ...defaults(), ...JSON.parse(localStorage.getItem(KEY) || '{}') };
      settings.appearance = normalizeAppearance(settings.appearance);
      return settings;
    } catch {
      return defaults();
    }
  },
  save(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* ignore */ }
  },
};
