/** Optional HTML-in-Canvas adapter for an explicitly owned decorative subtree.
 * Reparenting is not an adapter for arbitrary interactive application content. */
import { clamp, luminance } from './optics.js';
export function supportsDOMBackdrop() {
  if (typeof document === 'undefined') return false;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('content', 'drawable');
  return (
    canvas.content === 'drawable' &&
    typeof CanvasRenderingContext2D.prototype.drawElementImage === 'function'
  );
}
export function createDOMBackdrop(element, { onUpdate = () => {}, background = '#f1f2f5' } = {}) {
  if (!supportsDOMBackdrop()) return null;
  const parent = element.parentElement,
    anchor = document.createComment('liquid backdrop'),
    canvas = document.createElement('canvas');
  canvas.setAttribute('content', 'drawable');
  canvas.className = 'lg-dom-backdrop';
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;';
  const originalDrawable = element.getAttribute('drawable'),
    hadStyle = element.hasAttribute('style'),
    originalSize = ['width', 'height'].map((property) => ({
      property,
      value: element.style.getPropertyValue(property),
      priority: element.style.getPropertyPriority(property),
    }));
  element.before(anchor);
  element.before(canvas);
  canvas.append(element);
  element.setAttribute('drawable', '');
  const ctx = canvas.getContext('2d'),
    small = document.createElement('canvas');
  small.width = 80;
  small.height = 48;
  const sampleContext = small.getContext('2d', { willReadFrequently: true });
  let pixels = null,
    destroyed = false,
    visible = true,
    error = null,
    resize = null,
    intersection = null;
  function restore() {
    if (destroyed) return;
    destroyed = true;
    pixels = null;
    resize?.disconnect();
    intersection?.disconnect();
    canvas.removeEventListener('paint', paint);
    if (anchor.parentNode) anchor.replaceWith(element);
    else if (canvas.parentNode) canvas.before(element);
    else parent.append(element);
    if (originalDrawable === null) element.removeAttribute('drawable');
    else element.setAttribute('drawable', originalDrawable);
    for (const { property, value, priority } of originalSize) {
      if (value) element.style.setProperty(property, value, priority);
      else element.style.removeProperty(property);
    }
    // We own dimensions, not the host's other inline style declarations.
    if (!hadStyle && element.style.length === 0) element.removeAttribute('style');
    canvas.remove();
  }
  function fail(e) {
    error = e;
    restore();
  }
  function requestPaint() {
    if (destroyed) return;
    try {
      canvas.requestPaint?.();
    } catch (e) {
      fail(e);
      onUpdate();
    }
  }
  function paint() {
    if (destroyed || !visible) return;
    try {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      ctx.reset();
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.scale(canvas.width / canvas.clientWidth, canvas.height / canvas.clientHeight);
      ctx.drawElementImage(element, 0, 0, canvas.clientWidth, canvas.clientHeight);
      sampleContext.clearRect(0, 0, 80, 48);
      sampleContext.drawImage(canvas, 0, 0, 80, 48);
      pixels = sampleContext.getImageData(0, 0, 80, 48).data;
      error = null;
    } catch (e) {
      // Tainted readback and rejected draws must never strand hidden content.
      fail(e);
    }
    onUpdate();
  }
  canvas.addEventListener('paint', paint);
  resize = new ResizeObserver(() => {
    if (destroyed) return;
    const r = parent.getBoundingClientRect(),
      dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    element.style.width = `${parent.clientWidth}px`;
    element.style.height = `${parent.clientHeight}px`;
    requestPaint();
  });
  resize.observe(parent);
  intersection = new IntersectionObserver(([entry]) => {
    if (destroyed) return;
    visible = entry.isIntersecting;
    if (visible) requestPaint();
  });
  intersection.observe(canvas);
  function sample(rect) {
    if (!pixels) return null;
    const b = canvas.getBoundingClientRect();
    if (rect.right < b.left || rect.left > b.right || rect.bottom < b.top || rect.top > b.bottom)
      return null;
    const left = Math.floor(clamp((rect.left - b.left) / b.width) * 79),
      right = Math.ceil(clamp((rect.right - b.left) / b.width) * 79);
    const top = Math.floor(clamp((rect.top - b.top) / b.height) * 47),
      bottom = Math.ceil(clamp((rect.bottom - b.top) / b.height) * 47);
    let r = 0,
      g = 0,
      blue = 0,
      n = 0,
      total = 0,
      squared = 0;
    for (let y = top; y <= bottom; y++)
      for (let x = left; x <= right; x++) {
        const i = (y * 80 + x) * 4,
          values = [pixels[i], pixels[i + 1], pixels[i + 2]],
          l = luminance(values);
        r += values[0];
        g += values[1];
        blue += values[2];
        total += l;
        squared += l * l;
        n++;
      }
    const mean = total / n;
    return {
      luminance: mean,
      density: clamp(Math.sqrt(Math.max(0, squared / n - mean * mean)) * 4),
      color: [r / n, g / n, blue / n],
    };
  }
  return {
    canvas,
    sample,
    get ready() {
      return !!pixels;
    },
    get error() {
      return error;
    },
    refresh() {
      requestPaint();
    },
    destroy() {
      restore();
    },
  };
}
