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

  // Regression: a zero radius was read as "missing" and replaced by 24px, so a
  // square element got a rounded optical field inside its square clip.
  await page.navigate(lab);
  await page.evaluate(`window.square=lab.add({radius:0,width:300,height:160});window.pill=lab.add({y:300,width:260,height:60,radius:'999px'});window.oval=lab.add({x:460,y:300,width:200,height:100,radius:'50%'});window.mixed=lab.add({x:460,y:20,width:200,height:70,radius:'30px 8px'});lab.settle()`);
  await check(`square.handle.geometry.radius===0 && square.handle.geometry.shoulder===1`, 'square corners keep a zero radius and the minimum shoulder');
  await check(`(()=>{const c=square.querySelector('canvas'),s=square.handle.geometry.scale,d=c.getContext('2d').getImageData(0,0,Math.round(12*s),Math.round(3*s)).data;let lit=0;for(let i=3;i<d.length;i+=4)if(d[i]>8)lit++;return lit>12*s})()`, 'square reflection runs along the edge into the corner');
  await check(`pill.handle.geometry.radius===30 && !pill.hasAttribute('data-surface-geometry')`, 'an oversized radius resolves to the half-height capsule');
  await check(`oval.handle.geometry.radius===50 && oval.dataset.surfaceGeometry==='approximate' && mixed.handle.geometry.radius===8 && mixed.dataset.surfaceGeometry==='approximate'`, 'elliptical and unequal corners use the smallest radius and are flagged approximate');
  await shot('geometry-contract');
  await page.evaluate(`square.style.display='none';lab.surfaces.refresh();square.style.display='';square.style.width='0px';lab.surfaces.refresh();square.style.width='300.4px';square.style.height='159.6px';lab.settle()`);
  await check(`Math.abs(square.handle.geometry.width-300.4)<.02 && square.querySelector('canvas').width===Math.ceil(300.4*square.handle.geometry.scale)`, 'hidden, zero-size and fractional layouts rebuild to the final geometry');
  // --- end of checks ---
});
