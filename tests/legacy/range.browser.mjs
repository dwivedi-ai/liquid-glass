/** Native-input range checks for the legacy createGlassRange controller. Uses an
 * existing scratch Chrome CDP session and injects its own fixture into
 * tests/fixtures/legacy-stage.html. Env: SITE_URL (origin), CDP_PORT, QA_DIR. */
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
const port = process.env.CDP_PORT || 9224;
const site = `${(process.env.SITE_URL || 'http://127.0.0.1:4340').replace(/\/$/, '')}/tests/fixtures/legacy-stage.html`;
const qa = process.env.QA_DIR || '/tmp';
const tabs = await fetch(`http://127.0.0.1:${port}/json/list`).then(response => response.json());
const socket = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
let sequence = 0, passed = 0;
const pending = new Map();
socket.addEventListener('message', event => {
  const message = JSON.parse(event.data);
  if (pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    message.error ? reject(new Error(message.error.message)) : resolve(message.result);
  }
});
const call = (method, params = {}) => new Promise((resolve, reject) => {
  const id = ++sequence;
  pending.set(id, { resolve, reject });
  socket.send(JSON.stringify({ id, method, params }));
});
const evaluate = async expression => {
  const response = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (response.exceptionDetails) throw new Error(response.exceptionDetails.exception?.description || response.exceptionDetails.text);
  return response.result.value;
};
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function check(value, description) { assert.ok(value, description); passed++; console.log(`✓ ${description}`); }
async function pointer(type, point) {
  await call('Input.dispatchMouseEvent', { type, ...point, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
}
try {
  await mkdir(qa, { recursive: true });
  await call('Page.navigate', { url: site });
  await wait(800);
  await evaluate(`(async()=>{
    const {createGlass}=await import('/lib/glass.js');
    const {createGlassRange}=await import('/lib/range.js');
    const css=document.createElement('link');css.rel='stylesheet';css.href='/lib/range.css';
    document.head.append(css);await new Promise(resolve=>css.onload=resolve);
    const scene=document.createElement('div');
    scene.style.cssText='position:fixed;left:160px;top:100px;width:440px;padding:20px;z-index:20000;background:#1d222a;zoom:1.25';
    const label=document.createElement('label');label.textContent='Range fixture';label.style.color='white';
    const host=document.createElement('div');host.className='lg-range';host.style.setProperty('--lg-fraction','.2');
    const input=document.createElement('input');input.type='range';input.min='0';input.max='100';input.value='50';
    input.setAttribute('aria-label','Range fixture');host.append(input);scene.append(label,host);document.body.append(scene);
    const manager=createGlass({sampleBackdrop:()=>({luminance:.02,density:.2,color:[20,25,35]})});
    manager.setPreferences({motion:false,contrast:false,transparency:false});
    const range=createGlassRange(manager,input);
    window.rangeQA={scene,host,input,manager,range,css,lastPointer:null};
    input.addEventListener('pointerdown',event=>rangeQA.lastPointer=event.pointerId);
  })()`);
  await wait(150);
  check(await evaluate(`getComputedStyle(rangeQA.host.querySelector('.lg-range-thumb')).backgroundColor==='rgb(255, 255, 255)'`), 'resting thumb stays white over a dark scene');
  check(await evaluate(`getComputedStyle(rangeQA.host.querySelector('.lg-range-material')).visibility==='hidden'`), 'resting thumb has no visible optical layer');
  await evaluate('rangeQA.input.focus()');
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
  await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 });
  check(await evaluate('rangeQA.input.valueAsNumber===51'), 'native ArrowRight changes the value');
  check(await evaluate(`rangeQA.host.hasAttribute('data-lg-range-keyboard')&&!rangeQA.host.hasAttribute('data-lg-range-adjusting')`), 'keyboard adjustment shows its cue without activating optics');
  const point = await evaluate(`(()=>{const r=rangeQA.input.getBoundingClientRect();return{x:r.left+r.width*.7,y:r.top+r.height/2}})()`);
  await pointer('mousePressed', point);
  await wait(100);
  check(await evaluate(`rangeQA.host.hasAttribute('data-lg-range-adjusting')&&!rangeQA.host.hasAttribute('data-lg-range-keyboard')`), 'pointer adjustment activates optics and removes keyboard cue');
  check(await evaluate(`getComputedStyle(rangeQA.host.querySelector('.lg-range-material')).visibility==='visible'`), 'material is visible during direct adjustment');
  check(await evaluate(`getComputedStyle(rangeQA.host.querySelector('.lg-range-thumb')).scale==='1'`), 'pointer adjustment does not inflate the thumb');
  check(await evaluate(`(()=>{const i=rangeQA.input.getBoundingClientRect(),t=rangeQA.host.querySelector('.lg-range-thumb').getBoundingClientRect();const f=rangeQA.input.valueAsNumber/100;return Math.abs(t.left+t.width/2-(i.left+t.width/2+(i.width-t.width)*f))<1})()`), 'native and visual thumb positions agree under CSS zoom');
  const shot = await call('Page.captureScreenshot', { format: 'png' });
  await writeFile(path.join(qa, 'liquid-range-active.png'), Buffer.from(shot.data, 'base64'));
  await evaluate('rangeQA.manager.setPreferences({motion:true})');
  check(await evaluate(`getComputedStyle(rangeQA.host.querySelector('.lg-range-thumb')).scale==='1'`), 'reduced motion remains stable during pointer adjustment');
  await evaluate('rangeQA.manager.setPreferences({transparency:true})');
  await wait(30);
  check(await evaluate(`getComputedStyle(rangeQA.host.querySelector('.lg-range-material')).visibility==='hidden'&&getComputedStyle(rangeQA.host.querySelector('.lg-range-thumb')).backgroundColor==='rgb(255, 255, 255)'`), 'reduced transparency keeps the control solid during adjustment');
  await pointer('mouseReleased', { x: 20, y: 20 });
  check(await evaluate(`!rangeQA.host.hasAttribute('data-lg-range-adjusting')`), 'pointer release outside the input ends adjustment');
  await evaluate('rangeQA.manager.setPreferences({transparency:false})');
  await pointer('mousePressed', point);
  await evaluate(`rangeQA.input.dispatchEvent(new PointerEvent('pointercancel',{pointerId:rangeQA.lastPointer,bubbles:true}))`);
  check(await evaluate(`!rangeQA.host.hasAttribute('data-lg-range-adjusting')`), 'pointer cancellation ends adjustment');
  await pointer('mouseReleased', point);
  await pointer('mousePressed', point);
  await evaluate(`window.dispatchEvent(new Event('blur'))`);
  check(await evaluate(`!rangeQA.host.hasAttribute('data-lg-range-adjusting')`), 'window blur clears a pending drag');
  await pointer('mouseReleased', point);
  await evaluate(`rangeQA.input.min='20';rangeQA.input.max='80';rangeQA.input.value='65';rangeQA.range.update()`);
  check(await evaluate(`rangeQA.host.style.getPropertyValue('--lg-fraction')==='0.75'`), 'update supports programmatic values and changed bounds');
  await evaluate(`rangeQA.host.style.backgroundColor='pink';rangeQA.range.destroy()`);
  check(await evaluate(`!rangeQA.host.querySelector('.lg-range-thumb')&&!rangeQA.host.hasAttribute('data-lg-range')&&rangeQA.host.style.getPropertyValue('--lg-fraction')==='.2'&&rangeQA.host.style.backgroundColor==='pink'`), 'destroy restores owned state and preserves host changes');
  console.log(`${passed} range browser checks passed, 0 known failures, 0 retired.`);
} finally {
  await evaluate(`if(window.rangeQA){rangeQA.range.destroy();rangeQA.manager.destroy();rangeQA.scene.remove();rangeQA.css.remove();delete window.rangeQA}`).catch(() => {});
  socket.close();
}
