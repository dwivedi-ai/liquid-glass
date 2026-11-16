/**
 * RETIRED. Never run: tests/run.mjs lists this suite as retired and refuses it.
 * Every check below drives the DOM of the original landing page, whose HTML was
 * deleted (index.html is now the studies page and does not load lib/glass.css).
 * The markup is unrecoverable, so these checks cannot be made to pass or fail
 * honestly. Kept for history only. See tests/legacy/README.md.
 */
/** Integration checks against a scratch Chrome CDP session. Run the dev server,
 * then Chrome with --remote-debugging-port=9224 and a scratch --user-data-dir. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
const port = process.env.CDP_PORT || 9224;
const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const ws = new WebSocket(tabs.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map(),
  errors = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.method === 'Runtime.exceptionThrown')
    errors.push(
      m.params.exceptionDetails.text + ': ' + m.params.exceptionDetails.exception?.description,
    );
  if (pending.has(m.id)) {
    const { resolve, reject } = pending.get(m.id);
    pending.delete(m.id);
    m.error ? reject(m.error) : resolve(m.result);
  }
});
const call = (method, params = {}) =>
  new Promise((resolve, reject) => {
    pending.set(++id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) => {
  const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails)
    throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
};
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0;
function check(value, message) {
  assert.ok(value, message);
  passed++;
  console.log(`✓ ${message}`);
}
async function shot(name) {
  const r = await call('Page.captureScreenshot', { format: 'png' });
  await writeFile(`/tmp/liquid-qa/${name}.png`, Buffer.from(r.data, 'base64'));
}
async function key(key) {
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key });
  await call('Input.dispatchKeyEvent', { type: 'keyUp', key });
}
try {
  await mkdir('/tmp/liquid-qa', { recursive: true });
  await call('Page.enable');
  await call('Runtime.enable');
  await call('Performance.enable');
  await call('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await call('Emulation.setEmulatedMedia', { features: [] });
  await call('Page.navigate', { url: process.env.SITE_URL || 'http://localhost:4340' });
  await pause(1000);
  check(await evaluate('!!window.liquidDemo'), 'page initializes');
  check(await evaluate('liquidDemo.glass.renderer==="refractive"'), 'enhanced renderer selected');
  check(await evaluate('document.querySelectorAll("h1").length===1'), 'single primary heading');
  check(
    await evaluate(
      '(()=>{const n=document.querySelectorAll(".lg-optic").length;liquidDemo.glass.scan();return n===document.querySelectorAll(".lg-optic").length})()',
    ),
    'mount scan is idempotent',
  );
  const point = await evaluate(
    '(()=>{const r=document.querySelector("#hero-explore").getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}})()',
  );
  await call('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    button: 'left',
    clickCount: 1,
    ...point,
  });
  await pause(90);
  check(
    await evaluate('document.querySelector(".hero-toolbar").hasAttribute("data-lg-pressed")'),
    'pointer-down immediately presses the surface',
  );
  check(
    await evaluate(
      'parseFloat(getComputedStyle(document.querySelector("#more-button")).getPropertyValue("--lg-energy"))>0',
    ),
    'press light reaches a nearby surface',
  );
  await call('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    button: 'left',
    clickCount: 1,
    ...point,
  });
  await evaluate('window.scrollTo({top:0,behavior:"instant"})');
  check(
    await evaluate('!document.querySelector(".hero-toolbar").hasAttribute("data-lg-pressed")'),
    'pointer release clears press state',
  );
  const hoverPoint = await evaluate(
    '(()=>{const r=document.querySelector(".hero-toolbar").getBoundingClientRect();return{x:r.left+r.width*.2,y:r.top+r.height*.4}})()',
  );
  await call('Input.dispatchMouseEvent', { type: 'mouseMoved', ...hoverPoint });
  check(
    await evaluate(
      '(()=>{const s=document.querySelector(".hero-toolbar").style;return Math.abs(parseFloat(s.getPropertyValue("--lg-px"))-20)<1&&Math.abs(parseFloat(s.getPropertyValue("--lg-py"))-40)<1})()',
    ),
    'contact illumination follows pointer movement after a press',
  );
  await evaluate('document.querySelector("#more-button").click()');
  await pause(500);
  check(
    await evaluate(
      '!document.querySelector("#action-menu").hidden && document.activeElement.getAttribute("role")==="menuitem"',
    ),
    'menu opens and receives focus',
  );
  await key('ArrowDown');
  check(await evaluate('document.activeElement.dataset.action==="copy"'), 'menu arrow navigation');
  await key('End');
  check(
    await evaluate('document.activeElement.dataset.action==="research"'),
    'menu End navigation',
  );
  await key('Escape');
  await pause(400);
  check(
    await evaluate(
      'document.querySelector("#action-menu").hidden && document.activeElement.id==="more-button"',
    ),
    'Escape closes and restores focus',
  );
  await evaluate('document.querySelector("#more-button").click()');
  await call('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    x: 50,
    y: 150,
    button: 'left',
    clickCount: 1,
  });
  await call('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x: 50,
    y: 150,
    button: 'left',
    clickCount: 1,
  });
  await pause(400);
  check(
    await evaluate('document.querySelector("#action-menu").hidden'),
    'outside click dismisses menu',
  );
  await evaluate(
    'document.querySelector("#components").scrollIntoView({behavior:"instant"});var s=document.querySelector("#component-search");s.value="slider";s.dispatchEvent(new Event("input"))',
  );
  check(
    await evaluate('document.querySelectorAll(".component:not([hidden])").length===1'),
    'search filters the catalog',
  );
  await evaluate(
    'var s=document.querySelector("#component-search");s.value="qwerty-no-result";s.dispatchEvent(new Event("input"))',
  );
  check(
    await evaluate('!document.querySelector("#empty-state").hidden'),
    'search has an explicit empty state',
  );
  await evaluate('document.querySelector("#clear-search").click()');
  check(
    await evaluate('document.querySelectorAll(".component:not([hidden])").length===6'),
    'clear search restores every component',
  );
  await evaluate('document.querySelector("#light-range").focus()');
  await key('ArrowRight');
  check(
    await evaluate(
      'document.querySelector("#light-range").value==="66" && document.querySelector("#light-value").value==="66%"',
    ),
    'range retains native keyboard behavior and updates output',
  );
  await evaluate('document.querySelector("#preview-switch").focus()');
  await key(' ');
  check(
    await evaluate(
      'document.querySelector("#preview-switch").checked && liquidDemo.glass.getPreferences().motion',
    ),
    'native switch keyboard action updates the shared material preference',
  );
  await key(' ');
  check(
    await evaluate(
      '!document.querySelector("#preview-switch").checked && !liquidDemo.glass.getPreferences().motion',
    ),
    'switch restores full motion when no system reduction is active',
  );
  await evaluate(
    'document.querySelector("#clear").scrollIntoView({behavior:"instant"});window.scrollBy({top:200,behavior:"instant"})',
  );
  await pause(200);
  check(
    await evaluate('document.querySelector(".main-nav").dataset.lgAppearance==="dark"'),
    'fixed navigation adapts over the dark scene',
  );
  await evaluate('document.querySelector("#save-art").click()');
  check(
    await evaluate('document.querySelector("#save-art").getAttribute("aria-pressed")==="true"'),
    'media save action changes semantic state',
  );
  check(
    await evaluate(
      'document.querySelector("#save-art [data-label]").textContent === "Study saved" && document.querySelector("#save-art .lg-optic").textContent === ""',
    ),
    'save label updates exactly once without writing inside optical layers',
  );
  await evaluate('document.querySelector("#next-art").click()');
  check(
    await evaluate('document.querySelector("#art-count").textContent==="05 / 05"'),
    'next study changes the content',
  );
  await evaluate(
    'document.querySelector("#optical-stage").scrollIntoView({behavior:"instant",block:"center"});document.querySelector("[value=paper]").click()',
  );
  await pause(300);
  check(
    await evaluate('liquidDemo.domBackdrop.ready'),
    'HTML-in-Canvas performs a real draw and readback',
  );
  const paper = await evaluate(
    'liquidDemo.domBackdrop.sample(document.querySelector("#demo-lens").getBoundingClientRect()).color',
  );
  await evaluate('document.querySelector("[value=spectrum]").click()');
  await pause(750);
  const color = await evaluate(
    'liquidDemo.domBackdrop.sample(document.querySelector("#demo-lens").getBoundingClientRect()).color',
  );
  check(
    Math.abs(paper[0] - color[0]) + Math.abs(paper[1] - color[1]) + Math.abs(paper[2] - color[2]) >
      25,
    'DOM sampler measures changing content rather than static metadata',
  );
  await evaluate(
    'document.querySelector("[value=type]").click();document.querySelector("#demo-lens").focus()',
  );
  await key('ArrowLeft');
  check(
    await evaluate('document.querySelector("#demo-lens").style.translate.startsWith("-16px")'),
    'lens can be moved with keyboard',
  );
  await key('Home');
  check(
    await evaluate('parseFloat(document.querySelector("#demo-lens").style.translate)===0'),
    'lens Home key resets position',
  );
  await evaluate(
    'document.querySelector("#demo-lens").style.translate="-160px 0px";liquidDemo.glass.setPreferences({motion:true})',
  );
  await pause(400);
  await shot('refraction-on');
  await evaluate(
    'document.querySelectorAll("feDisplacementMap").forEach(n=>n.setAttribute("scale","0"))',
  );
  await pause(150);
  await shot('refraction-off');
  await evaluate(
    'liquidDemo.glass.refresh();liquidDemo.glass.setPreferences({motion:false});liquidDemo.resetLens()',
  );
  await call('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-reduced-motion', value: 'reduce' },
      { name: 'prefers-reduced-transparency', value: 'reduce' },
      { name: 'prefers-contrast', value: 'more' },
    ],
  });
  await pause(100);
  check(
    await evaluate(
      '(()=>{liquidDemo.glass.setPreferences({motion:false,transparency:false,contrast:false});return Object.values(liquidDemo.glass.getPreferences()).every(Boolean)})()',
    ),
    'application settings cannot override active OS reductions',
  );
  check(
    await evaluate(
      'getComputedStyle(document.querySelector("#demo-lens .lg-lens")).backdropFilter==="none"',
    ),
    'reduced transparency disables optics',
  );
  check(
    await evaluate('document.querySelector("#reduce-motion").disabled'),
    'system-enabled preference is reflected in the UI',
  );
  check(
    await evaluate(
      'getComputedStyle(document.querySelector("#save-art .lg-lens")).backgroundColor === "rgb(5, 12, 28)"',
    ),
    'Clear becomes fully opaque in increased contrast, overriding transparent protection',
  );
  await shot('accessibility');
  await call('Emulation.setEmulatedMedia', { features: [] });
  await pause(100);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await call('Emulation.setDeviceMetricsOverride', {
      width,
      height: 900,
      deviceScaleFactor: 1,
      mobile: width < 500,
    });
    await evaluate('window.scrollTo({top:0,behavior:"instant"})');
    await pause(180);
    check(
      await evaluate('document.documentElement.scrollWidth<=innerWidth'),
      `no page overflow at ${width}px`,
    );
    if (width === 390) await shot('mobile-final');
  }
  await evaluate('document.body.style.zoom="2"');
  await pause(200);
  check(
    await evaluate('document.documentElement.scrollWidth<=innerWidth'),
    'layout stays within viewport at 200% zoom',
  );
  await shot('zoom-200');
  await evaluate('document.body.style.zoom=""');
  await call('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-color-scheme', value: 'dark' }],
  });
  await pause(800);
  await shot('dark-hero');
  check(
    await evaluate('document.querySelector(".main-nav").dataset.lgAppearance==="dark"'),
    'system dark appearance updates navigation',
  );
  await call('Emulation.setEmulatedMedia', { features: [] });
  const lifecycle = await evaluate(
    `(async()=>{const {createGlass,Glass}=await import('./lib/glass.js');const el=document.createElement('button');el.textContent='Standalone';el.style.cssText='position:fixed;top:100px;left:20px;width:160px;height:52px';document.body.append(el);const baseline=document.querySelectorAll('filter').length;const manager=createGlass({renderer:'css'});manager.mount(el,Glass.regular.interactive(false).tinted('#1254bd'));await new Promise(r=>setTimeout(r,80));const correct=el.dataset.lgRenderer==='css'&&el.querySelector('.lg-optic');manager.destroy();manager.destroy();const clean=el.textContent==='Standalone'&&!el.querySelector('.lg-optic')&&!el.classList.contains('lg')&&document.querySelectorAll('filter').length===baseline;el.remove();return!!correct&&clean;})()`,
  );
  check(lifecycle, 'standalone fallback consumer mounts and destroys cleanly');
  await pause(800);
  const before = (await call('Performance.getMetrics')).metrics;
  await pause(800);
  const after = (await call('Performance.getMetrics')).metrics;
  const duration = (name) =>
    after.find((m) => m.name === name).value - before.find((m) => m.name === name).value;
  console.log(
    `Idle metrics over 800 ms: task ${Math.round(duration('TaskDuration') * 1000)} ms, script ${Math.round(duration('ScriptDuration') * 1000)} ms`,
  );
  check(errors.length === 0, `no uncaught browser errors (${errors.length})`);
  await writeFile(
    '/tmp/liquid-qa/browser-results.json',
    JSON.stringify(
      {
        passed,
        errors,
        idleTaskMs: duration('TaskDuration') * 1000,
        idleScriptMs: duration('ScriptDuration') * 1000,
      },
      null,
      2,
    ),
  );
  console.log(`${passed} browser checks passed.`);
} finally {
  ws.close();
}
