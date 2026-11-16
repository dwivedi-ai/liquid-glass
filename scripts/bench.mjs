/**
 * Run tests/fixtures/bench.html in the owned scratch Chrome and print/save the
 * result. This measures THIS machine's desktop Chrome, optionally with CDP CPU
 * throttling and a phone-sized viewport. Throttled desktop numbers are not a
 * phone measurement: for a real device open the same page on the device.
 *
 *   node scripts/bench.mjs                      # desktop, 1440x900
 *   node scripts/bench.mjs --mobile --cpu=4     # 390x844 @3x, 4x CPU slowdown
 *   node scripts/bench.mjs --label=after --out=docs/perf
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { startServer } from '../server.mjs';
import { connectPage, launchChrome } from '../tests/support/harness.mjs';

const option = (name, fallback) => {
  const hit = process.argv.find(arg => arg === `--${name}` || arg.startsWith(`--${name}=`));
  return hit ? (hit.includes('=') ? hit.split('=')[1] : true) : fallback;
};
const mobile = option('mobile', false), cpu = Number(option('cpu', 1)), label = option('label', 'run');
const server = await startServer({ port: 0 });
const chrome = await launchChrome();
const page = await connectPage(chrome.port);
try {
  await page.viewport(mobile ? 390 : 1440, mobile ? 844 : 900, mobile ? 3 : 1, !!mobile);
  if (cpu > 1) await page.call('Emulation.setCPUThrottlingRate', { rate: cpu });
  await page.navigate(`${server.origin}/tests/fixtures/bench.html`);
  await page.call('HeapProfiler.collectGarbage');
  const heapBefore = (await page.call('Runtime.getHeapUsage')).usedSize;
  const results = await page.evaluate('runBench()');
  await page.call('HeapProfiler.collectGarbage');
  const heapAfter = (await page.call('Runtime.getHeapUsage')).usedSize;
  results.environment = { browser: (await chrome.version()).Browser, headless: true, cpuThrottle: cpu, mobileViewport: !!mobile,
    note: 'Desktop Chrome on the development machine. Not a phone measurement.' };
  results.heapMB = { before: +(heapBefore / 1048576).toFixed(2), afterAllScenariosAndGC: +(heapAfter / 1048576).toFixed(2) };
  console.log(`${results.environment.browser} · ${mobile ? 'mobile viewport' : 'desktop'} · CPU ×${cpu} · renderer ${results.renderer}`);
  console.table(results.scenarios.map(s => ({ surfaces: s.count, sizes: s.sizes, built: s.visible, 'mount ms': s.mountMs, 'ready ms': s.readyMs,
    'long tasks': s.longTasks, 'longest ms': s.longestTaskMs, 'scroll p95': s.scroll.p95, 'pointer p95': s.pointer.p95,
    'resize p50': s.resize.p50, 'resize p95': s.resize.p95, 'resize >33ms': s.resize.over33ms })));
  console.log('churn', results.churn, 'heap MB', results.heapMB);
  const out = option('out', null);
  if (out) {
    await mkdir(out, { recursive: true });
    const file = path.join(out, `${label}-${mobile ? 'mobile-viewport' : 'desktop'}-cpu${cpu}.json`);
    await writeFile(file, JSON.stringify(results, null, 1) + '\n');
    console.log(`saved ${file}`);
  }
  if (page.errors.length) throw new Error(page.errors.join('\n'));
} finally {
  page.close(); await chrome.close(); await server.close();
}
