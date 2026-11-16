/** createMorphMenu: one surface, one {progress, velocity} state. Checks shape/
 * optics coherence per frame, interruption, input methods and reduced motion. */
import { suite } from './support/harness.mjs';

await suite('morph', async ({ page, origin, check, shot }) => {
  const url = `${origin}/examples/morph.html?scene=stripes`;
  const clip = { x: 0, y: 60, width: 760, height: 330 };
  const trigger = '#morph .liquid-morph-trigger';
  await page.viewport(760, 420);
  await page.navigate(url);
  // Records the animation state and what the renderer actually built, every frame.
  const record = `window.rec=[];window.recording=true;(function loop(){if(!recording)return;const s=morph.state,el=document.querySelector('#morph .liquid-morph-shell'),g=surfaces.mount(el).geometry,cs=getComputedStyle(el),f=document.querySelector(cs.getPropertyValue('--surface-filter').slice(5,-2));const tiles=[...f.querySelectorAll('feImage')];rec.push({t:performance.now(),p:s.progress,v:s.velocity,w:parseFloat(cs.width),h:parseFloat(cs.height),r:parseFloat(cs.borderTopLeftRadius),gw:g.width,gh:g.height,gr:g.radius,right:+tiles[5].getAttribute('x')+ +tiles[5].getAttribute('width'),bottom:+tiles[6].getAttribute('y')+ +tiles[6].getAttribute('height'),optics:document.querySelectorAll('#morph .surface-optics').length,filters:document.querySelectorAll('.surface-definitions filter').length});requestAnimationFrame(loop)})()`;

  await check(`document.querySelector('${trigger}').getAttribute('aria-expanded')==='false' && document.querySelector('${trigger}').getAttribute('aria-haspopup')==='menu' && document.querySelector('#morph .liquid-morph-menu').hidden && document.querySelector('#morph .liquid-morph-menu').getAttribute('role')==='menu'`, 'rest: native button trigger with menu semantics; menu hidden');
  await shot('1-rest', clip);
  const box = await page.rect(trigger);
  const at = { x: box.x + box.width * 0.3, y: box.y + box.height / 2 };

  // Contact and hold: light at the contact point, nothing opens until release.
  await page.mouse('mouseMoved', at.x, at.y);
  await page.mouse('mousePressed', at.x, at.y); await page.pause(140);
  await check(`document.querySelector('#morph .liquid-morph-shell').hasAttribute('data-surface-pressed') && !morph.state.open && Math.abs(parseFloat(document.querySelector('#morph .liquid-morph-shell').style.getPropertyValue('--surface-x'))-30)<2`, 'contact and hold light the shell at the pointer without opening');
  await shot('2-hold', clip);
  // Cancellation: dragging out before release must not open.
  await page.mouse('mouseMoved', at.x + 300, at.y + 120); await page.mouse('mouseReleased', at.x + 300, at.y + 120); await page.pause(80);
  await check(`!morph.state.open && morph.state.progress===0 && !document.querySelector('#morph .liquid-morph-shell').hasAttribute('data-surface-pressed')`, 'drag-out cancels: no press state, menu stays closed');

  // Open by pointer, recording every frame.
  await page.evaluate(record);
  await page.mouse('mouseMoved', at.x, at.y); await page.mouse('mousePressed', at.x, at.y); await page.mouse('mouseReleased', at.x, at.y);
  await page.pause(110); await shot('3-opening', clip);
  await page.pause(700);
  await check(`morph.state.open && morph.state.settled && morph.state.progress===1 && document.querySelector('${trigger}').getAttribute('aria-expanded')==='true' && document.activeElement.getAttribute('role')==='menuitem'`, 'release opens: settled at progress 1, expanded, focus on the first item');
  await shot('4-open', clip);
  const opening = await page.evaluate(`(()=>{const moving=rec.filter(f=>f.p>0&&f.p<1);return {frames:moving.length,geometry:rec.filter(f=>Math.abs(f.w-f.gw)>.6||Math.abs(f.h-f.gh)>.6||Math.abs(f.r-f.gr)>.6).length,tiles:moving.filter(f=>Math.abs(f.right-f.gw)>.6||Math.abs(f.bottom-f.gh)>.6).length,layers:rec.every(f=>f.optics===1),filters:new Set(rec.map(f=>f.filters)).size,monotonic:moving.every((f,i)=>i===0||f.p>=moving[i-1].p-1e-6),peak:Math.max(...rec.map(f=>f.p)),ms:moving.length?moving.at(-1).t-moving[0].t:0}})()`);
  await check(opening.frames >= 8 && opening.geometry <= 1 && opening.tiles === 0, `shape and optics agree in every animated frame (${opening.frames} frames; built geometry and filter tiles match the CSS box)`);
  await check(opening.layers && opening.filters === 1, 'one optical layer and a constant filter count throughout: no duplicated glass');
  await check(opening.monotonic && opening.peak <= 1.0001, `default spring is critically damped: monotonic, peak ${opening.peak.toFixed(4)}, ${Math.round(opening.ms)} ms in motion`);

  // Reversal mid-flight keeps position and velocity.
  await page.evaluate(`rec.length=0`);
  await page.press('Escape'); await page.pause(75);
  await shot('5-closing', clip);
  await page.evaluate(`window.before=morph.state;morph.open();window.after=morph.state`);
  await check(`before.progress>0.05 && before.progress<0.95 && before.velocity<0 && after.progress===before.progress && after.velocity===before.velocity && after.open`, 'reversal changes only the target: progress and velocity carry over');
  await page.pause(700);
  // Continuity is judged as a rate, not a per-frame step: a slow runner has long frames, and the
  // default spring (stiffness 460, critically damped) legitimately peaks near 7.9 progress/s.
  // A restart or teleport shows up as a far higher rate within one frame.
  const reversal = await page.evaluate(`(()=>{let rate=0,slowest=0;for(let i=1;i<rec.length;i++){const dt=(rec[i].t-rec[i-1].t)/1000;if(dt<=0)continue;slowest=Math.max(slowest,dt);rate=Math.max(rate,Math.abs(rec[i].p-rec[i-1].p)/dt);}return {rate,slowest,low:Math.min(...rec.map(f=>f.p)),end:morph.state.progress}})()`);
  await check(reversal.rate < 12 && reversal.low > 0.02 && reversal.end === 1, `reversed motion is continuous (peak rate ${reversal.rate.toFixed(1)} progress/s, longest frame ${Math.round(reversal.slowest * 1000)} ms, turned around at ${reversal.low.toFixed(2)}, never restarted from 0)`);
  // Rapid reactivation.
  await page.evaluate(`(async()=>{for(let i=0;i<7;i++){morph.toggle();await new Promise(r=>setTimeout(r,35));}})()`); await page.pause(800);
  await check(`!morph.state.open && morph.state.settled && morph.state.progress===0 && document.querySelector('#morph .liquid-morph-menu').hidden && !document.querySelector('#morph .liquid-morph-shell').style.width && document.querySelectorAll('#morph .surface-optics').length===1`, 'seven toggles in 250 ms settle closed with inline geometry removed');
  await page.evaluate(`recording=false`);

  // Keyboard.
  await page.evaluate(`document.querySelector('${trigger}').focus()`);
  await page.press('Enter'); await page.pause(500);
  await check(`morph.state.open && document.activeElement.dataset.action==='duplicate'`, 'Enter opens and focuses the first item');
  await page.press('ArrowDown'); await page.press('End');
  await check(`document.activeElement.dataset.action==='archive'`, 'ArrowDown and End move focus between items');
  await page.press('ArrowDown'); await page.press('Home'); await page.press('ArrowUp');
  await check(`document.activeElement.dataset.action==='archive'`, 'focus wraps; Home and ArrowUp work');
  await page.press('r');
  await check(`document.activeElement.dataset.action==='rename'`, 'typing a letter moves to the matching item');
  await shot('6-keyboard-focus', clip);
  await page.press('Escape'); await page.pause(60);
  await check(`!morph.state.open && document.activeElement===document.querySelector('${trigger}')`, 'Escape closes and returns focus to the trigger immediately');
  await page.pause(600);
  await page.press('ArrowUp'); await page.pause(400);
  await check(`morph.state.open && document.activeElement.dataset.action==='archive'`, 'ArrowUp on the trigger opens on the last item');
  await page.press('Enter'); await page.pause(600);
  await check(`!morph.state.open && document.querySelector('#status').textContent.includes('Move to archive') && document.activeElement===document.querySelector('${trigger}')`, 'activating an item reports it, closes and restores focus');
  await page.press(' '); await page.pause(400); await page.press('Tab'); await page.pause(600);
  await check(`!morph.state.open && morph.state.progress===0 && !document.querySelector('#morph').contains(document.activeElement)`, 'Space opens; Tab closes and lets focus leave');
  await page.click(trigger); await page.pause(400);
  await page.mouse('mousePressed', 400, 300); await page.mouse('mouseReleased', 400, 300); await page.pause(600);
  await check(`!morph.state.open && morph.state.progress===0`, 'a press outside dismisses the menu');

  // Reduced motion: the end state is applied in the same task.
  await page.media({ 'prefers-reduced-motion': 'reduce' });
  await check(`(()=>{morph.open();const s=morph.state;const el=document.querySelector('#morph .liquid-morph-shell');return s.progress===1&&s.settled&&parseFloat(el.style.width)>150&&getComputedStyle(el).scale==='none'})()`, 'reduced motion opens without any animated frame');
  await shot('7-reduced-motion-open', clip);
  await check(`(()=>{morph.close();return morph.state.progress===0&&morph.state.settled&&document.querySelector('#morph .liquid-morph-menu').hidden})()`, 'reduced motion closes at once');
  await page.media();

  // Narrow layout and the CSS renderer.
  await page.viewport(320, 520);
  await page.navigate(`${origin}/examples/morph.html?scene=photo`);
  await page.click('#morph-end .liquid-morph-trigger'); await page.pause(600);
  await check(`(()=>{const r=document.querySelector('#morph-end .liquid-morph-shell').getBoundingClientRect();return r.left>=0&&r.right<=document.documentElement.clientWidth&&document.documentElement.scrollWidth<=innerWidth})()`, 'at 320 px the menu grows toward the side with room and stays inside the viewport');
  await shot('8-narrow-photo');
  await check(`[...document.querySelectorAll('#morph-end [role=menuitem]')].every(i=>i.getBoundingClientRect().height>=44)`, 'menu items keep 44 px touch targets');
  await page.navigate(`${origin}/examples/morph.html?scene=text&renderer=css`);
  await page.click(trigger); await page.pause(600);
  await check(`surfaces.renderer==='css' && morph.state.progress===1 && document.querySelectorAll('.surface-definitions filter').length===0`, 'the CSS renderer morphs the same shape without SVG filters');
  await shot('9-css-renderer-open');
  await check(`(()=>{morph.destroy();morphEnd.destroy();const t=document.querySelector('${trigger}');return !t.hasAttribute('aria-expanded')&&!document.querySelector('.surface-optics')&&!document.querySelector('#morph .liquid-morph-shell').style.width&&!document.querySelector('#morph').hasAttribute('data-morph-active')})()`, 'destroy while open restores attributes, styles and the unmounted shell');
});
