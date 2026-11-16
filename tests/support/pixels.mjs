/** Screenshot comparison helpers. Regions are in screenshot pixels. */
import { PNG } from 'pngjs';
export const decode = buffer => PNG.sync.read(buffer);
/** Share of pixels whose summed RGB difference exceeds `threshold`, and the mean channel delta. */
export function compare(a, b, { x, y, width, height }, threshold = 15) {
  let changed = 0, total = 0, sum = 0, max = 0;
  for (let row = y; row < y + height; row++) for (let column = x; column < x + width; column++) {
    const i = (row * a.width + column) * 4;
    let delta = 0;
    for (let c = 0; c < 3; c++) delta += Math.abs(a.data[i + c] - b.data[i + c]);
    if (delta > threshold) changed++;
    sum += delta; max = Math.max(max, delta); total++;
  }
  return { changed: changed / total, mean: sum / total / 3, max };
}
/** Mean RGB and per-channel range of a region. */
export function stats(image, { x, y, width, height }) {
  const mean = [0, 0, 0], low = [255, 255, 255], high = [0, 0, 0];
  for (let row = y; row < y + height; row++) for (let column = x; column < x + width; column++) {
    const i = (row * image.width + column) * 4;
    for (let c = 0; c < 3; c++) {
      const v = image.data[i + c];
      mean[c] += v; low[c] = Math.min(low[c], v); high[c] = Math.max(high[c], v);
    }
  }
  const count = width * height;
  return { mean: mean.map(v => v / count), range: Math.max(...high.map((v, c) => v - low[c])) };
}
/** WCAG relative luminance and contrast ratio for sRGB triples (0–255). */
export function luminance([r, g, b]) {
  const linear = v => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}
export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (hi + 0.05) / (lo + 0.05);
};
