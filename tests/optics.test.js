import test from 'node:test';
import assert from 'node:assert/strict';
import { surfaceAt, luminance, appearanceFor } from '../lib/optics.js';
import { Glass } from '../lib/material.js';
const geometry = { width: 240, height: 60, radius: 30, bevel: 8 };
test('flat center does not refract or tilt', () => {
  const s = surfaceAt(120, 30, geometry);
  assert.ok(s.dx === 0);
  assert.ok(s.dy === 0);
  assert.equal(s.nz, 1);
});
test('curved rim bends in opposing directions with mirror symmetry', () => {
  const l = surfaceAt(2, 30, geometry),
    r = surfaceAt(238, 30, geometry);
  assert.ok(l.dx > 0 && r.dx < 0);
  assert.ok(Math.abs(l.dx + r.dx) < 1e-9);
  assert.ok(l.dy === 0);
});
test('normal lengths and refracted offsets remain finite at corners and edges', () => {
  for (let y = 0; y <= 60; y += 2)
    for (let x = 0; x <= 240; x += 2) {
      const s = surfaceAt(x, y, geometry);
      for (const v of Object.values(s)) assert.ok(Number.isFinite(v));
      assert.ok(Math.abs(Math.hypot(s.nx, s.ny, s.nz) - 1) < 1e-9);
      assert.ok(Math.abs(s.dx) < geometry.bevel * 2.2);
    }
});
test('standard relative luminance endpoints and red weighting', () => {
  assert.equal(luminance([0, 0, 0]), 0);
  assert.equal(luminance([255, 255, 255]), 1);
  assert.ok(Math.abs(luminance([255, 0, 0]) - 0.2126) < 1e-6);
});
test('appearance has hysteresis, and a large surface remains stable', () => {
  assert.equal(appearanceFor({ luminance: 0.3 }, 'light'), 'light');
  assert.equal(appearanceFor({ luminance: 0.3 }, 'dark'), 'dark');
  assert.equal(appearanceFor({ luminance: 0.1 }, 'light'), 'dark');
  assert.equal(appearanceFor({ luminance: 0.9 }, 'dark'), 'light');
  assert.equal(appearanceFor({ luminance: 0.01 }, 'light', true, 'light'), 'light');
});
test('fluent material descriptors are immutable independent values', () => {
  const custom = Glass.regular
    .interactive(false)
    .tinted('#0353bd')
    .sized('large')
    .appearance('dark');
  assert.deepEqual(custom.options, {
    variant: 'regular',
    interactive: false,
    tint: '#0353bd',
    size: 'large',
    preferredAppearance: 'dark',
  });
  assert.deepEqual(Glass.regular.options, { variant: 'regular' });
  assert.ok(Object.isFrozen(custom.options));
});

test('surface height and normals describe the same continuous geometry', () => {
  const epsilon = 1e-4;
  for (const shoulderExponent of [2, 4]) {
    const shape = { ...geometry, shoulderExponent };
    for (const x of [0.1, 0.4, 1, 2, 4, 7]) {
      const s = surfaceAt(x, 30, shape);
      const derivative =
        (surfaceAt(x + epsilon, 30, shape).height - surfaceAt(x - epsilon, 30, shape).height) /
        (2 * epsilon);
      assert.ok(Math.abs(-s.nx / s.nz - derivative) < Math.abs(derivative) * 1e-4 + 1e-7);
    }
  }
  assert.equal(surfaceAt(0, 30, geometry).height, 0);
  assert.equal(surfaceAt(0, 30, geometry).dx, 0);
  assert.ok(surfaceAt(1e-8, 30, geometry).height < 0.05);
});
test('identity optical medium produces no refraction; Fresnel has dielectric endpoints', async () => {
  const { fresnel, reflectedLight } = await import('../lib/optics.js');
  assert.ok(Math.abs(fresnel(1) - 0.04) < 1e-12);
  assert.equal(fresnel(0), 1);
  for (let x = 0.1; x < 8; x += 0.1) {
    const s = surfaceAt(x, 30, { ...geometry, ior: 1 });
    assert.ok(Math.abs(s.dx) < 1e-10);
    const light = reflectedLight(s);
    for (const v of Object.values(light)) assert.ok(v >= 0 && v <= 1);
  }
});
