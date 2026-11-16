/**
 * Shared plumbing for the real-engine drivers (Firefox, WebKitGTK). Nothing here
 * touches a developer's own browser profile: every launch gets a throwaway
 * directory and a teardown that removes it.
 */
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

/** WebDriver "normalised key values" (W3C WebDriver §17.4.2), by DOM key name. */
const KEY_CODES = {
  Unidentified: '', Cancel: '', Help: '', Backspace: '', Tab: '',
  Clear: '', Return: '', Enter: '', Shift: '', Control: '',
  Alt: '', Pause: '', Escape: '', Space: '', PageUp: '',
  PageDown: '', End: '', Home: '', ArrowLeft: '', ArrowUp: '',
  ArrowRight: '', ArrowDown: '', Insert: '', Delete: '',
  F1: '', F2: '', F3: '', F4: '', F5: '', F6: '',
  F7: '', F8: '', F9: '', F10: '', F11: '', F12: '',
  Meta: '',
};

/** Map a DOM `key` name ('Enter', 'ArrowDown', ' ', 'a') to the WebDriver key value. */
export function webdriverKey(name) {
  if (name === ' ') return ' '; // a literal space yields key ' ' / code 'Space' on both engines
  if (Object.hasOwn(KEY_CODES, name)) return KEY_CODES[name];
  if ([...name].length === 1) return name;
  throw new Error(`Unknown key name: ${JSON.stringify(name)}`);
}

export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Last-resort teardown: if the test process exits (or is interrupted) without
// calling close(), still kill every process group we started and delete every
// temp dir we made, so no stray browser/driver/compositor is ever left behind.
const liveGroups = new Set();
const liveDirs = new Set();
let hooked = false;
function hookExit() {
  if (hooked) return;
  hooked = true;
  process.on('exit', () => {
    for (const pid of liveGroups) { try { process.kill(-pid, 'SIGKILL'); } catch { /* gone */ } }
    for (const dir of liveDirs) { try { rmSync(dir, { recursive: true, force: true }); } catch { /* best effort */ } }
  });
  for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) {
    process.once(signal, () => process.exit(code));
  }
}

export async function makeTempDir(prefix) {
  hookExit();
  const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
  liveDirs.add(dir);
  return dir;
}

export async function removeDir(dir) {
  await rm(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }).catch(() => {});
  liveDirs.delete(dir);
}

/** Ask the OS for a currently free TCP port on loopback. */
export function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

/**
 * Spawn a child as the leader of its own process group so that teardown can
 * take down everything it forked (content processes, the browser a driver
 * launched, ...) and nothing else.
 */
export function spawnGroup(command, args, options = {}) {
  hookExit();
  const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'], ...options, detached: true });
  if (child.pid) liveGroups.add(child.pid);
  child.output = '';
  const collect = chunk => { child.output = (child.output + chunk).slice(-20000); };
  child.stdout?.on('data', collect);
  child.stderr?.on('data', collect);
  child.exited = new Promise(resolve => {
    child.once('exit', () => resolve());
    child.once('error', error => { child.spawnError = error; resolve(); });
  });
  return child;
}

function groupAlive(pid) {
  try { process.kill(-pid, 0); return true; } catch { return false; }
}

/** SIGTERM the whole process group, wait, then SIGKILL whatever is left. */
export async function killGroup(child, { grace = 4000 } = {}) {
  if (!child?.pid) return;
  const pid = child.pid;
  try { process.kill(-pid, 'SIGTERM'); } catch { /* already gone */ }
  const deadline = Date.now() + grace;
  while (groupAlive(pid) && Date.now() < deadline) await sleep(100);
  if (groupAlive(pid)) {
    try { process.kill(-pid, 'SIGKILL'); } catch { /* already gone */ }
    const hardDeadline = Date.now() + 2000;
    while (groupAlive(pid) && Date.now() < hardDeadline) await sleep(50);
  }
  liveGroups.delete(pid);
}

/** An error that makes `waitFor` give up at once instead of polling on. */
export function fatal(message) {
  return Object.assign(new Error(message), { fatal: true });
}

/** Register a file (e.g. a socket) to be deleted if the process exits without teardown. */
export function trackPath(file) { hookExit(); liveDirs.add(file); }
export function untrackPath(file) { liveDirs.delete(file); }

/** Poll `probe` until it returns a truthy value or the timeout passes. A `fatal()` error aborts. */
export async function waitFor(probe, { timeout = 15000, interval = 100, what = 'condition' } = {}) {
  const deadline = Date.now() + timeout;
  let lastError;
  for (;;) {
    try {
      const value = await probe();
      if (value) return value;
    } catch (error) {
      if (error?.fatal) throw error;
      lastError = error;
    }
    if (Date.now() > deadline) throw new Error(`Timed out waiting for ${what}${lastError ? `: ${lastError.message}` : ''}`);
    await sleep(interval);
  }
}

/** Strip trailing semicolons/whitespace so an expression can be embedded in `(...)`. */
export function asExpression(source) {
  return String(source).trim().replace(/;+\s*$/, '');
}

/**
 * Wrap an expression so the page awaits it and hands back JSON text. Going
 * through JSON.stringify in the page gives both engines identical semantics
 * (key order kept, undefined/NaN → null, Dates → ISO strings) instead of each
 * protocol's own serialisation. Decode the result with `fromJsonText`.
 */
export function jsonExpression(source) {
  return `Promise.resolve((${asExpression(source)})).then(value => { const text = JSON.stringify(value); return text === undefined ? 'null' : text; })`;
}
export function fromJsonText(text) {
  return typeof text === 'string' ? JSON.parse(text) : null;
}

/** Page-side expression: resolves once the document has loaded and painted a frame. */
export const SETTLED = `new Promise(done => {
  const painted = () => requestAnimationFrame(() => requestAnimationFrame(() => done(true)));
  if (document.readyState === 'complete') painted();
  else addEventListener('load', painted, { once: true });
})`;

/**
 * Page-side snippet (an expression taking a selector literal) that scrolls the
 * element into view if needed and returns its viewport-space centre.
 */
export function centreExpression(selector) {
  return `(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return null;
    let r = el.getBoundingClientRect();
    if (r.top < 0 || r.left < 0 || r.bottom > innerHeight || r.right > innerWidth) {
      el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
      r = el.getBoundingClientRect();
    }
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), width: r.width, height: r.height };
  })()`;
}
