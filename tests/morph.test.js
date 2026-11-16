/** The morph's single state model, without a browser. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { stepSpring } from '../lib/morph.js';

const run = (state, target, seconds, options = []) => {
  const trace = [];
  for (let t = 0; t < seconds; t += 1 / 60) { state = stepSpring(state, target, 1 / 60, ...options); trace.push(state); }
  return trace;
};
test('the default spring reaches its target without overshoot', () => {
  const trace = run({ p: 0, v: 0 }, 1, 1, [460]);
  assert.ok(trace.every((s, i) => i === 0 || s.p >= trace[i - 1].p), 'monotonic');
  assert.ok(Math.max(...trace.map(s => s.p)) <= 1, 'never beyond the target');
  assert.ok(trace.findIndex(s => s.p > 0.98) / 60 < 0.32, 'within 2% in under 320 ms');
  assert.ok(Math.abs(trace.at(-1).p - 1) < 1e-4 && Math.abs(trace.at(-1).v) < 1e-3);
});
test('reversing keeps position and velocity continuous', () => {
  const opening = run({ p: 0, v: 0 }, 1, 0.1, [460]);
  const turn = opening.at(-1);
  assert.ok(turn.v > 0 && turn.p > 0.1 && turn.p < 0.9);
  const closing = run(turn, 0, 1, [460]);
  // The first reversed frame continues from the same state: it still moves forward briefly.
  assert.ok(closing[0].p >= turn.p - 0.02, 'no jump at the reversal');
  assert.ok(closing[0].v < turn.v && closing[0].v > -turn.v, 'velocity decelerates from its current value, not from a reset');
  assert.ok(Math.abs(closing.at(-1).p) < 1e-4);
});
test('integration is stable across frame rates and long frames', () => {
  for (const dt of [1 / 240, 1 / 120, 1 / 30, 0.064]) {
    let state = { p: 0, v: 0 };
    for (let t = 0; t < 1.2; t += dt) state = stepSpring(state, 1, dt, 460);
    assert.ok(Number.isFinite(state.p) && Math.abs(state.p - 1) < 2e-3, `dt ${dt}`);
  }
});
test('bounce is opt-in', () => {
  const damped = run({ p: 0, v: 0 }, 1, 1, [460, 2 * Math.sqrt(460) * 0.6]);
  assert.ok(Math.max(...damped.map(s => s.p)) > 1.01);
});
