/**
 * Real WebKit, via WebKitGTK (the GTK port — this is NOT Safari), driven by the
 * system WebKitWebDriver over classic W3C WebDriver HTTP.
 *
 * The browser is `webkit-host.js`, a one-window GJS wrapper around a default
 * WebKitWebView (see that file for why Epiphany is not used). To keep windows
 * off the developer's desktop it is shown on a private headless compositor
 * (`mutter --headless` on its own D-Bus session); only if that cannot start does
 * it fall back to a visible window on the real display (`page.headless` says
 * which happened). All XDG/TMP dirs point at a throwaway directory.
 */
import { existsSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  centreExpression, fatal, freePort, fromJsonText, jsonExpression, killGroup, makeTempDir, removeDir, SETTLED, sleep, spawnGroup,
  trackPath, untrackPath, waitFor, webdriverKey,
} from './shared.mjs';

const HOST_SCRIPT = fileURLToPath(new URL('./webkit-host.js', import.meta.url));
const DRIVER_CANDIDATES = [process.env.WEBKIT_DRIVER_BIN, '/usr/bin/WebKitWebDriver', '/usr/local/bin/WebKitWebDriver'];
const GJS_CANDIDATES = [process.env.GJS_BIN, '/usr/bin/gjs', '/usr/local/bin/gjs'];
const MUTTER_CANDIDATES = [process.env.MUTTER_BIN, '/usr/bin/mutter'];
const DBUS_RUN_CANDIDATES = ['/usr/bin/dbus-run-session'];
const find = candidates => candidates.find(candidate => candidate && existsSync(candidate));

