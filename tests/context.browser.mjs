/** Backdrop-context contract, measured from rendered pixels: foreground contrast
 * with and without host context over split, moving-text and bright backdrops.
 * Numbers are written to QA_DIR/context-report.json. They describe this fixture
 * in Chrome; they are not a contrast certification for arbitrary content. */
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { suite } from './support/harness.mjs';
import { decode, compare, contrast, luminance } from './support/pixels.mjs';

await suite('context', async ({ page, origin, check, shot, dir }) => {
  const lab = `${origin}/tests/fixtures/surface-lab.html`;
  const report = {};
  await page.viewport(800, 500);
  /** Foreground color vs. the pixels actually behind the label (label hidden for the capture). */
  const measure = async (name, selector) => {
    const info = await page.evaluate(`(()=>{const el=document.querySelector('${selector}'),label=el.querySelector(':scope > span:not(.surface-optics)'),r=label.getBoundingClientRect();label.style.visibility='hidden';return{color:getComputedStyle(el).color.match(/[\\d.]+/g).slice(0,3).map(Number),x:Math.round(r.x)-4,y:Math.round(r.y)-2,width:Math.round(r.width)+8,height:Math.round(r.height)+4}})()`);
    await page.pause(60);
    const image = decode(await shot(name));
    await page.evaluate(`document.querySelector('${selector} > span:not(.surface-optics)').style.visibility=''`);
    let worst = Infinity, sum = 0, count = 0, low = 1, high = 0;
    for (let y = info.y; y < info.y + info.height; y++) for (let x = info.x; x < info.x + info.width; x++) {
      const i = (y * image.width + x) * 4, pixel = [image.data[i], image.data[i + 1], image.data[i + 2]];
      const ratio = contrast(info.color, pixel), l = luminance(pixel);
      worst = Math.min(worst, ratio); sum += ratio; count++; low = Math.min(low, l); high = Math.max(high, l);
    }
    return { foreground: info.color, worstContrast: +worst.toFixed(2), meanContrast: +(sum / count).toFixed(2), backdropLuminanceRange: +(high - low).toFixed(3) };
  };

  // --- Small control crossing a light/dark boundary -------------------------
  await page.navigate(`${lab}?scene=split`);
  await page.evaluate(`window.sampler=rect=>({luminance:rect.left+rect.width/2<400?0.92:0.006});window.host=lab.createSurfaces({root:document.createElement('div'),sampleBackdrop:(rect,el)=>sampler(rect,el)});window.mk=(id,options)=>{const el=document.createElement('div');el.id=id;el.className='lab-lens';el.style.cssText='left:90px;top:'+(id==='fixed'?120:260)+'px;width:160px;height:48px;border-radius:24px;font:600 17px Arial';el.innerHTML='<span>Label</span>';document.querySelector('#scene').append(el);el.handle=(id==='fixed'?lab.surfaces:host).mount(el,options);return el};mk('fixed',{kind:'control',appearance:'light'});mk('auto',{kind:'control',appearance:'auto'});lab.settle()`);
  report.lightSide = { fixed: await measure('split-light-fixed', '#fixed'), auto: await measure('split-light-auto', '#auto') };
  await check(`auto.dataset.surfaceAppearance==='light' && auto.handle.context.protection===0 && auto.handle.context.tint===0.18`, 'agreeing backdrop: authored recipe is untouched');
  const flips = await page.evaluate(`(async()=>{let flips=0,last=auto.dataset.surfaceAppearance;const seen=[];for(let x=90;x<=560;x+=10){for(const el of [fixed,auto])el.style.left=x+'px';host.refresh();lab.surfaces.refresh();if(auto.dataset.surfaceAppearance!==last){flips++;last=auto.dataset.surfaceAppearance;seen.push(x);}await new Promise(r=>requestAnimationFrame(r));}return {flips,seen}})()`);
  await check(flips.flips === 1, `moving across the boundary flips polarity exactly once (at x=${flips.seen})`);
  await page.pause(150);
  report.darkSide = { fixed: await measure('split-dark-fixed', '#fixed'), auto: await measure('split-dark-auto', '#auto') };
  await shot('split-dark-side');
  await check(report.darkSide.auto.worstContrast >= 4.5 && report.darkSide.fixed.worstContrast < 3, `dark side: light control without context ${report.darkSide.fixed.worstContrast}:1 → context-aware ${report.darkSide.auto.worstContrast}:1`);
  await check(report.lightSide.auto.worstContrast >= 4.5, `light side stays readable (${report.lightSide.auto.worstContrast}:1)`);
  const jitter = await page.evaluate(`(()=>{let changes=0;const observer=new MutationObserver(list=>changes+=list.length);observer.observe(auto,{attributes:true,attributeFilter:['data-surface-appearance']});for(let i=0;i<200;i++)auto.handle.setContext({luminance:0.335+0.09*Math.sin(i/3)});const pending=observer.takeRecords().length;observer.disconnect();return changes+pending})()`);
  await check(jitter === 0, 'a backdrop oscillating inside the hysteresis band causes no polarity change');
  await check(`(()=>{auto.handle.setContext({luminance:'x'});const kept=auto.handle.context.luminance===null||typeof auto.handle.context.luminance==='number';auto.handle.setContext(null);host.refresh();return kept&&auto.handle.context.luminance===0.006})()`, 'an invalid context is ignored; null returns to the manager sampler');

  // --- Large surface over moving text --------------------------------------
  await page.navigate(`${lab}?scene=text`);
  await page.evaluate(`window.panel=lab.add({x:150,y:120,width:460,height:200,radius:36,kind:'composer',label:'Readable label',options:{appearance:'light',size:'large'}});panel.id='panel';panel.style.font='600 20px Arial';window.scroll=y=>{document.querySelector('#scene').style.backgroundPositionY=y+'px';const t=document.querySelector('#scene');t.style.textIndent=(y%40)+'px';t.style.lineHeight=(21+(y%3))+'px'};lab.settle()`);
  const sweep = async label => {
    let worst = Infinity, range = 0;
    for (const y of [0, 7, 13, 22]) {
      await page.evaluate(`scroll(${y})`);
      const m = await measure(`text-${label}-${y}`, '#panel');
      worst = Math.min(worst, m.worstContrast); range = Math.max(range, m.backdropLuminanceRange);
    }
    return { worstContrast: worst, backdropLuminanceRange: range };
  };
  report.movingText = { withoutContext: await sweep('plain') };
  await page.evaluate(`panel.handle.setContext({luminance:0.9,density:0.9});lab.settle(80)`);
  report.movingText.withContext = await sweep('context');
  report.movingText.material = await page.evaluate(`({tint:panel.handle.context.tint,blur:panel.handle.context.blur,protection:panel.handle.context.protection,shoulder:panel.handle.geometry.shoulder,displacement:panel.handle.geometry.displacement})`);
  await check(report.movingText.withContext.worstContrast >= 4.5 && report.movingText.withContext.worstContrast > report.movingText.withoutContext.worstContrast,
    `dense text behind a large surface: worst-case contrast ${report.movingText.withoutContext.worstContrast}:1 → ${report.movingText.withContext.worstContrast}:1 while scrolling`);
  await check(report.movingText.withContext.backdropLuminanceRange < report.movingText.withoutContext.backdropLuminanceRange,
    `text bleed-through shrinks (backdrop luminance range ${report.movingText.withoutContext.backdropLuminanceRange} → ${report.movingText.withContext.backdropLuminanceRange})`);
  const displaced = decode(await shot('text-context-displaced'));
  await page.evaluate(`panel.querySelector('.surface-warp').style.backdropFilter='none';lab.settle(80)`);
  const flat = decode(await shot('text-context-undisplaced'));
  await page.evaluate(`panel.querySelector('.surface-warp').style.backdropFilter=''`);
  const rim = compare(displaced, flat, { x: 200, y: 121, width: 360, height: 10 }, 9);
  report.movingText.shoulderChanged = +rim.changed.toFixed(3);
  await check(rim.changed > 0.1 && report.movingText.material.tint <= 0.72 && report.movingText.material.displacement === 12,
    `protection does not flatten the lens: shoulder still refracts ${Math.round(rim.changed * 100)}% of sampled pixels, tint ${report.movingText.material.tint.toFixed(2)}, displacement unchanged`);
  await check(`(()=>{panel.handle.configure({appearance:'auto'});panel.handle.setContext({luminance:0.02,density:0.9});const kept=panel.dataset.surfaceAppearance==='light';panel.handle.configure({appearance:'light'});return kept})()`, 'a large surface keeps its polarity even when the context turns dark');
  const steps = await page.evaluate(`(()=>{let writes=0;const observer=new MutationObserver(list=>writes+=list.length);observer.observe(panel,{attributes:true,attributeFilter:['style']});for(let i=0;i<120;i++)panel.handle.setContext({luminance:0.9,density:0.6+0.004*Math.sin(i)});writes+=observer.takeRecords().length;observer.disconnect();return writes})()`);
  await check(steps <= 4, `sub-threshold context noise does not restyle the surface (${steps} style writes for 120 updates)`);

  // --- Dark-authored surface over bright media: bounded, and reported as such -
  await page.navigate(`${lab}?scene=paper`);
  await page.evaluate(`window.lens=lab.add({x:200,y:150,width:360,height:120,radius:40,kind:'lens',label:'White label',options:{appearance:'dark',size:'large'}});lens.id='lens';lens.style.font='600 20px Arial';lab.settle()`);
  report.brightMedia = { withoutContext: await measure('bright-plain', '#lens') };
  await page.evaluate(`lens.handle.setContext({luminance:0.9,density:0.1});lab.settle(80)`);
  report.brightMedia.withContext = await measure('bright-context', '#lens');
  report.brightMedia.note = 'A large dark-authored surface keeps white foreground; bounded tint improves contrast but does not reach 4.5:1 here. Use appearance:"auto" on small controls or author a light surface for bright media.';
  await check(report.brightMedia.withContext.worstContrast > report.brightMedia.withoutContext.worstContrast * 1.5,
    `bright backdrop under a dark-authored surface: ${report.brightMedia.withoutContext.worstContrast}:1 → ${report.brightMedia.withContext.worstContrast}:1 (bounded; see report)`);
  await page.evaluate(`lens.handle.configure({appearance:'auto',size:'small'});lab.settle(80)`);
  report.brightMedia.smallAuto = await measure('bright-auto', '#lens');
  await check(report.brightMedia.smallAuto.worstContrast >= 4.5, `the same lens as a small auto surface switches to a dark foreground: ${report.brightMedia.smallAuto.worstContrast}:1`);

  report.environment = { browser: await page.evaluate('navigator.userAgent'), viewport: '800x500@1x', date: new Date().toISOString() };
  await writeFile(path.join(dir, 'context-report.json'), JSON.stringify(report, null, 1) + '\n');
});
