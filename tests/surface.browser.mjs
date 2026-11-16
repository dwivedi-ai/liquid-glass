/** Active-renderer checks for createSurfaces on an isolated fixture: optical
 * invariants, geometry and parameter contracts, caching, lifecycle, ownership.
 * Run through `node tests/run.mjs surface` (or with SITE_URL/CDP_PORT set). */
import { suite } from './support/harness.mjs';
import { decode, compare } from './support/pixels.mjs';

await suite('surface', async ({ page, origin, check, pass, shot }) => {
  const lab = `${origin}/tests/fixtures/surface-lab.html`;
  await page.viewport(800, 500);

  // --- Optical invariants -------------------------------------------------
  await page.navigate(lab);
  await page.evaluate(`window.lens=lab.add({label:'Sharp foreground'});lab.settle()`);
  await check(`lab.surfaces.renderer==='refractive' && lens.hasAttribute('data-surface-ready')`, 'refractive renderer mounts and becomes ready');
  const warped = decode(await shot('composer-displaced'));
  await page.evaluate(`lens.querySelector('.surface-warp').style.backdropFilter='none';lab.settle(80)`);
  const plain = decode(await shot('composer-undisplaced'));
  await page.evaluate(`lens.querySelector('.surface-warp').style.backdropFilter='';lab.settle(80)`);
  const shoulder = compare(warped, plain, { x: 170, y: 101, width: 380, height: 8 });
  const interior = compare(warped, plain, { x: 180, y: 140, width: 320, height: 20 });
  await check(shoulder.changed > 0.12, `shoulder refracts live DOM (${Math.round(shoulder.changed * 100)}% of sampled pixels change)`);
  await check(interior.mean < 1, `flat interior stays optically neutral (mean channel delta ${interior.mean.toFixed(2)})`);
  await check(`(()=>{const c=lens.querySelector('canvas'),d=c.getContext('2d').getImageData(c.width/2-20,c.height/2-20,40,40).data;return d.every(v=>v===0)})()`, 'reflection leaves the interior transparent');
});
