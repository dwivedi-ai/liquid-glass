/**
 * Real-engine matrix: `node tests/engines/matrix.mjs [firefox] [webkit]`.
 * Loads the studies, the lab fixture and the morph example in actual Firefox
 * and actual WebKitGTK (a WebKit port, NOT Safari), checks function and
 * fallback rendering, measures whether a forced SVG backdrop filter renders at
 * all, and writes screenshots plus matrix.json to OUT_DIR (default test-results/engines).
 * An engine that cannot launch is recorded as unavailable, never as a pass.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../../scripts/serve.mjs';
import { decode, compare, stats } from '../support/pixels.mjs';
import { readFileSync } from 'node:fs';
import { launchFirefox } from './firefox.mjs';
import { launchWebKit } from './webkit.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = path.resolve(process.env.OUT_DIR || path.join(root, 'test-results/engines'));
const ENGINES = { firefox: launchFirefox, webkit: launchWebKit };
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(ENGINES);
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

async function run(slug, page, origin) {
  const results = [], record = (name, ok, detail = '') => { results.push({ name, ok: !!ok, detail: String(detail) }); console.log(`  ${ok ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`); };
  const shot = async name => { const file = path.join(out, `${slug}-${name}.png`); await page.screenshot(file); return decode(readFileSync(file)); };
  const js = expression => page.evaluate(expression);

  // 1. Capability: does a forced SVG backdrop filter render anything here?
  await page.setViewport(800, 500);
  const lab = `${origin}/tests/fixtures/surface-lab.html`;
  await page.navigate(`${lab}?renderer=css`);
  await js(`(window.lens=lab.add({label:'Sharp foreground'}),lab.settle(300))`);
  // A plain element with only backdrop-filter: blur tells us whether this engine
  // build renders backdrop blur at all, independent of the library's layers.
  await js(`(()=>{const d=document.createElement('div');d.style.cssText='position:absolute;left:120px;top:330px;width:480px;height:120px;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)';document.querySelector('#scene').append(d);return lab.settle(250)})()`);
  const css = await shot('lab-css');
  const backdrop = stats(css, { x: 20, y: 20, width: 60, height: 60 }), inside = stats(css, { x: 200, y: 150, width: 300, height: 30 });
  const probe = stats(css, { x: 200, y: 360, width: 300, height: 40 });
  const blurRenders = probe.range < backdrop.range * 0.8;
  const cssFilter = await js(`getComputedStyle(lens.querySelector('.surface-base')).backdropFilter||getComputedStyle(lens.querySelector('.surface-base')).webkitBackdropFilter`);
  record('capability: backdrop-filter blur on a plain element', true, blurRenders
    ? `renders (stripe contrast range ${backdrop.range} → ${probe.range})`
    : `DOES NOT RENDER in this build/mode (range stays ${probe.range}); glass here is tint and reflection only`);
  record('CSS path: the surface declares diffusion and tints its backdrop', /blur/.test(cssFilter) && inside.range < backdrop.range, `computed "${cssFilter}", interior range ${inside.range} vs backdrop ${backdrop.range}`);
  const supports = await js(`CSS.supports('backdrop-filter','url("#surface")')`);
  await page.navigate(`${lab}?renderer=refractive`);
  await js(`(window.lens=lab.add({label:'Sharp foreground'}),lab.settle(500))`);
  const forced = await shot('lab-forced-svg-filter');
  await js(`(lens.querySelector('.surface-warp').style.backdropFilter='none',lab.settle(200))`);
  const forcedOff = await shot('lab-forced-svg-filter-off');
  const shoulder = compare(forced, forcedOff, { x: 170, y: 101, width: 380, height: 8 });
  const blank = compare(forced, css, { x: 180, y: 140, width: 320, height: 20 });
  const renders = shoulder.changed > 0.12;
  record('capability: CSS.supports() for an SVG backdrop filter', true, `returns ${supports}`);
  record('capability: forced SVG backdrop filter', true, renders
    ? `renders displacement (${Math.round(shoulder.changed * 100)}% of shoulder pixels change)`
    : `renders NOTHING (${(shoulder.changed * 100).toFixed(1)}% of shoulder pixels change); interior differs from the CSS path by mean ${blank.mean.toFixed(2)}`);
  record('forcing the unsupported path does not blank the control', blank.mean < 12, `interior mean delta vs CSS path ${blank.mean.toFixed(2)}`);
  const auto = await (async () => { await page.navigate(lab); return js(`lab.surfaces.renderer`); })();
  record('auto selects the CSS renderer on this engine', auto === 'css', auto);
  const expected = slug === 'webkit' ? 'svg' : 'mirror';
  record('automatic mirroring for declared backgrounds', await js('lab.surfaces.mirror'));
  await js(`(window.lens=lab.add({label:'Sharp foreground',options:{backdrop:'#scene'}}),lab.settle(700))`);
  const mirrorState = await js(`(()=>{
    const layer = lens.querySelector('.surface-mirror-layer, foreignObject > div');
    const scene = document.querySelector('#scene');
    const filtered = lens.querySelector('.surface-mirror, .surface-local g');
    if (!layer || !filtered) return {renderer:'css'};
    const a = layer.getBoundingClientRect(), b = scene.getBoundingClientRect();
    return {renderer:lens.dataset.surfaceRenderer, ready:lens.hasAttribute('data-surface-ready'),
      filter:getComputedStyle(filtered).filter,
      offset:Math.max(Math.abs(a.left-b.left-scene.clientLeft),Math.abs(a.top-b.top-scene.clientTop),
        Math.abs(a.width-scene.clientWidth),Math.abs(a.height-scene.clientHeight))};
  })()`);
  record('declared ancestor selects the expected renderer', mirrorState.renderer === expected && mirrorState.ready && /url/.test(mirrorState.filter || ''), JSON.stringify(mirrorState));
  record('copied backdrop coincides with the real one', mirrorState.offset <= 0.5, `largest offset ${mirrorState.offset}px`);
  const mirrored = await shot('lab-mirror');
  await js(`(document.querySelectorAll('feDisplacementMap').forEach(map=>map.setAttribute('scale',0)),lab.settle(250))`);
  const mirroredOff = await shot('lab-mirror-filter-off');
  const bent = compare(mirrored, mirroredOff, { x: 170, y: 101, width: 380, height: 8 });
  const centreBox = { x: 220, y: 170, width: 280, height: 40 };
  const centre = compare(mirrored, mirroredOff, centreBox);
  record('shoulder refracts and centre stays clear', bent.changed > 0.12 && centre.changed < 0.02, `${Math.round(bent.changed * 100)}% shoulder, ${(centre.changed * 100).toFixed(1)}% centre`);
  await js(`(document.querySelector('#scene').style.backgroundPosition='13px 7px',lab.settle(400))`);
  const shifted = await shot('lab-mirror-shifted');
  record('copied background moves with its source', compare(shifted, mirroredOff, centreBox).changed > 0.4);

  // 2. Studies: nothing missing, nothing blank.
  await page.setViewport(1200, 800);
  await page.navigate(`${origin}/site/`); await wait(900);
  record('nine studies initialize with the CSS renderer', await js(`!!window.liquidStudies && liquidStudies.surfaces.renderer==='css' && document.querySelectorAll('.study').length===9`));
  const surfaces = await js(`(()=>{const all=[...document.querySelectorAll('.surface')].filter(el=>!el.closest('[hidden]'));const bad=all.filter(el=>{const r=el.getBoundingClientRect(),cs=getComputedStyle(el),base=getComputedStyle(el.querySelector(':scope > .surface-optics > .surface-base'));return !r.width||!r.height||cs.visibility==='hidden'||cs.opacity==='0'||!/blur/.test(base.backdropFilter||base.webkitBackdropFilter||'')||!el.querySelector('canvas').width});return {total:all.length,bad:bad.map(el=>el.id||el.className)}})()`);
  record('every glass surface is laid out, visible, diffused and has a reflection canvas', surfaces.total > 15 && !surfaces.bad.length, `${surfaces.total} surfaces${surfaces.bad.length ? `, failing: ${surfaces.bad.join(', ')}` : ''}`);
  // Allow IntersectionObserver to deliver each stage before scrolling it away.
  await js(`(async()=>{
    for (const stage of document.querySelectorAll('.stage')) {
      stage.scrollIntoView({behavior:'instant',block:'center'});
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      await new Promise(resolve=>setTimeout(resolve,250));
    }
    scrollTo(0,0);
  })()`);
  const paths = await js(`(()=>{
    const all = [...document.querySelectorAll('.surface')].filter(el=>!el.closest('[hidden]'));
    const wrong = all.filter(el=>{
      const declared = el.parentElement.closest('[data-surface-backdrop-root]');
      const needsElementImage = el.hasAttribute('data-surface-backdrop') && '${slug}' === 'webkit';
      if (!declared || needsElementImage) return el.hasAttribute('data-surface-ready') || el.dataset.surfaceRenderer;
      return el.dataset.surfaceRenderer !== '${expected}' || !el.hasAttribute('data-surface-ready');
    });
    return { total:all.length, wrong:wrong.map(el=>el.id||el.className) };
  })()`);
  record('studies select the supported renderer for each declared source', paths.total > 15 && !paths.wrong.length, JSON.stringify(paths));
  record('no horizontal overflow at 1200 px', await js(`document.documentElement.scrollWidth<=innerWidth`));
  for (const [name, selector] of [['music', '.music-stage'], ['controls', '.controls-stage'], ['composer', '.blue-stage'], ['notifications', '.notifications-stage']]) {
    await js(`document.querySelector('${selector}').scrollIntoView({behavior:'instant',block:'center'})`); await wait(350);
    const image = await shot(`studies-${name}`);
    // A blank or collapsed stage would be near-uniform.
    record(`"${name}" stage renders content`, stats(image, { x: 200, y: 200, width: 800, height: 400 }).range > 60);
  }
  if (slug === 'firefox') {
    // 2b. A backdrop that is an element (a photo), not the stage's CSS background.
    await js(`document.querySelector('.photo-stage').scrollIntoView({behavior:'instant',block:'center'})`); await wait(500);
    const box = await js(`(()=>{const r=document.querySelector('.liquid-editor').getBoundingClientRect();return {x:Math.round(r.x+20),y:Math.round(r.y+r.height-45),width:Math.round(r.width-40),height:30}})()`);
    const photo = await shot('studies-photo-editor');
    const through = stats(photo, box);
    record('mirror: an element backdrop shows through the glass, not the stage colour', through.range > 40, `colour range ${through.range} inside the editor panel`);
    await js(`(()=>{const r=document.querySelector('#editor-exposure');r.value=r.min;r.dispatchEvent(new Event('input',{bubbles:true}))})()`); await wait(400);
    const followed = await js(`[getComputedStyle(document.querySelector('#editor-image')).filter,document.querySelector('.liquid-editor .surface-mirror-layer').style.filter]`);
    record('mirror: the copy follows the backdrop element\'s own filter', followed[0] !== 'none' && followed[0] === followed[1], followed.join(' / '));
    await page.navigate(`${origin}/site/chat/`); await wait(900);
    const chat = await js(`(()=>{const c=document.querySelector('#composer');return {renderer:c.dataset.surfaceRenderer,ready:c.hasAttribute('data-surface-ready'),image:c.querySelector('.surface-mirror-layer')?.style.backgroundImage||''}})()`);
    await shot('chat-composer');
    record('mirror: the chat composer refracts the wallpaper', chat.renderer === 'mirror' && chat.ready && /element/.test(chat.image), JSON.stringify(chat));
    const sample = await js(`(()=>{
      const feed = document.querySelector('#conversation-scroll');
      const stripe = document.createElement('div');
      stripe.style.cssText='height:2000px;background:repeating-linear-gradient(#111 0 20px,#eee 20px 40px)';
      feed.replaceChildren(stripe);
      const box = document.querySelector('#composer').getBoundingClientRect();
      return {x:Math.round(box.left+180),y:Math.round(box.top+30),width:280,height:40};
    })()`);
    await wait(400);
    const still = await shot('chat-overlay');
    await js(`document.querySelector('#conversation-scroll').scrollTop=20`);
    await wait(400);
    const scrolled = await shot('chat-overlay-scroll');
    record('scrolling the feed moves content through the composer', compare(still, scrolled, sample).changed > 0.5);
    await page.navigate(`${origin}/site/`); await wait(900);
  }
  // 3. Function with real input.
  await js(`document.querySelector('#rotation-control').scrollIntoView({behavior:'instant',block:'center'})`); await wait(200);
  await page.click('#rotation-control');
  record('pointer: a glass toggle changes state', await js(`document.querySelector('#rotation-control').getAttribute('aria-pressed')==='true'`));
  await page.pointerDown('#bell-control'); await wait(150);
  const held = await js(`document.querySelector('#bell-control').hasAttribute('data-surface-pressed')`);
  await shot('studies-press-held');
  await page.pointerUp(); await wait(150);
  record('pointer: press lights the surface and release clears it', held && await js(`!document.querySelector('#bell-control').hasAttribute('data-surface-pressed')`));
  await js(`document.querySelector('#focus-control').focus()`);
  await page.key('Enter'); await wait(300);
  const opened = await js(`document.querySelector('#study-dialog').open`);
  await page.key('Escape'); await wait(300);
  record('keyboard: Enter opens the native dialog and Escape closes it', opened && await js(`!document.querySelector('#study-dialog').open`));
  await js(`document.querySelector('#blue-message').scrollIntoView({behavior:'instant',block:'center'})`); await wait(200);
  await page.click('#blue-message');
  record('text entry: focused composer has no outline or box shadow', await js(`getComputedStyle(document.querySelector('#blue-message')).outlineStyle==='none' && getComputedStyle(document.querySelector('#blue-form')).outlineStyle==='none' && getComputedStyle(document.querySelector('#blue-form')).boxShadow==='none'`));
  await js(`document.querySelector('.composer-send').focus()`);
  await page.keyDown(' '); await wait(200);
  const keyHeld = await js(`document.querySelector('.composer-send').hasAttribute('data-surface-pressed') && !document.querySelector('#blue-form').hasAttribute('data-surface-pressed')`);
  await page.keyUp(' '); await wait(200);
  record('keyboard: Space lights only the circular Send, release clears it', keyHeld && await js(`!document.querySelector('.composer-send').hasAttribute('data-surface-pressed')`));
  // 4. Narrow layout.
  await page.setViewport(390, 800);
  await page.navigate(`${origin}/site/`); await wait(900);
  const narrow = await js(`({w:innerWidth,overflow:document.documentElement.scrollWidth-innerWidth})`);
  record('narrow layout has no horizontal overflow', narrow.overflow <= 0, `viewport ${narrow.w}px, overflow ${narrow.overflow}px`);
  await js(`document.querySelector('.blue-stage').scrollIntoView({behavior:'instant',block:'center'})`); await wait(300);
  await shot('studies-narrow-composer');
  // 5. Morph menu.
  await page.setViewport(760, 460);
  await page.navigate(`${origin}/examples/morph.html?scene=stripes`); await wait(500);
  await js(`document.querySelector('#morph .liquid-morph-trigger').focus()`);
  await page.key('Enter'); await wait(120);
  await shot('morph-opening');
  await wait(700);
  record('morph: Enter opens and focuses the first item', await js(`morph.state.progress===1 && document.activeElement.dataset.action==='duplicate'`));
  await page.key('ArrowDown'); await shot('morph-open');
  await page.key('Escape'); await wait(700);
  record('morph: Escape closes, restores focus and geometry', await js(`morph.state.progress===0 && document.activeElement===document.querySelector('#morph .liquid-morph-trigger') && !document.querySelector('#morph .liquid-morph-shell').style.width`));
  await page.click('#morph .liquid-morph-trigger'); await wait(120);
  await page.click('#morph .liquid-morph-trigger'); await wait(900);
  record('morph: a second click mid-flight reverses to closed', await js(`morph.state.progress===0 && !morph.state.open`));
  return { supportsParse: supports, forcedSvgFilterRenders: renders, backdropBlurRenders: blurRenders, results };
}

await mkdir(out, { recursive: true });
const server = await startServer({ root, port: 0 });
const matrix = { date: new Date().toISOString(), note: 'WebKitGTK is a Linux WebKit port. It is not Safari and not iOS; no Apple device or Safari build was tested.', engines: {} };
let failed = false;
for (const slug of wanted) {
  console.log(`${slug}:`);
  let page;
  try { page = await ENGINES[slug]({ width: 1200, height: 800 }); }
  catch (error) { console.log(`  UNAVAILABLE: ${error.message}`); matrix.engines[slug] = { status: 'unavailable', reason: error.message }; continue; }
  try {
    const outcome = await run(slug, page, server.origin);
    const failures = outcome.results.filter(result => !result.ok);
    matrix.engines[slug] = { status: failures.length ? 'failures' : 'pass', name: page.name, version: page.version, userAgent: page.userAgent, headless: page.headless, ...outcome };
    console.log(`  ${outcome.results.length - failures.length}/${outcome.results.length} checks passed on ${page.version}`);
    failed ||= failures.length > 0;
  } catch (error) {
    console.log(`  ERROR: ${error.stack || error.message}`); matrix.engines[slug] = { status: 'error', reason: error.message }; failed = true;
  } finally { await page.close(); }
}
await server.close();
await writeFile(path.join(out, 'matrix.json'), JSON.stringify(matrix, null, 1) + '\n');
process.exitCode = failed ? 1 : 0;
