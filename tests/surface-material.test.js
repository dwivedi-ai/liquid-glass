/** The material recipe contract: merge semantics and validation. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeMaterial, normalizeMaterial } from '../lib/surface-material.js';
import { SURFACE_PRESETS } from '../lib/surface.js';

test('partial lighting updates keep the fields they do not mention', () => {
  const first = mergeMaterial({ tint: 0.2 }, { lighting: { edgeStrength: 0.7, edgeColor: [28, 71, 43] } });
  const second = mergeMaterial(first, { lighting: { highlightStrength: 1.2 } });
  assert.deepEqual(second, { tint: 0.2, lighting: { edgeStrength: 0.7, edgeColor: [28, 71, 43], highlightStrength: 1.2 } });
  assert.deepEqual(first.lighting, { edgeStrength: 0.7, edgeColor: [28, 71, 43] }, 'inputs are not mutated');
});
test('null removes an override; undefined leaves it', () => {
  const merged = mergeMaterial({ tint: 0.2, blur: 4, lighting: { edgeStrength: 0.7, bounceStrength: 1 } },
    { tint: null, blur: undefined, lighting: { edgeStrength: null } });
  assert.deepEqual(merged, { blur: 4, lighting: { bounceStrength: 1 } });
  assert.deepEqual(mergeMaterial({ lighting: { edgeStrength: 1 } }, { lighting: null }), {});
});
test('non-finite and mistyped values fall back to the preset and are reported', () => {
  const reports = [];
  const result = normalizeMaterial(
    { shoulder: NaN, displacement: Infinity, blur: '4', tint: -Infinity, dispersion: NaN,
      lighting: { highlightStrength: NaN, edgeColor: '#fff', bounceColor: [1, NaN, 3] } },
    SURFACE_PRESETS.media, (path) => reports.push(path));
  assert.deepEqual({ ...result, lighting: undefined },
    { shoulder: 28, displacement: 21, blur: 0.7, tint: 0.045, dispersion: 0.6, reflection: 1, lighting: undefined });
  assert.deepEqual(result.lighting, {});
  assert.deepEqual(reports.sort(), ['material.blur', 'material.dispersion', 'material.displacement',
    'material.lighting.bounceColor', 'material.lighting.edgeColor', 'material.lighting.highlightStrength',
    'material.shoulder', 'material.tint']);
});
test('finite values are clamped to their documented range without a report', () => {
  const reports = [];
  const result = normalizeMaterial({ shoulder: 1e9, displacement: -5, blur: 500, tint: 7, dispersion: 9, reflection: -1,
    lighting: { highlightStrength: 9, edgeStrength: 4, bounceStrength: -1, edgeColor: [300, -20, 12.6, 9] } },
    {}, path => reports.push(path));
  assert.deepEqual(result, { shoulder: 200, displacement: 0, blur: 100, tint: 1, dispersion: 2, reflection: 0,
    lighting: { highlightStrength: 2, edgeStrength: 1, bounceStrength: 0, edgeColor: [255, 0, 13] } });
  assert.deepEqual(reports, []);
});
test('every shipped preset already satisfies the contract', () => {
  for (const [kind, preset] of Object.entries(SURFACE_PRESETS)) {
    const reports = [];
    const result = normalizeMaterial(preset, {}, path => reports.push(path));
    assert.deepEqual(reports, [], kind);
    for (const [key, value] of Object.entries(preset)) assert.equal(result[key], value, `${kind}.${key}`);
  }
});
