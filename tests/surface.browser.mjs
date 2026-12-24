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

  // --- Parameter contract -------------------------------------------------
  // Regression: NaN reached CSS as "NaNpx", which invalidated backdrop-filter and
  // removed the material; the SVG filter region became NaN as well.
  await page.navigate(lab);
  await page.evaluate(`window.lens=lab.add();window.warnings=[];console.warn=(...a)=>warnings.push(a.join(' '));lens.handle.configure({material:{shoulder:NaN,displacement:Infinity,blur:NaN,tint:NaN,dispersion:'x',lighting:{edgeColor:'#fff',highlightStrength:NaN}}});lab.settle()`);
  await check(`lens.style.getPropertyValue('--surface-blur')==='2px' && lens.style.getPropertyValue('--surface-tint')==='0.2' && getComputedStyle(lens.querySelector('.surface-base')).backdropFilter.includes('blur(2px)')`, 'non-finite material values fall back to the preset; diffusion and tint survive');
  await check(`[...document.querySelectorAll('.surface-definitions filter')].every(f=>[...f.attributes].every(a=>!/NaN|Infinity/.test(a.value)) && [...f.querySelectorAll('*')].every(n=>[...n.attributes].every(a=>!/NaN|Infinity/.test(a.value))))`, 'no non-finite number reaches the SVG filter');
  await check(`warnings.length===7 && warnings.every(w=>w.includes('[liquid-glass]'))`, 'each rejected field is reported once');
  await page.evaluate(`lens.handle.configure({material:{shoulder:NaN}});lens.handle.configure({material:{shoulder:null,displacement:null,blur:null,tint:null,dispersion:null,lighting:null}})`);
  await check(`warnings.length===7 && lens.handle.geometry.shoulder===19`, 'repeated invalid input does not spam; null restores the preset');
  // Regression: a partial lighting update replaced the whole lighting object.
  await page.evaluate(`window.alpha=()=>{const c=lens.querySelector('canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let dark=0;for(let i=0;i<d.length;i+=4)if(d[i+3]>0&&d[i]<100)dark++;return dark};lens.handle.configure({material:{lighting:{edgeStrength:.7,edgeColor:[28,71,43]}}});window.edgeBefore=alpha();lens.handle.configure({material:{lighting:{highlightStrength:1.2}}});window.edgeAfter=alpha()`);
  await check(`edgeBefore>1000 && edgeAfter>edgeBefore*.8`, 'a partial lighting update keeps the configured edge absorption');
  await check(`(()=>{const before=lens.style.getPropertyValue('--surface-filter');lens.handle.configure({material:{lighting:{bounceStrength:1}},appearance:'dark'});const dark=lens.dataset.surfaceAppearance==='dark';lens.handle.configure({appearance:null});return dark&&!lens.hasAttribute('data-surface-appearance')&&before===lens.style.getPropertyValue('--surface-filter')})()`, 'lighting and appearance changes reuse the displacement filter; appearance:null restores the authored state');

  // --- Ownership and lifecycle -------------------------------------------
  // Regression: a second manager stacked a second set of optical layers on an
  // element another manager already rendered.
  await check(`(()=>{const other=lab.createSurfaces();const handle=other.mount(lens);const single=lens.querySelectorAll(':scope > .surface-optics').length===1&&handle===lens.handle;other.unmount(lens);const kept=lens.classList.contains('surface')&&lens.querySelectorAll(':scope > .surface-optics').length===1;other.destroy();return single&&kept&&lens.hasAttribute('data-surface-ready')})()`, 'a second manager neither double-mounts nor tears down a surface it does not own');
  await check(`(()=>{lens.dataset.surface='composer';const scoped=lab.createSurfaces({root:document.querySelector('#scene')});const ok=lens.querySelectorAll(':scope > .surface-optics').length===1;scoped.destroy();return ok&&lens.querySelectorAll(':scope > .surface-optics').length===1})()`, 'overlapping scan roots leave the first owner in place');
  await check(`(async()=>{const filters=()=>document.querySelectorAll('.surface-definitions filter').length;const base=filters();for(let round=0;round<30;round++){const el=lab.add({x:10,y:10,width:90+round,height:60});await lab.settle(20);el.handle.destroy();el.remove();}await lab.settle(80);return filters()===base})()`, 'thirty mount/unmount rounds leave no filters behind');
  await check(`(async()=>{const filters=()=>document.querySelectorAll('.surface-definitions filter').length;const base=filters();const el=lab.add({x:10,y:10,width:120,height:60});await lab.settle(120);const mounted=filters()===base+1;el.remove();await lab.settle(120);const released=filters()===base&&!el.hasAttribute('data-surface-ready');document.querySelector('#scene').append(el);await lab.settle(160);const rebuilt=filters()===base+1&&el.hasAttribute('data-surface-ready');el.handle.destroy();el.remove();return mounted&&released&&rebuilt})()`, 'removing an element without unmounting releases its filter; re-attaching rebuilds it');
  await check(`(()=>{const m=lab.createSurfaces({root:document.createElement('div')});m.destroy();m.destroy();m.refresh();let threw=false;try{m.mount(document.createElement('div'))}catch{threw=true}return threw})()`, 'a destroyed manager is inert: repeated destroy is safe and mount throws');

  // --- Nested interaction ownership ---------------------------------------
  await page.navigate(lab);
  await page.evaluate(`window.outer=lab.add({x:100,y:100,width:500,height:200,radius:40});window.inner=document.createElement('button');inner.style.cssText='position:absolute;right:20px;bottom:20px;width:60px;height:60px;border-radius:50%;border:0';outer.append(inner);inner.handle=lab.surfaces.mount(inner,{kind:'lens'});lab.settle()`);
  await page.mouse('mouseMoved', 450, 130); await page.pause(60);
  await check(`Math.abs(parseFloat(outer.style.getPropertyValue('--surface-x'))-70)<1`, 'hover lights the outer surface at the pointer');
  await page.mouse('mouseMoved', 550, 250); await page.pause(60);
  await check(`outer.style.getPropertyValue('--surface-x')==='50%' && parseFloat(inner.style.getPropertyValue('--surface-x'))===50 && inner.style.getPropertyValue('--surface-y')==='50%'`, 'entering a nested lens returns the outer surface to ambient light');
  await page.mouse('mousePressed', 550, 250); await page.pause(60);
  await check(`inner.hasAttribute('data-surface-pressed') && !outer.hasAttribute('data-surface-pressed')`, 'a press belongs to the nearest surface only');
  await page.mouse('mouseMoved', 300, 150); await page.pause(60);
  await check(`!inner.hasAttribute('data-surface-pressed') && !outer.hasAttribute('data-surface-pressed')`, 'dragging out cancels the press without pressing the parent');
  await page.mouse('mouseReleased', 300, 150);
  await page.mouse('mousePressed', 300, 150); await page.evaluate(`inner.handle.destroy();outer.handle.destroy();`); await page.mouse('mouseReleased', 300, 150);
  await check(`!outer.hasAttribute('data-surface-pressed') && !outer.classList.contains('surface') && !outer.querySelector('.surface-optics')`, 'unmounting during a press leaves no pressed state or layers');
  // The rim highlight is painted from a perimeter band. It must follow the outline
  // through rounded corners, where the band is far from both straight edges.
  await page.navigate(`${origin}/tests/fixtures/surface-lab.html?scene=black`, 500);
  await page.evaluate(`window.rims=[lab.add({x:40,y:40,width:500,height:78,radius:'999px'}),lab.add({x:40,y:160,width:64,height:64,radius:'50%',kind:'control'}),lab.add({x:40,y:260,width:480,height:180,radius:35})];lab.settle(300)`);
  const rims = await page.evaluate(`rims.map(el=>{const canvas=el.querySelector('.surface-optics canvas'),g=el.handle.geometry,k=canvas.width/g.width,data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;let weakest=255,at=0;for(let deg=185;deg<=265;deg+=5){const a=deg*Math.PI/180,px=Math.round((g.radius+(g.radius-0.9)*Math.cos(a))*k),py=Math.round((g.radius+(g.radius-0.9)*Math.sin(a))*k);let best=0;for(let y=py-1;y<=py+1;y++)for(let x=px-1;x<=px+1;x++)if(x>=0&&y>=0&&x<canvas.width&&y<canvas.height)best=Math.max(best,data[(y*canvas.width+x)*4+3]);if(best<weakest){weakest=best;at=deg;}}return {weakest,at,radius:g.radius}})`);
  await check(rims.every(rim => rim.weakest >= 8), `rim highlight is unbroken around the lit corner of a capsule, a circle and a panel (weakest alpha ${rims.map(rim => `${rim.weakest}/255 at ${rim.at}°, r${rim.radius}`).join('; ')})`);
  // Mirror renderer (automatic in Gecko), forced here so Chromium exercises its layout and cleanup.
  await page.navigate(`${origin}/tests/fixtures/surface-lab.html?scene=stripes&renderer=mirror`, 500);
  await page.evaluate(`window.plain=lab.add({x:40,y:40,width:200,height:90});window.lens=lab.add({x:300,y:120,width:360,height:150,options:{backdrop:'#scene'}});lab.settle(400)`);
  const mirror = await page.evaluate(`(()=>{const layer=lens.querySelector('.surface-mirror-layer'),scene=document.querySelector('#scene'),a=layer.getBoundingClientRect(),b=scene.getBoundingClientRect();return {manager:lab.surfaces.mirror,renderer:lens.dataset.surfaceRenderer,plain:plain.dataset.surfaceRenderer||'css',plainLayers:!!plain.querySelector('.surface-mirror'),filter:getComputedStyle(lens.querySelector('.surface-mirror')).filter,image:getComputedStyle(layer).backgroundImage===getComputedStyle(scene).backgroundImage,offset:Math.max(Math.abs(a.left-b.left-scene.clientLeft),Math.abs(a.top-b.top-scene.clientTop),Math.abs(a.width-scene.clientWidth),Math.abs(a.height-scene.clientHeight))}})()`);
  await check(mirror.manager && mirror.renderer === 'mirror' && /url/.test(mirror.filter) && mirror.image && mirror.offset <= 0.5 && mirror.plain !== 'mirror' && !mirror.plainLayers, `mirror renderer: a declared backdrop is copied in register (offset ${mirror.offset}px) and displaced; an undeclared surface keeps its own path (${mirror.plain})`);
  await page.evaluate(`lens.style.left='420px';lens.style.width='300px';lab.settle(300)`);
  await check(`(()=>{const a=lens.querySelector('.surface-mirror-layer').getBoundingClientRect(),b=document.querySelector('#scene').getBoundingClientRect();return Math.abs(a.left-b.left)<=0.5&&Math.abs(a.top-b.top)<=0.5})()`, 'mirror renderer: the copy stays registered after the surface moves and resizes');
  await check(`(()=>{lens.handle.destroy?.();lab.surfaces.unmount(lens);return !lens.querySelector('.surface-mirror')&&!lens.classList.contains('surface')})()`, 'mirror renderer: unmount removes the mirrored layers');
  await page.navigate(`${origin}/tests/fixtures/surface-lab.html?renderer=svg`, 500);
  await page.evaluate(`window.lens=lab.add({options:{backdrop:'#scene'}});lab.settle(400)`);
  await check(`lens.dataset.surfaceRenderer==='svg' && lens.hasAttribute('data-surface-ready')
    && !!lens.querySelector('.surface-local foreignObject') && !!lens.querySelector('.surface-local feDisplacementMap')
    && getComputedStyle(lens.querySelector('.surface-warp')).backdropFilter==='none'`, 'local SVG owns the source and filter without double displacement');
  await page.evaluate(`lens.handle.setContext({luminance:0.9,density:1});lens.style.left='160px';lens.handle.refresh()`);
  await check(`+lens.querySelector('feGaussianBlur').getAttribute('stdDeviation')===lens.handle.context.blur
    && +lens.querySelector('foreignObject').getAttribute('x')===-160`, 'local SVG tracks context and surface position');
  // Contact light: it starts at the point of contact, spreads while held, and fades on release.
  await page.navigate(`${origin}/tests/fixtures/surface-lab.html?scene=stripes`, 500);
  await page.evaluate(`window.lens=lab.add({x:100,y:100,width:400,height:160});lab.settle(300)`);
  await page.evaluate(`window.reach=()=>parseFloat(getComputedStyle(lens.querySelector('.surface-touch')).getPropertyValue('--surface-touch-reach'));window.samples=[];window.sampling=true;(function tick(){if(!sampling)return;samples.push(reach());requestAnimationFrame(tick)})()`);
  await page.mouse('mouseMoved', 180, 140); await page.mouse('mousePressed', 180, 140); await page.pause(900);
  await check(`getComputedStyle(lens.querySelector('.surface-tint')).clipPath.startsWith('polygon')
    && !!document.querySelector('feMergeNode[in="pressure"]')`, 'a press flexes the optical planes and attenuates local displacement');
  const held = await page.evaluate(`(()=>{sampling=false;const moving=samples.filter(v=>v>16.5&&v<189.5);return {start:samples[0],end:reach(),moving:moving.length,rising:samples.every((v,i)=>i===0||v>=samples[i-1]-0.01),x:lens.style.getPropertyValue('--surface-x'),y:lens.style.getPropertyValue('--surface-y'),opacity:getComputedStyle(lens.querySelector('.surface-touch')).opacity}})()`);
  await check(held.start < 60 && held.end === 190 && held.moving >= 6 && held.rising && held.x === '20%' && held.y === '25%' && held.opacity === '1', `contact light spreads from the contact point (${held.x}, ${held.y}): reach ${held.start.toFixed(0)}% to ${held.end}% over ${held.moving} animated frames`);
  await page.mouse('mouseReleased', 180, 140); await page.pause(120);
  await check(`getComputedStyle(lens.querySelector('.surface-tint')).clipPath==='none'
    && !document.querySelector('feImage[result="pressure"]')`, 'release restores geometry and the original map');
  const fading = await page.evaluate(`({opacity:+getComputedStyle(lens.querySelector('.surface-touch')).opacity,reach:reach()})`);
  await page.pause(600);
  await check(fading.opacity > 0.05 && fading.opacity < 1 && fading.reach === 190 && await page.evaluate(`getComputedStyle(lens.querySelector('.surface-touch')).opacity==='0' && reach()===16`), `release fades the light in place (opacity ${fading.opacity.toFixed(2)} at full reach after 120 ms), then resets it`);
  for (const [feature, value] of [['prefers-reduced-transparency', 'reduce'], ['prefers-contrast', 'more']]) {
    await page.media({ [feature]: value });
    await page.mouse('mousePressed', 300, 104);
    await page.pause(120);
    await check(`(() => {
      const tint = getComputedStyle(lens.querySelector('.surface-tint'));
      return lens.hasAttribute('data-surface-pressed') && tint.clipPath === 'none'
        && tint.backgroundImage === 'none' && tint.backgroundColor.startsWith('rgb(');
    })()`, `${feature} keeps the entire rim opaque during a press`);
    await page.mouse('mouseReleased', 300, 104);
  }
  // The preference change itself clears any interaction; let that land before pressing.
  await page.media({ 'prefers-reduced-motion': 'reduce' }); await page.pause(200);
  await page.mouse('mousePressed', 180, 140); await page.pause(60);
  await check(`getComputedStyle(lens.querySelector('.surface-tint')).clipPath==='none'
    && !document.querySelector('feImage[result="pressure"]')`, 'reduced motion skips deformation');
  await check(`reach()===190 && getComputedStyle(lens.querySelector('.surface-touch')).transitionDuration==='0s'`, 'reduced motion: the contact light appears without animation');
  await page.mouse('mouseReleased', 180, 140); await page.media();
  // --- end of checks ---
});
