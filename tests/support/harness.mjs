/**
 * Owned test infrastructure: a scratch Chrome with a throwaway profile on an
 * OS-assigned DevTools port, plus a small CDP page client. Nothing here reads or
 * writes the developer's own browser profile, and every launch has a teardown.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const CHROME_CANDIDATES = [
  process.env.CHROME_BIN,
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium',
  '/usr/bin/chromium-browser', '/snap/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
];
export function findChrome() {
  const found = CHROME_CANDIDATES.find(candidate => candidate && existsSync(candidate));
  if (!found) throw new Error('No Chrome/Chromium binary found. Set CHROME_BIN to its path.');
  return found;
}

/** Launch headless Chrome with a temporary profile; resolves once CDP is listening. */
export async function launchChrome({ args = [] } = {}) {
  const profile = await mkdtemp(path.join(os.tmpdir(), 'liquid-chrome-'));
  const child = spawn(findChrome(), [
    '--headless=new', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--disable-sync', '--mute-audio',
    '--autoplay-policy=no-user-gesture-required', '--force-color-profile=srgb',
    `--user-data-dir=${profile}`, '--remote-debugging-port=0', ...args, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  const port = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Chrome did not open a DevTools port.\n${stderr}`)), 30000);
    child.stderr.on('data', chunk => {
      stderr += chunk;
      const match = /DevTools listening on ws:\/\/[^:]+:(\d+)\//.exec(stderr);
      if (match) { clearTimeout(timer); resolve(Number(match[1])); }
    });
    child.once('exit', code => { clearTimeout(timer); reject(new Error(`Chrome exited early (${code}).\n${stderr}`)); });
  });
  let closed = false;
  return {
    port,
    async version() { return (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); },
    async close() {
      if (closed) return;
      closed = true;
      const exited = new Promise(resolve => child.once('exit', resolve));
      child.kill('SIGTERM');
      await Promise.race([exited, new Promise(resolve => setTimeout(resolve, 5000))]);
      if (child.exitCode === null) child.kill('SIGKILL');
      await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
    },
  };
}

/** Attach to the first page target of a CDP endpoint. */
export async function connectPage(port = process.env.CDP_PORT || 9224) {
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const ws = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', reject, { once: true });
  });
  let id = 0;
  const pending = new Map(), errors = [], listeners = new Set();
  ws.addEventListener('message', event => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') {
      const details = message.params.exceptionDetails;
      errors.push(details.exception?.description || details.text);
    }
    if (message.method) listeners.forEach(listener => listener(message));
    if (pending.has(message.id)) {
      const [resolve, reject] = pending.get(message.id);
      pending.delete(message.id);
      message.error ? reject(new Error(message.error.message)) : resolve(message.result);
    }
  });
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    pending.set(++id, [resolve, reject]);
    ws.send(JSON.stringify({ id, method, params }));
  });
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function evaluate(expression) {
    const result = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
    return result.result.value;
  }
  await call('Runtime.enable');
  await call('Page.enable');
  const page = {
    call, evaluate, pause, errors,
    on(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    async navigate(url, settle = 600) {
      const loaded = new Promise(resolve => {
        const off = page.on(message => { if (message.method === 'Page.loadEventFired') { off(); resolve(); } });
      });
      await call('Page.navigate', { url });
      await Promise.race([loaded, pause(15000)]);
      await pause(settle);
    },
    viewport(width, height, deviceScaleFactor = 1, mobile = false) {
      return call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile });
    },
    media(features = {}) {
      return call('Emulation.setEmulatedMedia', { features: Object.entries(features).map(([name, value]) => ({ name, value })) });
    },
    /** PNG bytes; `clip` is in CSS pixels. Written to `file` when given. */
    async screenshot(file, clip) {
      const shot = await call('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { scale: 1, ...clip } } : {}) });
      const data = Buffer.from(shot.data, 'base64');
      if (file) { await mkdir(path.dirname(file), { recursive: true }); await writeFile(file, data); }
      return data;
    },
    async rect(selector) {
      return evaluate(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height}})()`);
    },
    async mouse(type, x, y, extra = {}) {
      return call('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1, ...extra });
    },
    async click(selector) {
      await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({behavior:'instant',block:'center'})`);
      await pause(60);
      const r = await page.rect(selector);
      await page.mouse('mousePressed', r.x + r.width / 2, r.y + r.height / 2);
      await page.mouse('mouseReleased', r.x + r.width / 2, r.y + r.height / 2);
      await pause(80);
    },
    async key(type, key, extra = {}) {
      const codes = { Enter: 13, Escape: 27, ' ': 32, Tab: 9, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Home: 36, End: 35 };
      return call('Input.dispatchKeyEvent', {
        type, key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode: codes[key],
        ...(type === 'keyDown' && key === 'Enter' ? { text: '\r' } : {}),
        ...(type === 'keyDown' && key === ' ' ? { text: ' ' } : {}), ...extra,
      });
    },
    async press(key, extra) { await page.key('keyDown', key, extra); await page.key('keyUp', key, extra); await pause(40); },
    close() { ws.close(); },
  };
  return page;
}

/**
 * Minimal suite runner used by the active browser suites. A failing check saves
 * a screenshot into QA_DIR before rethrowing, so CI can retain what was on screen.
 */
export async function suite(name, body) {
  const dir = process.env.QA_DIR || path.join(os.tmpdir(), 'liquid-qa');
  await mkdir(dir, { recursive: true });
  const page = await connectPage();
  const origin = process.env.SITE_URL || 'http://localhost:4340';
  let passed = 0;
  const pass = label => { passed++; console.log(`✓ ${label}`); };
  const check = async (expression, label) => {
    const value = typeof expression === 'string' ? await page.evaluate(expression) : expression;
    if (!value) throw new Error(`✗ ${label}`);
    pass(label);
  };
  try {
    await page.media();
    await body({ page, origin, check, pass, dir, shot: (label, clip) => page.screenshot(path.join(dir, `${name}-${label}.png`), clip) });
    if (page.errors.length) throw new Error(`Browser exceptions:\n${page.errors.join('\n')}`);
    console.log(`✓ ${passed} ${name} checks passed; no browser exceptions`);
  } catch (error) {
    await page.screenshot(path.join(dir, `FAILED-${name}.png`)).catch(() => {});
    throw error;
  } finally {
    page.close();
  }
}
