import assert from 'node:assert';
import { DEFAULT_APPEARANCE, normalizeAppearance } from '../src/player/appearance.js';

assert.deepStrictEqual(normalizeAppearance(), DEFAULT_APPEARANCE);
assert.deepStrictEqual(normalizeAppearance({ shirt: '#cc2233', trousers: '#123456' }), {
  shirt: '#cc2233', trousers: '#123456', skin: DEFAULT_APPEARANCE.skin, hair: DEFAULT_APPEARANCE.hair,
});
assert.strictEqual(normalizeAppearance({ shirt: 'red' }).shirt, DEFAULT_APPEARANCE.shirt);
assert.strictEqual(normalizeAppearance({ trousers: '#12345' }).trousers, DEFAULT_APPEARANCE.trousers);
assert.deepStrictEqual(normalizeAppearance(null), DEFAULT_APPEARANCE);
console.log('Character appearance defaults and validation tests passed');
