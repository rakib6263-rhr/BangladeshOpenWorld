export const DEFAULT_APPEARANCE = Object.freeze({
  shirt: '#0b7d5c',
  trousers: '#2f4a8a',
  skin: '#b97a50',
  hair: '#171210',
});

export function normalizeAppearance(value = {}) {
  if (!value || typeof value !== 'object') value = {};
  const result = {};
  for (const [part, fallback] of Object.entries(DEFAULT_APPEARANCE)) {
    const color = value[part];
    result[part] = typeof color === 'string' && /^#[\da-f]{6}$/i.test(color) ? color : fallback;
  }
  return result;
}
