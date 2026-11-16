#!/usr/bin/env node
/**
 * Compare deliberately matched captures, without silently aligning or resizing.
 * Optical, silhouette, and temporal errors are separate: a small whole-image
 * error can conceal a poor rim, and opaque screenshots cannot expose alpha.
 * See docs/research/RENDERING-PARITY.md for the fixture and capture contract.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path';
import { PNG } from 'pngjs';

const help = `Usage: node scripts/compare-reference.mjs fixture.json [--out report.json] [--diff-dir directory]
Exit codes: 0 measured / declared tolerances met; 1 tolerance exceeded;
2 incomplete captures or invalid input. No result establishes universal iOS parity.`;
const argv = process.argv.slice(2);
if (!argv.length || argv.includes('--help')) {
  console.log(help);
  process.exit(argv.includes('--help') ? 0 : 2);
}
const fixturePath = resolve(argv.shift());
const options = {};
for (let i = 0; i < argv.length; i += 2) {
  if (!['--out', '--diff-dir'].includes(argv[i]) || !argv[i + 1]) {
    console.error(help);
    process.exit(2);
  }
  options[argv[i].slice(2)] = resolve(argv[i + 1]);
}
const base = dirname(fixturePath);
const linear = Array.from({ length: 256 }, (_, n) => {
  const s = n / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
});
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const dims = (a, b, label) => assert(a.width === b.width && a.height === b.height,
  `${label}: dimensions ${a.width}×${a.height} versus ${b.width}×${b.height}; resampling is forbidden.`);
const cache = new Map();
async function png(path) {
  assert(typeof path === 'string' && path.length, 'PNG path must be a nonempty string.');
  const absolute = resolve(base, path);
  if (!cache.has(absolute)) {
    cache.set(absolute, readFile(absolute).then(bytes => {
      // pngjs normalizes pixels to 8-bit RGBA; reject high-depth captures instead
      // of quietly losing precision and misrepresenting measurement fidelity.
      assert(bytes.readUInt8(24) === 8, `${path}: use an explicitly converted 8-bit sRGB PNG.`);
      const decoded = PNG.sync.read(bytes);
      assert(!decoded.gamma || Math.abs(decoded.gamma - 0.45455) < 0.015,
        `${path}: PNG gamma conflicts with the required sRGB encoding.`);
      return decoded;
    }));
  }
  return cache.get(absolute);
}
async function channel(spec, expected, label, allowEmpty = false) {
  assert(spec && typeof spec === 'object' && ['alpha', 'luminance'].includes(spec.channel),
    `${label}: declare { path, channel: "alpha" | "luminance" }.`);
  const image = await png(spec.path);
  dims(image, expected, label);
  const values = new Float32Array(image.width * image.height);
  for (let p = 0; p < values.length; p++) {
    const i = p * 4;
    values[p] = spec.channel === 'alpha' ? image.data[i + 3] / 255 :
      (0.2126 * image.data[i] + 0.7152 * image.data[i + 1] + 0.0722 * image.data[i + 2]) / 255;
  }
  assert(allowEmpty || values.some(value => value > 0), `${label}: empty mask.`);
  return values;
}
function colorError(reference, candidate, weights = null, previous = null) {
  let weight = 0, squared = 0, absolute = 0, alphaAbsolute = 0;
  let largest = 0;
  for (let p = 0; p < reference.width * reference.height; p++) {
    const w = weights ? weights[p] : 1;
    if (!w) continue;
    const i = p * 4, ra = reference.data[i + 3] / 255, ca = candidate.data[i + 3] / 255;
    weight += w;
    alphaAbsolute += w * Math.abs(ra - ca);
    for (let c = 0; c < 3; c++) {
      let d = linear[candidate.data[i + c]] * ca - linear[reference.data[i + c]] * ra;
      if (previous) {
        const pra = previous.reference.data[i + 3] / 255;
        const pca = previous.candidate.data[i + 3] / 255;
        d -= linear[previous.candidate.data[i + c]] * pca - linear[previous.reference.data[i + c]] * pra;
      }
      squared += w * d * d;
      absolute += w * Math.abs(d);
      largest = Math.max(largest, Math.abs(d));
    }
  }
  assert(weight > 0, 'Region has no weighted pixels.');
  return {
    weightedPixels: weight,
    linearRmse: Math.sqrt(squared / (weight * 3)),
    linearMae: absolute / (weight * 3),
    maximumChannelError: largest,
    ...(previous ? {} : { alphaMae: alphaAbsolute / weight }),
  };
}
function silhouette(values, width, height) {
  const binary = Uint8Array.from(values, value => value >= 0.5 ? 1 : 0);
  const edge = new Uint8Array(binary.length);
  let area = 0, sumX = 0, sumY = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = y * width + x;
    if (!binary[p]) continue;
    area++; sumX += x + 0.5; sumY += y + 0.5;
    if (!x || !y || x === width - 1 || y === height - 1 ||
        !binary[p - 1] || !binary[p + 1] || !binary[p - width] || !binary[p + width]) edge[p] = 1;
  }
  return { binary, edge, area, centroid: area ? { x: sumX / area, y: sumY / area } : null };
}
function distanceField(edge, width, height) {
  // Two-pass 8-neighbor chamfer distance, an explicit approximation of Euclidean
  // distance. This is NOT Hausdorff distance, a signed distance field, or SSIM.
  const d = Float32Array.from(edge, value => value ? 0 : Infinity);
  const diagonal = Math.SQRT2;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = y * width + x;
    if (x) d[p] = Math.min(d[p], d[p - 1] + 1);
    if (y) d[p] = Math.min(d[p], d[p - width] + 1);
    if (x && y) d[p] = Math.min(d[p], d[p - width - 1] + diagonal);
    if (x + 1 < width && y) d[p] = Math.min(d[p], d[p - width + 1] + diagonal);
  }
  for (let y = height - 1; y >= 0; y--) for (let x = width - 1; x >= 0; x--) {
    const p = y * width + x;
    if (x + 1 < width) d[p] = Math.min(d[p], d[p + 1] + 1);
    if (y + 1 < height) d[p] = Math.min(d[p], d[p + width] + 1);
    if (x + 1 < width && y + 1 < height) d[p] = Math.min(d[p], d[p + width + 1] + diagonal);
    if (x && y + 1 < height) d[p] = Math.min(d[p], d[p + width - 1] + diagonal);
  }
  return d;
}
function alphaError(reference, candidate, width, height) {
  const a = silhouette(reference, width, height), b = silhouette(candidate, width, height);
  const ad = distanceField(a.edge, width, height), bd = distanceField(b.edge, width, height);
  let intersection = 0, union = 0, alphaMae = 0, edgeDistance = 0, edgeCount = 0;
  for (let p = 0; p < reference.length; p++) {
    intersection += a.binary[p] && b.binary[p] ? 1 : 0;
    union += a.binary[p] || b.binary[p] ? 1 : 0;
    alphaMae += Math.abs(reference[p] - candidate[p]);
    if (a.edge[p]) { edgeDistance += bd[p]; edgeCount++; }
    if (b.edge[p]) { edgeDistance += ad[p]; edgeCount++; }
  }
  return {
    alphaMae: alphaMae / reference.length,
    intersectionOverUnion: union ? intersection / union : 1,
    iouError: union ? 1 - intersection / union : 0,
    symmetricChamfer8Px: a.area && b.area ? edgeDistance / edgeCount : !a.area && !b.area ? 0 : null,
    relativeAreaError: a.area ? Math.abs(b.area - a.area) / a.area : b.area ? null : 0,
    absoluteAreaErrorPx: Math.abs(b.area - a.area),
    centroidErrorPx: a.centroid && b.centroid ? Math.hypot(b.centroid.x - a.centroid.x, b.centroid.y - a.centroid.y) : null,
    reference: { areaPx: a.area, centroidPx: a.centroid },
    candidate: { areaPx: b.area, centroidPx: b.centroid },
  };
}
async function difference(reference, candidate, path) {
  const result = new PNG({ width: reference.width, height: reference.height });
  for (let i = 0; i < result.data.length; i += 4) {
    for (let c = 0; c < 3; c++) result.data[i + c] = Math.min(255,
      4 * Math.abs(candidate.data[i + c] * candidate.data[i + 3] / 255 -
        reference.data[i + c] * reference.data[i + 3] / 255));
    result.data[i + 3] = 255;
  }
  await writeFile(path, PNG.sync.write(result));
}

try {
  const fixture = JSON.parse(await readFile(fixturePath, 'utf8'));
  assert(fixture.version === 1, 'Expected fixture version 1.');
  assert(typeof fixture.id === 'string' && fixture.id.length, 'Fixture needs an id.');
  assert(Array.isArray(fixture.frames) && fixture.frames.length, 'Fixture needs at least one frame.');
  assert(['native-ios', 'apple-published', 'web-baseline', 'none'].includes(fixture.reference?.kind),
    'Declare reference.kind: native-ios, apple-published, web-baseline, or none.');
  for (const kind of ['reference', 'candidate']) {
    assert(fixture[kind]?.colorSpace === 'srgb', `${kind}.colorSpace must be srgb; convert captures explicitly.`);
  }
  const result = {
    version: 1, fixture: fixture.id, capturedMetadata: { reference: fixture.reference, candidate: fixture.candidate },
    nativeReferenceAvailable: false, universalParityEstablished: false,
    comparisonStatus: 'measurements-only',
    limitations: [
      'Only the declared fixtures are compared; results do not establish universal iOS parity.',
      'Linear sRGB premultiplied color errors and approximate boundary distances are not perceptual equivalence scores.',
      'Capture provenance, color conversion, alignment, and native alpha extraction must be independently verified.',
    ],
    missing: [], frames: {}, motion: { pairs: [] }, thresholds: [],
  };
  if (fixture.reference.kind === 'native-ios') {
    for (const key of ['osBuild', 'device', 'captureMethod', 'source']) {
      if (!fixture.reference[key]) result.missing.push(`Native capture provenance: reference.${key}`);
    }
  } else {
    result.limitations.push('No native iOS reference: this run cannot measure native iOS parity.');
  }
  if (!fixture.regions?.rim || !fixture.regions?.center) {
    result.missing.push('Separate rim and center masks are required for an optically complete comparison.');
  }
  if (options['diff-dir']) await mkdir(options['diff-dir'], { recursive: true });
  let previous = null, completeReferences = 0, lastTime = -1;
  const ids = new Set();
  for (const frame of fixture.frames) {
    assert(typeof frame.id === 'string' && /^[a-zA-Z0-9_-]+$/.test(frame.id) && !ids.has(frame.id),
      'Frame ids must be unique letters, digits, underscores, or hyphens.');
    ids.add(frame.id);
    assert(Number.isFinite(frame.timeMs) && frame.timeMs >= 0, `${frame.id}: timeMs must be nonnegative.`);
    assert(frame.timeMs > lastTime, 'Frame times must strictly increase.');
    lastTime = frame.timeMs;
    const candidate = await png(frame.candidate);
    const output = result.frames[frame.id] = { timeMs: frame.timeMs, width: candidate.width, height: candidate.height };
    if (!frame.reference) {
      output.status = 'missing-reference';
      result.missing.push(`${frame.id}: reference capture missing; candidate-only images cannot measure parity.`);
      previous = null;
      continue;
    }
    const reference = await png(frame.reference);
    dims(reference, candidate, frame.id);
    completeReferences++;
    output.color = { whole: colorError(reference, candidate) };
    const masks = {};
    for (const [name, spec] of Object.entries(fixture.regions || {})) {
      assert(name !== 'whole', 'The region name whole is reserved.');
      masks[name] = await channel(spec, reference, `Region ${name}`);
      output.color[name] = colorError(reference, candidate, masks[name]);
    }
    if (frame.referenceAlpha && frame.candidateAlpha) {
      output.silhouette = alphaError(
        await channel(frame.referenceAlpha, reference, `${frame.id} referenceAlpha`, true),
        await channel(frame.candidateAlpha, candidate, `${frame.id} candidateAlpha`, true), reference.width, reference.height);
    } else {
      output.silhouette = null;
      result.missing.push(`${frame.id}: isolated referenceAlpha and candidateAlpha missing; opaque screenshot alpha is not a glass silhouette.`);
    }
    if (previous) {
      dims(previous.reference, reference, 'Motion frames');
      const pair = { from: previous.id, to: frame.id, deltaMs: frame.timeMs - previous.timeMs, color: {} };
      for (const name of ['whole', ...Object.keys(masks)]) {
        const error = colorError(reference, candidate, masks[name], previous);
        pair.color[name] = { linearDeltaRmse: error.linearRmse, linearDeltaMae: error.linearMae };
      }
      if (previous.silhouette?.reference.centroidPx && previous.silhouette?.candidate.centroidPx &&
          output.silhouette?.reference.centroidPx && output.silhouette?.candidate.centroidPx) {
        const dt = pair.deltaMs / 1000;
        const velocity = kind => ({
          x: (output.silhouette[kind].centroidPx.x - previous.silhouette[kind].centroidPx.x) / dt,
          y: (output.silhouette[kind].centroidPx.y - previous.silhouette[kind].centroidPx.y) / dt,
        });
        const a = velocity('reference'), b = velocity('candidate');
        pair.centroidVelocityErrorPxPerSecond = Math.hypot(b.x - a.x, b.y - a.y);
      }
      result.motion.pairs.push(pair);
    }
    if (options['diff-dir']) await difference(reference, candidate, join(options['diff-dir'], `${frame.id}-difference-x4.png`));
    previous = { id: frame.id, timeMs: frame.timeMs, reference, candidate, silhouette: output.silhouette };
    output.status = 'measured';
  }
  result.nativeReferenceAvailable = fixture.reference.kind === 'native-ios' && completeReferences === fixture.frames.length &&
    !result.missing.some(message => message.startsWith('Native capture provenance:'));
  if (!result.motion.pairs.length) result.limitations.push('No motion comparison: supply at least two time-aligned frames.');
  for (const [path, maximum] of Object.entries(fixture.maximumErrors || {})) {
    assert(Number.isFinite(maximum) && maximum >= 0, `${path}: tolerance must be nonnegative.`);
    const value = path.split('.').reduce((object, key) => object?.[key], result);
    assert(Number.isFinite(value), `${path}: threshold does not resolve to a measured numeric metric.`);
    assert(!path.endsWith('intersectionOverUnion'), 'Use silhouette.iouError for an upper error bound.');
    result.thresholds.push({ metric: path, maximum, measured: value, passed: value <= maximum });
  }
  const failed = result.thresholds.some(threshold => !threshold.passed);
  result.comparisonStatus = failed ? 'outside-declared-tolerances' : result.missing.length ? 'incomplete' :
    result.thresholds.length ? 'within-declared-tolerances' : 'measurements-only';
  const serialized = JSON.stringify(result, null, 2) + '\n';
  if (options.out) { await mkdir(dirname(options.out), { recursive: true }); await writeFile(options.out, serialized); }
  console.log(serialized);
  process.exitCode = failed ? 1 : result.missing.length ? 2 : 0;
} catch (error) {
  console.error(JSON.stringify({ comparisonStatus: 'invalid-input', error: error.message, universalParityEstablished: false }, null, 2));
  process.exitCode = 2;
}
