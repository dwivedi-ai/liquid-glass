/**
 * Real Firefox (Gecko), driven headlessly over its built-in WebDriver BiDi
 * server. No geckodriver: Firefox is started with `--remote-debugging-port 0`
 * and a throwaway profile, and we speak BiDi over a WebSocket.
 */
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  centreExpression, fatal, fromJsonText, jsonExpression, killGroup, makeTempDir, removeDir, SETTLED, spawnGroup, waitFor, webdriverKey,
} from './shared.mjs';

const FIREFOX_CANDIDATES = [
  process.env.FIREFOX_BIN, '/usr/bin/firefox', '/usr/lib64/firefox/firefox', '/usr/lib/firefox/firefox',
  '/snap/bin/firefox', '/Applications/Firefox.app/Contents/MacOS/firefox',
];

// Keep a scratch profile quiet and deterministic: no first-run UI, no telemetry,
// no update checks, no background network chatter.
const PREFS = {
  'remote.active-protocols': 1, // WebDriver BiDi only
  'browser.shell.checkDefaultBrowser': false,
  'browser.startup.homepage_override.mstone': 'ignore',
  'browser.startup.page': 0,
  'browser.aboutwelcome.enabled': false,
  'browser.preonboarding.enabled': false,
  'termsofuse.bypassNotification': true,
  'datareporting.policy.dataSubmissionPolicyBypassNotification': true,
  'startup.homepage_welcome_url': 'about:blank',
  'startup.homepage_welcome_url.additional': '',
  'browser.uitour.enabled': false,
  'toolkit.startup.max_resumed_crashes': -1,
  'browser.newtabpage.enabled': false,
  'browser.tabs.warnOnClose': false,
  'browser.sessionstore.resume_from_crash': false,
  'datareporting.policy.dataSubmissionEnabled': false,
  'datareporting.healthreport.uploadEnabled': false,
  'toolkit.telemetry.enabled': false,
  'toolkit.telemetry.unified': false,
  'toolkit.telemetry.reportingpolicy.firstRun': false,
  'app.update.auto': false,
  'app.update.enabled': false,
  'app.normandy.enabled': false,
  'extensions.update.enabled': false,
  'extensions.getAddons.cache.enabled': false,
  'browser.safebrowsing.malware.enabled': false,
  'browser.safebrowsing.phishing.enabled': false,
  'browser.safebrowsing.downloads.enabled': false,
  'network.captive-portal-service.enabled': false,
  'network.connectivity-service.enabled': false,
  'media.autoplay.default': 0,
  'media.volume_scale': '0.0',
  'focusmanager.testmode': true, // headless windows are never OS-active; let focus work anyway
  'ui.primaryPointerCapabilities': 6, // fine + hover: headless has no pointer device, a desktop does
  'ui.allPointerCapabilities': 6,
  'ui.prefersReducedMotion': 0,
  'layout.css.prefers-color-scheme.content-override': 1, // light, whatever the desktop theme is
  'layout.css.devPixelsPerPx': '1.0',
  'gfx.color_management.mode': 0,
};

function findFirefox() {
  const found = FIREFOX_CANDIDATES.find(candidate => candidate && existsSync(candidate));
  if (!found) throw new Error('No Firefox binary found. Set FIREFOX_BIN to its path.');
  return found;
}

/**
 * Launch headless Firefox and return a page driver.
 * @param {{width?:number, height?:number}} [options] initial viewport (default 1280x800)
 */
