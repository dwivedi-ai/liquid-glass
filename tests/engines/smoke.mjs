/**
 * Self-test for the real-engine drivers: `node tests/engines/smoke.mjs [firefox|webkit ...]`.
 *
 * For each engine it launches the browser, loads the surface fixture and the
 * studies page from a private static server, exercises every driver method and
 * saves screenshots to QA_DIR (default test-results/engines).
 *
 * An engine that cannot be launched is reported as UNAVAILABLE — never as a
 * pass. The exit code is non-zero only when an engine that did launch then
 * misbehaved at the driver level.
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../../scripts/serve.mjs';
import { launchFirefox } from './firefox.mjs';
import { launchWebKit } from './webkit.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const out = path.resolve(process.env.QA_DIR || path.join(root, 'test-results/engines'));
const ENGINES = { firefox: launchFirefox, webkit: launchWebKit };
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(ENGINES);

function check(condition, message) {
  if (!condition) throw new Error(`driver check failed: ${message}`);
}

async function exercise(page, origin, slug) {
  const shot = name => page.screenshot(path.join(out, `${slug}-${name}.png`));
  console.log(`  version    ${page.version}${page.headless ? ' (headless)' : ' (VISIBLE WINDOW)'}`);
  console.log(`  userAgent  ${page.userAgent}`);

  await page.navigate(`${origin}/tests/fixtures/surface.html`);
  const small = await page.setViewport(900, 560);
  console.log(`  viewport   asked 900x560, got ${small.width}x${small.height} @${small.devicePixelRatio}x`);
  console.log(`  fixture    renderer=${await page.evaluate('window.surfaces.renderer')}`);
  await shot('surface');

  await page.navigate(`${origin}/site/`);
  const large = await page.setViewport(1440, 1000);
  console.log(`  viewport   asked 1440x1000, got ${large.width}x${large.height} @${large.devicePixelRatio}x`);
  const renderer = await page.evaluate('window.liquidStudies.surfaces.renderer');
  console.log(`  studies    renderer=${renderer}${renderer === 'css' ? '' : "  (UNEXPECTED: expected 'css')"}`);
  check((await page.evaluate('Promise.resolve({ a: [1, { b: undefined }], c: "x" })')).c === 'x', 'evaluate awaits promises and returns JSON');
  await shot('studies');

  const before = await page.evaluate('document.querySelector("#rotation-control").getAttribute("aria-pressed")');
  await page.click('#rotation-control');
  const after = await page.evaluate('document.querySelector("#rotation-control").getAttribute("aria-pressed")');
  check(before !== after, `click toggles #rotation-control (aria-pressed ${before} -> ${after})`);
  console.log(`  click      #rotation-control aria-pressed ${before} -> ${after}`);

  await page.key('Tab');
  const focused = await page.evaluate('document.activeElement.id');
  check(focused && focused !== 'rotation-control', `Tab moves focus (now on #${focused})`);
  await page.evaluate('(window.__keys = [], addEventListener("keydown", event => window.__keys.push([event.key, event.shiftKey, event.isTrusted]), true), true)');
  await page.key('Enter');
  await page.key('Escape');
  await page.keyDown('Shift');
  await page.key('ArrowDown');
  await page.keyUp('Shift');
  await page.key(' ');
  await page.key('Escape');
  const keys = await page.evaluate('window.__keys');
  check(JSON.stringify(keys) === JSON.stringify([['Enter', false, true], ['Escape', false, true], ['Shift', true, true], ['ArrowDown', true, true], [' ', false, true], ['Escape', false, true]]),
    `trusted key events arrive in order (${JSON.stringify(keys)})`);
  console.log(`  keys       Tab -> #${focused}; ${keys.map(([key]) => JSON.stringify(key)).join(' ')} all trusted`);

  await page.pointerDown('#bell-control');
  const held = await page.evaluate('document.querySelector("#bell-control").matches(":active")');
  await shot('pressed');
  await page.pointerUp();
  const released = await page.evaluate('document.querySelector("#bell-control").matches(":active")');
  check(held && !released, `pointer hold gives :active (held=${held}, released=${released})`);
  console.log(`  pointer    #bell-control :active while held=${held}, after release=${released}`);
}

await mkdir(out, { recursive: true });
const server = await startServer({ root, port: 0 });
let failed = false;
try {
  for (const slug of wanted) {
    const launch = ENGINES[slug];
    if (!launch) { console.log(`${slug}: UNAVAILABLE: unknown engine (known: ${Object.keys(ENGINES).join(', ')})`); continue; }
    let page;
    try {
      page = await launch();
    } catch (error) {
      console.log(`${slug}: UNAVAILABLE: ${String(error.message).split('\n')[0]}`);
      continue;
    }
    console.log(`${page.name}:`);
    try {
      await exercise(page, server.origin, slug);
      console.log(`  result     OK, screenshots in ${out}`);
    } catch (error) {
      failed = true;
      console.log(`  result     FAILED: ${error.message}`);
      await page.screenshot(path.join(out, `${slug}-failure.png`)).catch(() => {});
    } finally {
      await page.close().catch(error => { failed = true; console.log(`  close      FAILED: ${error.message}`); });
    }
  }
} finally {
  await server.close();
}
process.exitCode = failed ? 1 : 0;
