/** Pixel checks for transmission protection and fractional optical geometry.
 * These compare the material to declared invariants, not to a native iOS image. */
import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { PNG } from 'pngjs';
const targets = await fetch(`http://127.0.0.1:${process.env.CDP_PORT || 9224}/json/list`).then(
  (r) => r.json(),
);
const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (pending.has(m.id)) {
    pending.get(m.id)(m.result);
    pending.delete(m.id);
  }
});
const call = (method, params = {}) =>
  new Promise((r) => {
    pending.set(++id, r);
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) => {
  const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw Error(r.exceptionDetails.text);
  return r.result.value;
};
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
let checks = 0;
function check(value, message) {
  assert.ok(value, message);
  checks++;
  console.log(`✓ ${message}`);
}
try {
  await mkdir('/tmp/liquid-qa/material', { recursive: true });
  await call('Emulation.setEmulatedMedia', { features: [] });
  for (const dpr of [1, 1.25, 1.5, 2, 3]) {
    await call('Emulation.setDeviceMetricsOverride', {
      width: 640,
      height: 300,
      deviceScaleFactor: dpr,
      mobile: false,
    });
    await call('Page.navigate', {
      url: `${process.env.SITE_URL || 'http://localhost:4340'}/tests/fixtures/material.html?scene=white&text=1`,
    });
    await pause(500);
    const geometry = await evaluate(
      `(()=>{for(const node of fixture.bar.children)if(!node.classList.contains('lg-optic'))node.style.visibility='hidden';const r=fixture.bar.getBoundingClientRect(),c=fixture.bar.querySelector('canvas');return{left:r.left,top:r.top,width:r.width,height:r.height,mapWidth:c.width,mapHeight:c.height}})()`,
    );
    check(
      geometry.mapWidth === Math.ceil(geometry.width * Math.max(2, dpr)) &&
        geometry.mapHeight === Math.ceil(geometry.height * Math.max(2, dpr)),
      `fractional geometry receives at least native raster density at DPR ${dpr}`,
    );
    const shot = await call('Page.captureScreenshot', { format: 'png' }),
      buffer = Buffer.from(shot.data, 'base64');
    await writeFile(`/tmp/liquid-qa/material/dpr-${dpr}.png`, buffer);
    const png = PNG.sync.read(buffer);
    let minimum = 255;
    // Full center contains black source lettering, but no foreground labels.
    // The readability layer must protect the lower half as well as the upper.
    for (
      let y = Math.ceil((geometry.top + 14) * dpr);
      y < (geometry.top + geometry.height - 14) * dpr;
      y++
    )
      for (
        let x = Math.ceil((geometry.left + 50) * dpr);
        x < (geometry.left + geometry.width - 50) * dpr;
        x++
      )
        minimum = Math.min(minimum, png.data[(y * png.width + x) * 4]);
    check(
      minimum > 145,
      `protected center has no raw-text holes at DPR ${dpr} (minimum ${minimum})`,
    );
  }
  // Missing density metadata must not turn Regular into raw transparency.
  // This is the screenshot regression: oversized text behind a small control.
  for (const appearance of ['light', 'dark']) {
    await call('Emulation.setDeviceMetricsOverride', {
      width: 640,
      height: 300,
      deviceScaleFactor: 2,
      mobile: false,
    });
    await call('Page.navigate', {
      url: `${process.env.SITE_URL || 'http://localhost:4340'}/tests/fixtures/material.html?scene=white&text=1`,
    });
    await pause(400);
    await evaluate(`(() => {
      fixture.manager.setBackdropSampler(()=>({luminance:${appearance === 'dark' ? 0.04 : 0.9},density:0,color:[128,128,128]}));
      for(const n of fixture.bar.children) if(!n.classList.contains('lg-optic')) n.style.visibility='hidden';
    })()`);
    await pause(250);
    const shot = await call('Page.captureScreenshot', { format: 'png' });
    const png = PNG.sync.read(Buffer.from(shot.data, 'base64'));
    let low = 255,
      high = 0;
    for (let y = 170; y < 235; y++)
      for (let x = 200; x < 1020; x++) {
        const v = png.data[(y * png.width + x) * 4];
        low = Math.min(low, v);
        high = Math.max(high, v);
      }
    check(
      appearance === 'light' ? low >= 170 : high <= 72,
      `${appearance} Regular protects foreground even without density metadata (source-text range ${low}–${high})`,
    );
  }
  const invalidToneStates = await evaluate(`(() => {
    const invalid=[];
    fixture.manager.setPreferences({motion:true});
    const handle=fixture.manager.mount(fixture.bar);
    for(const size of ['small','large']) for(const appearance of ['light','dark'])
      for(const density of [0,.5,1]) for(const clarity of [0,.25,.5,.75,1]) {
        fixture.manager.setBackdropSampler(()=>({luminance:appearance==='dark'?.04:.9,density,color:[128,128,128]}));
        handle.configure({size,appearance,clarity});
        const id=getComputedStyle(fixture.bar).getPropertyValue('--lg-filter').match(/#[^"\\)]+/)[0];
        const values=document.querySelector(id).querySelector('feFuncR[type="table"]').getAttribute('tableValues').split(' ').map(Number);
        if(values.some((v,i)=>!Number.isFinite(v)||v<0||v>1||(i&&v<=values[i-1]))) invalid.push({size,appearance,density,clarity,values});
      }
    return invalid;
  })()`);
  check(
    invalidToneStates.length === 0,
    'all 60 size, appearance, density and clarity combinations retain bounded increasing tone curves',
  );
  // A spatially uniform source must stay uniform through transmission. This
  // catches an invented inner contour from mismatched rim/center tone branches.
  await call('Emulation.setDeviceMetricsOverride', {
    width: 640,
    height: 360,
    deviceScaleFactor: 2,
    mobile: false,
  });
  for (const large of [false, true]) {
    await call('Page.navigate', {
      url: `${process.env.SITE_URL || 'http://localhost:4340'}/tests/fixtures/material.html?scene=gray`,
    });
    await pause(400);
    const g = await evaluate(`(async()=>{
      if(${large}){fixture.bar.style.width='300px';fixture.bar.style.height='164px';fixture.bar.style.borderRadius='58px';}
      for(const n of fixture.bar.children)if(!n.classList.contains('lg-optic'))n.style.visibility='hidden';
      const style=document.createElement('style');style.textContent='.lg{box-shadow:none!important}.lg-light{display:none}.lg-optic::before,.lg-optic::after{display:none}';document.head.append(style);
      await new Promise(r=>setTimeout(r,200));
      const r=fixture.bar.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height};
    })()`);
    const shot = await call('Page.captureScreenshot', { format: 'png' }),
      png = PNG.sync.read(Buffer.from(shot.data, 'base64'));
    let low = 255,
      high = 0;
    for (let y = Math.ceil((g.y + 2) * 2); y < (g.y + g.height - 2) * 2; y++) {
      const value = png.data[(y * png.width + Math.floor((g.x + g.width / 2) * 2)) * 4];
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
    await writeFile(`/tmp/liquid-qa/uniform-${large}.png`, PNG.sync.write(png));
    check(
      high - low <= 1,
      `${large ? 'large' : 'small'} transmission adds no interior band on uniform content (range ${high - low})`,
    );
  }
  check(
    await evaluate(
      `(()=>{document.body.style.zoom='1.5';fixture.manager.refresh();const c=fixture.bar.querySelector('canvas');return c.width===900&&c.height===492})()`,
    ),
    'CSS zoom increases the optical raster instead of stretching its old pixels',
  );
  await call('Emulation.setDeviceMetricsOverride', {
    width: 1440,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await call('Page.navigate', { url: process.env.SITE_URL || 'http://localhost:4340' });
  await pause(800);
  check(
    await evaluate(
      `(()=>{const input=document.querySelector('#light-range');input.focus();input.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));return getComputedStyle(input).outlineStyle==='none'&&getComputedStyle(input.parentElement).outlineStyle==='none'&&parseFloat(getComputedStyle(input.parentElement.querySelector('.lg-range-thumb')).outlineWidth)>0})()`,
    ),
    'slider keyboard focus is on its thumb with no track or native rectangular outline',
  );
  check(
    await evaluate(
      `(()=>{document.querySelector('#component-search').focus();const field=document.querySelector('.lg-field');return getComputedStyle(field).outlineStyle==='none'&&getComputedStyle(document.querySelector('#component-search')).outlineStyle==='none'&&getComputedStyle(field.querySelector('.lg-optic'),'::before').boxShadow!=='none'})()`,
    ),
    'search has one inset focus boundary and no external double ring',
  );
  check(
    await evaluate(
      `(()=>{const range=document.querySelector('#material-clarity');range.value='80';range.dispatchEvent(new Event('input'));return document.querySelector('#clarity-value').value==='80%'})()`,
    ),
    'shared material clarity control updates its output',
  );
  console.log(`${checks} material checks passed`);
} finally {
  ws.close();
}