/** Start a private headless Wayland compositor; resolves to null if it cannot run. */
async function startCompositor(runtimeDir) {
  const mutter = find(MUTTER_CANDIDATES);
  if (!mutter || !runtimeDir || process.env.LIQUID_WEBKIT_VISIBLE === '1') return null;
  const display = `liquid-wl-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
  const args = [mutter, '--headless', '--virtual-monitor', '2560x1600', '--wayland-display', display, '--no-x11'];
  // A private session bus keeps this mutter from talking to the real desktop shell's services.
  const dbusRun = find(DBUS_RUN_CANDIDATES);
  if (dbusRun) args.unshift(dbusRun, '--');
  const child = spawnGroup(args[0], args.slice(1), { env: { ...process.env, GIO_USE_VFS: 'local' } });
  const socket = path.join(runtimeDir, display);
  trackPath(socket);
  trackPath(`${socket}.lock`);
  try {
    await waitFor(() => {
      if (child.spawnError || child.exitCode !== null) throw fatal(`mutter exited early: ${child.output}`);
      return existsSync(socket) && /Using Wayland display name/.test(child.output);
    }, { timeout: 15000, what: 'headless compositor' });
    return { child, display, socket };
  } catch {
    await stopCompositor({ child, socket });
    return null;
  }
}

async function stopCompositor({ child, socket }) {
  await killGroup(child);
  for (const file of [socket, `${socket}.lock`]) {
    await rm(file, { force: true }).catch(() => {});
    untrackPath(file);
  }
}

/**
 * Launch WebKitGTK and return a page driver.
 * @param {{width?:number, height?:number}} [options] initial viewport (default 1280x800)
 */
export async function launchWebKit({ width = 1280, height = 800 } = {}) {
  const driverBin = find(DRIVER_CANDIDATES);
  const gjs = find(GJS_CANDIDATES);
  if (!driverBin) throw new Error('WebKitWebDriver not found (install WebKitGTK, or set WEBKIT_DRIVER_BIN).');
  if (!gjs) throw new Error('gjs not found; it runs the WebKitGTK host window (set GJS_BIN).');

  const root = await makeTempDir('liquid-webkit-');
  let compositor = null, driver = null, sessionPath = null;
  let closed = false;

  async function teardown() {
    await killGroup(driver);
    if (compositor) await stopCompositor(compositor);
    await removeDir(root);
  }

  try {
    const dirs = Object.fromEntries(await Promise.all(['data', 'config', 'cache', 'tmp'].map(async name => {
      const dir = path.join(root, name);
      await mkdir(dir, { recursive: true });
      return [name, dir];
    })));

    compositor = await startCompositor(process.env.XDG_RUNTIME_DIR);
    if (!compositor && !process.env.WAYLAND_DISPLAY && !process.env.DISPLAY) {
      throw new Error('no headless compositor (mutter --headless) and no display to fall back to');
    }

    const env = {
      ...process.env,
      XDG_DATA_HOME: dirs.data, XDG_CONFIG_HOME: dirs.config, XDG_CACHE_HOME: dirs.cache, TMPDIR: dirs.tmp,
      GSETTINGS_BACKEND: 'memory', GIO_USE_VFS: 'local', GTK_A11Y: 'none', NO_AT_BRIDGE: '1',
      GTK_THEME: 'Adwaita:light', // content sees prefers-color-scheme: light regardless of the desktop theme
    };
    if (compositor) {
      env.WAYLAND_DISPLAY = compositor.display;
      env.GDK_BACKEND = 'wayland';
      delete env.DISPLAY;
    }

    const port = await freePort();
    const base = `http://127.0.0.1:${port}`;
    driver = spawnGroup(driverBin, [`--port=${port}`, '--host=127.0.0.1'], { env });

    async function http(method, url, body, timeout = 60000) {
      const response = await fetch(base + url, {
        method,
        headers: body === undefined ? undefined : { 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeout),
      });
      return (await response.json()).value;
    }
    /** A WebDriver command on the session; throws on a WebDriver error value. */
    async function command(method, suffix, body, timeout) {
      let value;
      try {
        value = await http(method, sessionPath + suffix, body, timeout);
      } catch (error) {
        throw new Error(`WebKitGTK ${method} ${suffix || '/'} failed: ${error.message}`);
      }
      if (value && typeof value === 'object' && typeof value.error === 'string') {
        throw new Error(`WebKitGTK ${method} ${suffix || '/'}: ${value.error}: ${value.message}`);
      }
      return value;
    }

    await waitFor(async () => {
      if (driver.spawnError) throw fatal(driver.spawnError.message);
      if (driver.exitCode !== null) throw fatal(`WebKitWebDriver exited early (${driver.exitCode}): ${driver.output.slice(-600)}`);
      return (await http('GET', '/status', undefined, 2000))?.ready;
    }, { timeout: 15000, what: 'WebKitWebDriver' });

    // The driver starts the host itself. A failed start is reported promptly and is
    // worth one more go; a hang (no reply) is not retried.
    let capabilities, lastError;
    for (let attempt = 0; attempt < 3 && !capabilities; attempt++) {
      let value;
      try {
        value = await http('POST', '/session', {
          capabilities: {
            alwaysMatch: {
              'webkitgtk:browserOptions': { binary: gjs, args: ['-m', HOST_SCRIPT, String(width), String(height)] },
            },
          },
        }, 30000);
      } catch (error) {
        lastError = `no reply from WebKitWebDriver (${error.message})`;
        break;
      }
      if (value?.sessionId) {
        sessionPath = `/session/${value.sessionId}`;
        capabilities = value.capabilities;
      } else {
        lastError = `${value?.error}: ${value?.message}`;
        await sleep(300);
      }
    }
    if (!capabilities) throw new Error(`WebKitWebDriver could not create a session (${lastError}). ${driver.output.slice(-600)}`);

    async function evaluate(expression) {
      return fromJsonText(await command('POST', '/execute/sync', { script: `return ${jsonExpression(expression)};`, args: [] }));
    }
    async function centre(selector) {
      const point = await evaluate(centreExpression(selector));
      if (!point) throw new Error(`No element matches ${selector}`);
      return point;
    }
    const pointer = actions => command('POST', '/actions', {
      actions: [{ type: 'pointer', id: 'mouse', parameters: { pointerType: 'mouse' }, actions }],
    });
    const keyboard = actions => command('POST', '/actions', { actions: [{ type: 'key', id: 'keyboard', actions }] });
    const size = () => evaluate('({ width: innerWidth, height: innerHeight, devicePixelRatio })');

    const userAgent = await evaluate('navigator.userAgent');
    const page = {
      name: 'WebKitGTK',
      engine: 'WebKit',
      version: `WebKitGTK ${capabilities.browserVersion}`,
      userAgent,
      /** false when no private compositor could start and a real window was shown. */
      headless: Boolean(compositor),
      async navigate(url) {
        await command('POST', '/url', { url }, 120000);
        // WebKitWebDriver can return while the document is still 'interactive'
        // (module scripts not yet run); hold until load, then one painted frame.
        await evaluate(SETTLED);
      },
      evaluate,
      async screenshot(filePath) {
        const data = await command('GET', '/screenshot');
        await writeFile(filePath, Buffer.from(data, 'base64'));
        return filePath;
      },
      /**
       * Resizes the host window; it has no chrome, so the viewport normally lands
       * exactly on the request. Returns the measured size, which is the truth.
       */
      async setViewport(w, h) {
        let actual = await size();
        let askWidth = w, askHeight = h;
        for (let attempt = 0; attempt < 3 && (actual.width !== w || actual.height !== h); attempt++) {
          await command('POST', '/window/rect', { width: askWidth, height: askHeight });
          const deadline = Date.now() + 1500;
          do {
            await sleep(50);
            actual = await size();
          } while ((actual.width !== w || actual.height !== h) && Date.now() < deadline);
          askWidth += w - actual.width;
          askHeight += h - actual.height;
        }
        return actual;
      },
      async click(selector) {
        const { x, y } = await centre(selector);
        await pointer([
          { type: 'pointerMove', x, y, origin: 'viewport', duration: 0 },
          { type: 'pointerDown', button: 0 },
          { type: 'pause', duration: 40 },
          { type: 'pointerUp', button: 0 },
        ]);
      },
      async pointerDown(selector) {
        const { x, y } = await centre(selector);
        await pointer([{ type: 'pointerMove', x, y, origin: 'viewport', duration: 0 }, { type: 'pointerDown', button: 0 }]);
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
        await http('DELETE', sessionPath, undefined, 1000).catch(() => {});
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
