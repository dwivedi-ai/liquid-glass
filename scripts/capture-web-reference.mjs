/**
 * Capture the WEB side of the native comparison: every scene × specimen of
 * tests/native/web-fixture.html at device-like sizes, with JSON sidecars, a
 * timestamped frame sequence of the menu morph, and a manifest for
 * scripts/compare-reference.mjs in which every native reference is still
 * missing. Running the comparison on that manifest exits 2 ("incomplete"):
 * candidate-only images cannot measure parity, and nothing here invents the
 * native half.
 *
 *   node scripts/capture-web-reference.mjs [--out=tests/native/captures] [--device=ipad-landscape|iphone-portrait]
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { startServer } from '../server.mjs';
import { connectPage, launchChrome } from '../tests/support/harness.mjs';

const arg = (name, fallback) => process.argv.find(a => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
const DEVICES = {
  // Sizes in points, as the native fixture reports its safe-area viewport. Adjust
  // to the sidecar of the actual native capture before comparing pixels.
  'ipad-landscape': { width: 1024, height: 768, scale: 2 },
  'iphone-portrait': { width: 402, height: 874, scale: 3 },
};
const deviceName = arg('device', 'ipad-landscape'), device = DEVICES[deviceName];
if (!device) throw new Error(`Unknown device. Known: ${Object.keys(DEVICES).join(', ')}`);
const out = path.resolve(arg('out', 'tests/native/captures'), 'web', deviceName);
await mkdir(out, { recursive: true });
const server = await startServer({ port: 0 });
const chrome = await launchChrome();
const page = await connectPage(chrome.port);
const manifests = [];
try {
  await page.viewport(device.width, device.height, device.scale, true);
  for (const appearance of ['light', 'dark']) for (const scene of ['white', 'gray', 'black', 'denseText', 'split'])
    for (const specimen of ['toolbar', 'capsule', 'customMenu']) {
      const id = `${scene}-${specimen}-${appearance}`;
      await page.navigate(`${server.origin}/tests/native/web-fixture.html?scene=${scene}&specimen=${specimen}&appearance=${appearance}`, 350);
      await page.screenshot(path.join(out, `${id}.png`));
      await writeFile(path.join(out, `${id}.json`), JSON.stringify(await page.evaluate('fixture.describe()'), null, 1) + '\n');
      manifests.push({ id, frames: [{ id, timeMs: 0, candidate: `${id}.png`, reference: null }] });
      if (specimen !== 'customMenu') continue;
      // Motion: screencast frames carry presentation timestamps from the browser.
      const shots = [];
      const off = page.on(message => {
        if (message.method !== 'Page.screencastFrame') return;
        shots.push({ data: message.params.data, t: message.params.metadata.timestamp });
        page.call('Page.screencastFrameAck', { sessionId: message.params.sessionId }).catch(() => {});
      });
      await page.call('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
      await page.pause(120);
      const start = await page.evaluate('fixture.menu.open(), performance.timeOrigin + performance.now()');
      await page.pause(900);
      await page.call('Page.stopScreencast'); off();
      const sequence = [];
      for (const [index, shot] of shots.entries()) {
        const name = `${id}-open-${String(index).padStart(3, '0')}.png`;
        await writeFile(path.join(out, name), Buffer.from(shot.data, 'base64'));
        sequence.push({ file: name, elapsedMs: +((shot.t * 1000) - start).toFixed(1) });
      }
      await writeFile(path.join(out, `${id}-open.json`), JSON.stringify({
        note: 'elapsedMs is relative to the script that called open(); negative values precede it. Screencast frames are downscaled to CSS pixels and are for timing/shape, not single-pixel edge calibration.',
        frames: sequence, final: await page.evaluate('fixture.describe()') }, null, 1) + '\n');
      await page.screenshot(path.join(out, `${id}-open.png`));
      manifests.push({ id: `${id}-open-settled`, frames: [{ id: `${id}-open-settled`, timeMs: 0, candidate: `${id}-open.png`, reference: null }] });
      const moving = sequence.filter(frame => frame.elapsedMs >= 0);
      manifests.push({ id: `${id}-open-motion`, frames: moving.map((frame, index) => ({ id: `t${index}`, timeMs: frame.elapsedMs, candidate: frame.file, reference: null })) });
    }
  const browser = (await chrome.version()).Browser;
  await mkdir(path.join(out, 'manifests'), { recursive: true });
  for (const { id, frames } of manifests) {
    // One fixture per still or per motion sequence, as compare-reference.mjs expects.
    await writeFile(path.join(out, 'manifests', `${id}.json`), JSON.stringify({
      version: 1, id: `createSurfaces-${deviceName}-${id}`,
      reference: { kind: 'native-ios', colorSpace: 'srgb', osBuild: null, device: null, captureMethod: null, source: null,
        note: 'PENDING. No native capture exists. Fill these from the native sidecar; never estimate them.' },
      candidate: { kind: 'web', colorSpace: 'srgb', renderer: 'createSurfaces', browser, device: deviceName, ...device },
      frames: frames.map(frame => ({ ...frame, candidate: `../${frame.candidate}` })),
    }, null, 1) + '\n');
  }
  console.log(`${manifests.length} web fixtures captured in ${path.relative('.', out)}; every manifest lists its native reference as missing.`);
  if (page.errors.length) throw new Error(page.errors.join('\n'));
} finally { page.close(); await chrome.close(); await server.close(); }
