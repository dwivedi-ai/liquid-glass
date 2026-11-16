/**
 * Browser test launcher. Owns everything it needs: a static server on a free
 * port, a scratch headless Chrome with a throwaway profile, and their teardown.
 *
 *   node tests/run.mjs                 # active suites (gating)
 *   node tests/run.mjs --legacy        # legacy createGlass suites, reported separately
 *   node tests/run.mjs --all           # both groups
 *   node tests/run.mjs studies chat    # named suites only
 *   node tests/run.mjs --dist studies  # serve dist/ instead of the sources. The export has no
 *                                      # tests/fixtures, so the studies suite passes its 56 page
 *                                      # checks and then stops at its two fixture pixel checks.
 *
 * Logs and screenshots go to QA_DIR (default ./test-results). A failed suite
 * leaves `FAILED-<suite>.png` there. Retired suites are listed as retired; they
 * are never run and never reported as passing.
 */
import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../scripts/serve.mjs';
import { connectPage, launchChrome } from './support/harness.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const SUITES = {
  // The createSurfaces renderer and the pages built on it. These gate CI.
  active: ['surface', 'studies', 'chat', 'morph', 'context', 'a11y'],
  // The older createGlass renderer that is still the package's root export.
  legacy: ['legacy-material', 'legacy-menu', 'legacy-range'],
  // Kept for history; their target page no longer exists (see tests/legacy/README.md).
  retired: ['legacy-landing'],
};
const FILES = {
  'legacy-material': 'legacy/material.browser.mjs',
  'legacy-menu': 'legacy/menu.browser.mjs',
  'legacy-range': 'legacy/range.browser.mjs',
  'legacy-landing': 'legacy/landing.browser.mjs',
};
const fileFor = name => path.join(here, FILES[name] || `${name}.browser.mjs`);

function runSuite(name, env, logDir) {
  return new Promise(resolve => {
    const started = Date.now();
    const log = createWriteStream(path.join(logDir, `${name}.log`));
    const child = spawn(process.execPath, [fileFor(name)], { env, stdio: ['ignore', 'pipe', 'pipe'] });
    let tail = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', chunk => {
      log.write(chunk); tail = (tail + chunk).slice(-4000);
      if (process.env.VERBOSE) process.stdout.write(chunk);
    });
    const timer = setTimeout(() => { tail += '\nTimed out after 5 minutes.'; child.kill('SIGKILL'); }, 300000);
    child.once('exit', code => {
      clearTimeout(timer); log.end();
      resolve({ name, ok: code === 0, seconds: (Date.now() - started) / 1000, tail });
    });
  });
}

async function main() {
  const args = process.argv.slice(2);
  const flags = new Set(args.filter(arg => arg.startsWith('--')));
  const named = args.filter(arg => !arg.startsWith('--'));
  const known = [...SUITES.active, ...SUITES.legacy];
  for (const name of named) {
    if (SUITES.retired.includes(name)) throw new Error(`${name} is retired: its target page was removed. See tests/legacy/README.md.`);
    if (!known.includes(name)) throw new Error(`Unknown suite "${name}". Known: ${known.join(', ')}`);
  }
  const selected = named.length ? named
    : flags.has('--all') ? known : flags.has('--legacy') ? SUITES.legacy : SUITES.active;
  const qa = path.resolve(process.env.QA_DIR || 'test-results');
  await rm(qa, { recursive: true, force: true });
  await mkdir(qa, { recursive: true });

  const server = await startServer({ root: flags.has('--dist') ? 'dist' : '.', port: 0 });
  let chrome;
  const results = [];
  try {
    chrome = await launchChrome();
    const version = await chrome.version();
    console.log(`Server ${server.origin} · ${version.Browser} · scratch profile · results in ${path.relative('.', qa) || '.'}`);
    for (const name of selected) {
      // Each suite starts from a blank page with default emulation.
      const page = await connectPage(chrome.port);
      await page.call('Emulation.clearDeviceMetricsOverride').catch(() => {});
      await page.media();
      await page.call('Page.navigate', { url: 'about:blank' });
      await page.pause(100);
      page.close();
      const result = await runSuite(name, {
        ...process.env, SITE_URL: server.origin, CDP_PORT: String(chrome.port), QA_DIR: qa,
      }, qa);
      results.push(result);
      const summary = result.tail.trim().split('\n').filter(Boolean).pop() || '';
      console.log(`${result.ok ? 'PASS' : 'FAIL'}  ${name.padEnd(16)} ${result.seconds.toFixed(1).padStart(5)}s  ${result.ok ? summary : ''}`);
      if (!result.ok) {
        console.log(result.tail.trim().split('\n').slice(-14).map(line => `      ${line}`).join('\n'));
        const failed = await connectPage(chrome.port).catch(() => null);
        if (failed) {
          await failed.screenshot(path.join(qa, `FAILED-${name}-final.png`)).catch(() => {});
          failed.close();
        }
      }
    }
  } finally {
    await chrome?.close();
    await server.close();
  }
  const failed = results.filter(result => !result.ok);
  console.log(`\n${results.length - failed.length}/${results.length} suites passed.`
    + (failed.length ? ` Failed: ${failed.map(result => result.name).join(', ')}.` : '')
    + ` Not run (retired): ${SUITES.retired.join(', ')}.`);
  process.exitCode = failed.length ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
