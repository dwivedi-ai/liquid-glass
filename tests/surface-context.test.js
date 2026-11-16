/** The backdrop context contract: validation, polarity hysteresis, bounded protection. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeContext, resolveAppearance, protect, PROTECTION_LIMITS } from '../lib/surface-context.js';
import { SURFACE_PRESETS } from '../lib/surface.js';

test('contexts are validated; color can stand in for luminance', () => {
  assert.equal(normalizeContext(null), null);
  assert.equal(normalizeContext({ luminance: NaN }), null);
  assert.equal(normalizeContext({ density: 0.5 }), null);
  assert.deepEqual(normalizeContext({ luminance: 4, density: -2 }), { luminance: 1, density: 0, color: null });
  assert.ok(Math.abs(normalizeContext({ color: [255, 255, 255] }).luminance - 1) < 1e-9);
  assert.equal(normalizeContext({ color: [0, 0, 0], density: Infinity }).density, 0);
});
test('small surfaces switch polarity with hysteresis and never flicker in the band', () => {
  let appearance = 'light', flips = 0;
  // A backdrop that oscillates inside the hysteresis band must never flip.
  for (let i = 0; i < 400; i++) {
    const next = resolveAppearance({ luminance: 0.335 + 0.09 * Math.sin(i / 3) }, appearance);
    if (next !== appearance) flips++;
    appearance = next;
  }
  assert.equal(flips, 0);
  // A full sweep down and up flips exactly once each way, at different levels.
  const events = [];
  for (let l = 1; l >= 0; l -= 0.01) { const next = resolveAppearance({ luminance: l }, appearance); if (next !== appearance) events.push(['dark', +l.toFixed(2)]); appearance = next; }
  for (let l = 0; l <= 1; l += 0.01) { const next = resolveAppearance({ luminance: l }, appearance); if (next !== appearance) events.push(['light', +l.toFixed(2)]); appearance = next; }
  assert.equal(events.length, 2);
  assert.ok(events[0][1] <= 0.24 && events[1][1] >= 0.43, JSON.stringify(events));
});
test('large surfaces keep their authored polarity; no context means no change', () => {
  assert.equal(resolveAppearance({ luminance: 0 }, 'light', { large: true, authored: 'light' }), 'light');
  assert.equal(resolveAppearance({ luminance: 1 }, 'dark', { large: true, authored: 'dark' }), 'dark');
  assert.equal(resolveAppearance(null, undefined, { authored: 'dark' }), 'dark');
  assert.deepEqual(protect(SURFACE_PRESETS.control, null), { tint: 0.18, blur: 1.5, protection: 0 });
});
test('protection is monotonic, bounded and never touches the lens', () => {
  for (const [kind, preset] of Object.entries(SURFACE_PRESETS)) for (const appearance of ['light', 'dark']) {
    let previous = -1;
    for (let density = 0; density <= 1.0001; density += 0.05) {
      const result = protect(preset, { luminance: appearance === 'light' ? 0.9 : 0.05, density }, appearance);
      assert.ok(result.tint >= preset.tint && result.tint <= Math.max(preset.tint, PROTECTION_LIMITS.tintCeiling), kind);
      assert.ok(result.blur >= preset.blur && result.blur <= preset.blur + PROTECTION_LIMITS.blurBoost + 1e-9, kind);
      assert.ok(result.tint >= previous - 1e-12, 'more density never means less protection');
      assert.deepEqual(Object.keys(result).sort(), ['blur', 'protection', 'tint']);
      previous = result.tint;
    }
  }
  const light = protect(SURFACE_PRESETS.control, { luminance: 0.03, density: 0 }, 'light');
  const agree = protect(SURFACE_PRESETS.control, { luminance: 0.95, density: 0 }, 'light');
  assert.ok(light.protection > 0.9 && agree.protection === 0, 'conflicting polarity alone asks for protection');
});