export async function launchFirefox({ width = 1280, height = 800 } = {}) {
  const binary = findFirefox();
  const profile = await makeTempDir('liquid-firefox-');
  let child, ws;
  let closed = false;

  async function teardown() {
    try { ws?.close(); } catch { /* ignore */ }
    await killGroup(child);
    await removeDir(profile);
  }

  try {
    await writeFile(path.join(profile, 'user.js'),
      Object.entries(PREFS).map(([key, value]) => `user_pref(${JSON.stringify(key)}, ${JSON.stringify(value)});`).join('\n') + '\n');

    child = spawnGroup(binary, [
      '--headless', '--no-remote', '--new-instance', '--profile', profile,
      '--remote-debugging-port', '0', '--width', String(width), '--height', String(height), 'about:blank',
    ], {
      env: {
        ...process.env,
        MOZ_HEADLESS: '1', MOZ_HEADLESS_WIDTH: String(Math.max(width, 1600)), MOZ_HEADLESS_HEIGHT: String(Math.max(height, 1200)),
        MOZ_CRASHREPORTER_DISABLE: '1', MOZ_DISABLE_AUTO_SAFE_MODE: '1', MOZ_REMOTE_SETTINGS_DEVTOOLS: '1',
      },
    });

    const port = await waitFor(async () => {
      if (child.spawnError) throw fatal(child.spawnError.message);
      if (child.exitCode !== null) throw fatal(`Firefox exited early (${child.exitCode}). ${child.output.slice(-600)}`);
      const match = /WebDriver BiDi listening on ws:\/\/[^:\s]+:(\d+)/.exec(child.output);
      if (match) return Number(match[1]);
      const file = path.join(profile, 'WebDriverBiDiServer.json');
      if (existsSync(file)) {
        const info = JSON.parse(await readFile(file, 'utf8'));
        if (info.ws_port) return Number(info.ws_port);
      }
      return 0;
    }, { timeout: 45000, what: 'Firefox WebDriver BiDi port' });

    ws = new WebSocket(`ws://127.0.0.1:${port}/session`);
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true });
      ws.addEventListener('error', () => reject(new Error('Could not connect to Firefox WebDriver BiDi')), { once: true });
    });

    let nextId = 0;
    const pending = new Map();
    ws.addEventListener('message', event => {
      const message = JSON.parse(event.data);
      const waiter = pending.get(message.id);
      if (!waiter) return;
      pending.delete(message.id);
      if (message.type === 'error') waiter.reject(new Error(`BiDi ${waiter.method}: ${message.error}: ${message.message}`));
      else waiter.resolve(message.result);
    });
    ws.addEventListener('close', () => {
      for (const waiter of pending.values()) waiter.reject(new Error(`BiDi connection closed during ${waiter.method}`));
      pending.clear();
    });
    const send = (method, params = {}, timeout = 60000) => new Promise((resolve, reject) => {
      const id = ++nextId;
      const timer = setTimeout(() => { pending.delete(id); reject(new Error(`BiDi ${method} timed out`)); }, timeout);
      pending.set(id, {
        method,
        resolve: value => { clearTimeout(timer); resolve(value); },
        reject: error => { clearTimeout(timer); reject(error); },
      });
      ws.send(JSON.stringify({ id, method, params }));
    });

    const session = await send('session.new', { capabilities: { alwaysMatch: { unhandledPromptBehavior: { default: 'ignore' } } } });
    const tree = await send('browsingContext.getTree', { maxDepth: 0 });
    // The startup tab never gets real focus in headless mode (document.hasFocus() stays
    // false, so focus events and keyboard activation never fire). A tab created over
    // BiDi does, so drive a fresh one and drop the startup tab.
    const { context } = await send('browsingContext.create', { type: 'tab' });
    for (const stale of tree.contexts) await send('browsingContext.close', { context: stale.context }).catch(() => {});
    await send('browsingContext.activate', { context });

    async function evaluate(expression) {
      const result = await send('script.evaluate', {
        expression: jsonExpression(expression),
        target: { context },
        awaitPromise: true,
        resultOwnership: 'none',
      });
      if (result.type === 'exception') {
        throw new Error(`Firefox evaluate failed: ${result.exceptionDetails?.text || 'unknown exception'}`);
      }
      return fromJsonText(result.result?.value);
    }

    async function centre(selector) {
      const point = await evaluate(centreExpression(selector));
      if (!point) throw new Error(`No element matches ${selector}`);
      return point;
    }
    const pointer = actions => send('input.performActions', {
      context, actions: [{ type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' }, actions }],
    });
    const keyboard = actions => send('input.performActions', {
      context, actions: [{ type: 'key', id: 'keyboard', actions }],
    });

    const page = {
      name: 'Firefox',
      engine: 'Gecko',
      version: `Firefox ${session.capabilities.browserVersion}`,
      userAgent: session.capabilities.userAgent,
      headless: true,
      async navigate(url) {
        await send('browsingContext.navigate', { context, url, wait: 'complete' });
        await evaluate(SETTLED);
      },
      evaluate,
      async screenshot(filePath) {
        const { data } = await send('browsingContext.captureScreenshot', { context, origin: 'viewport', format: { type: 'image/png' } });
        await writeFile(filePath, Buffer.from(data, 'base64'));
        return filePath;
      },
      /** Exact: BiDi sets the layout viewport directly. Returns the measured size. */
      async setViewport(w, h) {
        await send('browsingContext.setViewport', { context, viewport: { width: w, height: h }, devicePixelRatio: 1 });
        return evaluate('({ width: innerWidth, height: innerHeight, devicePixelRatio })');
      },
      async click(selector) {
        const { x, y } = await centre(selector);
        await pointer([
          { type: 'pointerMove', x, y, origin: 'viewport' },
          { type: 'pointerDown', button: 0 },
          { type: 'pause', duration: 40 },
          { type: 'pointerUp', button: 0 },
        ]);
      },
      async pointerDown(selector) {
        const { x, y } = await centre(selector);
        await pointer([{ type: 'pointerMove', x, y, origin: 'viewport' }, { type: 'pointerDown', button: 0 }]);
      },
      async pointerUp() {
        await pointer([{ type: 'pointerUp', button: 0 }]);
      },
      async key(name) {
        const value = webdriverKey(name);
        await keyboard([{ type: 'keyDown', value }, { type: 'pause', duration: 20 }, { type: 'keyUp', value }]);
      },
      async keyDown(name) { await keyboard([{ type: 'keyDown', value: webdriverKey(name) }]); },
      async keyUp(name) { await keyboard([{ type: 'keyUp', value: webdriverKey(name) }]); },
      async close() {
        if (closed) return;
        closed = true;
        await Promise.race([send('browser.close', {}, 3000).catch(() => {}), child.exited]);
        await teardown();
      },
    };
    await page.setViewport(width, height);
    return page;
  } catch (error) {
    closed = true;
    await teardown();
    throw error;
  }
}
