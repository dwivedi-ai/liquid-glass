/** Observable optical invariants for the adapted, normalized surface profile. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleSurface } from '../lib/surface-optics.js';

const geometry = { width: 340, height: 140, radius: 30, bezel: 19 };
test('flat interior and outer boundary have zero displacement', () => {
  for (const [x,y] of [[170,0],[170,140],[0,70],[340,70],[170,70],[170,19]]) {
    const p = sampleSurface(x,y,geometry);
    assert.equal(Math.hypot(p.dx,p.dy),0);
  }
});
test('both shoulder profiles are bounded, finite, symmetric and point inward', () => {
  for (const profile of ['convex','squircle']) {
    let peak = 0;
    for (let y = .05; y < 19; y += .05) {
      const top = sampleSurface(170,y,{...geometry,profile});
      const bottom = sampleSurface(170,140-y,{...geometry,profile});
      assert.ok(Number.isFinite(top.slope));
      assert.ok(top.dy >= 0 && top.dy <= 1.000001);
      assert.ok(Math.abs(top.dy + bottom.dy) < 1e-10);
      peak = Math.max(peak,top.dy);
    }
    assert.ok(peak > .99, `normalized ${profile} reaches the configured strength`);
  }
});
test('corner offsets preserve unit-normal geometry and symmetry at fractional dimensions', () => {
  const g = {...geometry,width:340.4,height:140.2};
  for (let y=1;y<30;y+=.7) for (let x=1;x<30;x+=.7) {
    const a=sampleSurface(x,y,g), b=sampleSurface(g.width-x,g.height-y,g);
    assert.ok(Math.abs(a.distance-b.distance)<1e-10);
    assert.ok(Math.abs(a.dx+b.dx)<1e-10 && Math.abs(a.dy+b.dy)<1e-10);
    assert.ok(Math.hypot(a.dx,a.dy)<=1.000001);
  }
});
