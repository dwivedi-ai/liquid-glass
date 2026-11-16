/** Liquid's material manager. One lifecycle owns all optics, observers and input
 * listeners. Native controls keep their semantics; only decorative layers are added. */
import { clamp, smoothstep, surfaceAt, appearanceFor, reflectedLight } from './optics.js';
import { MATERIAL_PROFILE as profile } from './profile.js';
// The active renderer is also reachable from the root entry. This is additive:
// createGlass and everything below keep their original behavior.
export { createSurfaces, SURFACE_PRESETS } from './surface.js';
export { luminance } from './optics.js';
export { Glass } from './material.js';
export { createDOMBackdrop, supportsDOMBackdrop } from './backdrop.js';
const NS = 'http://www.w3.org/2000/svg';
let serial = 0;
function svg(name, attributes = {}) {
  const node = document.createElementNS(NS, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}
const defaultSample = () => ({ luminance: 0.9, density: 0.2, color: [185, 194, 210] });
export function createGlass({
  root = document,
  renderer = 'auto',
  sampleBackdrop = defaultSample,
  clarity = 0.7,
} = {}) {
  const states = new Map(),
    abort = new AbortController(),
    signal = abort.signal;
  const media = {
    motion: matchMedia('(prefers-reduced-motion: reduce)'),
    transparency: matchMedia('(prefers-reduced-transparency: reduce)'),
    contrast: matchMedia('(prefers-contrast: more)'),
  };
  let preferences = {},
    frame = 0,
    refreshFrame = 0,
    destroyed = false,
    last = 0;
  // Parser support is not renderer support. Chromium is the verified enhanced
  // path; Safari/Firefox deliberately retain the CSS material.
  const refractive =
    renderer !== 'css' &&
    /(?:Chrome|Chromium)\//.test(navigator.userAgent) &&
    CSS.supports('backdrop-filter', 'url("#lg")');
  const definition = svg('svg', { 'aria-hidden': 'true', width: 0, height: 0, focusable: 'false' }),
    defs = svg('defs');
  definition.classList.add('lg-definitions');
  definition.append(defs);
  document.body.append(definition);
  const reduced = (key) => !!preferences[key] || media[key].matches;
  const ro = new ResizeObserver((entries) => {
    for (const { target, borderBoxSize } of entries) {
      const s = states.get(target);
      if (s) {
        const box = borderBoxSize?.[0];
        if (box) s.layoutSize = { width: box.inlineSize, height: box.blockSize };
        build(s);
      }
    }
  });
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const s = states.get(e.target);
        if (!s) continue;
        s.visible = e.isIntersecting;
        if (s.visible) {
          build(s);
          adapt(s);
          wake();
        }
      }
    },
    { rootMargin: '80px' },
  );

  function applyPreferences(s) {
    s.el.dataset.lgMotion = reduced('motion') ? 'reduce' : 'full';
    s.el.dataset.lgTransparency = reduced('transparency') ? 'reduce' : 'full';
    s.el.dataset.lgContrast = reduced('contrast') ? 'more' : 'normal';
    if (reduced('motion')) {
      s.tx = s.x = -0.45;
      s.ty = s.y = -0.65;
      s.energy = s.targetEnergy = 0;
      s.reveal = s.targetReveal = 1;
      s.el.removeAttribute('data-lg-pressed');
    }
    paint(s);
    updateFilter(s);
  }
  function applyOpticalState(s) {
    if (!s.filter || !s.curve) return;
    const values = s.curve.map((v, i) => (i / 4 + (v - i / 4) * s.reveal).toFixed(5)).join(' ');
    s.transfer.forEach((n) => n.setAttribute('tableValues', values));
    s.blur.setAttribute('stdDeviation', (s.scatter * s.reveal).toFixed(3));
    s.displace.setAttribute('scale', s.maxOffset * 2 * s.reveal);
    s.sharpDisplace?.setAttribute('scale', s.maxOffset * 2 * s.reveal);
    // Switch foreground polarity at a protected midtone, not at the instant
    // the backdrop sampler changes its mind. Material tone continues smoothly.
    s.el.dataset.lgAppearance = s.variant === 'clear' || s.curve[2] < 0.47 ? 'dark' : 'light';
  }
  function updateFilter(s) {
    const clear = s.variant === 'clear',
      dark = s.appearance === 'dark';
    const amount = clamp(s.options.clarity ?? clarity),
      density = s.density || 0;
    const protection = (1 - amount) ** 2;
    const detail = density ** 2;
    const scatter = s.large
      ? profile.large.scatter * (0.25 + protection * 6) + detail * 2.5
      : profile.small.scatter + protection * 10 + detail * 4;
    // Regular controls constrain contrast even when the host cannot measure
    // text density. Lensing stays at the shoulder; diffusion protects the body.
    const requestedFloor = dark
      ? 0.075 + protection * 0.025
      : s.large
        ? 0.04 + protection * 0.55 + detail * 0.55
        : 0.66 + protection * 0.25 + detail * 0.08;
    const ceiling = dark
      ? s.large
        ? 0.48 - detail * 0.08
        : 0.28 - protection * 0.12 - detail * 0.06
      : 0.99;
    // Dense scenes and maximum protection can otherwise reverse the tone map.
    // Retain a positive transmission range in both the SVG and CSS renderers.
    const floor = clamp(requestedFloor, 0, ceiling - 0.02);
    if (!s.filter) {
      if (!clear) {
        // A neutral fill reproduces the same linear tone range in the CSS
        // fallback: output = floor + (ceiling - floor) * backdrop.
        const alpha = 1 - ceiling + floor;
        const fill = Math.round(clamp(floor / alpha) * 255);
        s.el.style.setProperty('--lg-fill', `${fill} ${fill} ${fill}`);
        s.el.style.setProperty('--lg-fill-alpha', String(alpha));
        s.el.style.setProperty('--lg-blur', `${scatter}px`);
      }
      return;
    }
    s.targetCurve = [0, 0.25, 0.5, 0.75, 1].map((v) => (clear ? v : floor + (ceiling - floor) * v));
    s.targetScatter = clear ? 0.35 : scatter;
    if (!s.curve || reduced('motion')) {
      s.curve = [...s.targetCurve];
      s.scatter = s.targetScatter;
      applyOpticalState(s);
    } else {
      applyOpticalState(s);
      wake();
    }
  }
  function adapt(s) {
    if (!s.visible) return;
    const sample = sampleBackdrop(s.el.getBoundingClientRect(), s.el) || defaultSample();
    s.appearance =
      s.variant === 'clear'
        ? 'dark'
        : appearanceFor(
            sample,
            s.appearance,
            s.large,
            s.options.preferredAppearance || s.options.appearance || 'light',
          );
    if (!s.filter) s.el.dataset.lgAppearance = s.appearance;
    const density = s.variant === 'clear' ? 0.1 : clamp(Number(sample.density) || 0);
    s.density = density;
    s.el.style.setProperty(
      '--lg-shadow',
      String(
        (s.large ? profile.large.shadow : profile.small.shadow) +
          density * (s.large ? 0.035 : 0.025),
      ),
    );
    s.el.style.setProperty('--lg-contact', String(0.045 + density * 0.025));
    const color = (s.variant === 'clear' ? [90, 100, 120] : sample.color || [150, 160, 180]).map(
      (v) => Math.round(clamp(v, 0, 255)),
    );
    s.el.style.setProperty('--lg-ambient', color.join(' '));
    updateFilter(s);
  }
  function paint(s) {
    s.el.style.setProperty('--lg-presence', s.reveal.toFixed(4));
    if (!s.pixels) return;
    const data = s.pixels.data;
    const lightAppearance = s.curve
      ? clamp((s.curve[2] - 0.35) / 0.3)
      : s.appearance === 'light'
        ? 1
        : 0;
    for (const p of s.normals) {
      const light = reflectedLight(p, s.x, s.y, profile.ior);
      // Finite light sources illuminate portions of the shoulder. An infinite
      // source creates an unbroken specular rail that reads as a drawn border.
      const keyFootprint = Math.exp(
        -(((p.u - (0.3 + s.x * 0.1)) / 0.42) ** 2) - ((p.v - 0.12) / 1.2) ** 2,
      );
      const bounceFootprint = Math.exp(-(((p.u - 0.8) / 0.3) ** 2) - ((p.v - 0.88) / 0.8) ** 2);
      const specular =
        (light.key * keyFootprint * 0.62 + light.bounce * bounceFootprint * 0.16) *
        (0.3 + light.fresnel * 0.7) *
        p.edge *
        (1 + lightAppearance * 2);
      // A dim reflected environment gives pale glass shape on pale content;
      // directional bright sources remain concentrated rather than a white tube.
      const environment =
        (0.035 + lightAppearance * 0.12) *
        (1 - light.key) *
        (0.35 + 0.65 * (1 - p.nz)) *
        p.edge *
        bounceFootprint;
      const value = specular * (1 + s.energy * 0.12) - environment;
      const color = value >= 0 ? 255 : 24;
      data[p.offset] = data[p.offset + 1] = data[p.offset + 2] = color;
      data[p.offset + 3] = clamp(Math.abs(value)) * 255 * p.coverage;
    }
    s.ctx.putImageData(s.pixels, 0, 0);
    s.el.style.setProperty('--lg-energy', s.energy.toFixed(3));
  }
  function build(s) {
    if (!s.visible || destroyed) return;
    const style = getComputedStyle(s.el);
    const width = s.layoutSize?.width || parseFloat(style.width) || s.el.offsetWidth,
      height = s.layoutSize?.height || parseFloat(style.height) || s.el.offsetHeight;
    if (!width || !height) return;
    const ratio = Math.min(
      // CSS zoom is independent of DPR. Keep optical maps at the physical
      // display scale, with 2x minimum sampling for fine curved highlights.
      Math.max(2, (devicePixelRatio || 1) * (s.el.currentCSSZoom || 1)),
      profile.maximumDpr,
      Math.sqrt(profile.maximumMapPixels / (width * height)),
    );
    const radius = Math.min(parseFloat(style.borderTopLeftRadius) || 24, width / 2, height / 2);
    const key = [width, height, radius, ratio].join(':');
    if (s.key === key) return;
    s.key = key;
    s.large = s.options.size === 'large' || (s.options.size !== 'small' && height > 110);
    s.el.dataset.lgSize = s.large ? 'large' : 'small';
    const bevel = Math.min(
        s.large ? profile.large.bevel : profile.small.bevel,
        height * 0.17,
        radius * 0.65,
      ),
      geometry = {
        width,
        height,
        radius,
        bevel,
        ior: profile.ior,
        heightRatio: profile.heightRatio,
        shoulderExponent: s.large ? 4 : profile.small.shoulderExponent,
        refractiveGain: profile.refractiveGain,
      };
    s.canvas.width = Math.max(1, Math.ceil(width * ratio));
    s.canvas.height = Math.max(1, Math.ceil(height * ratio));
    s.pixels = s.ctx.createImageData(s.canvas.width, s.canvas.height);
    s.normals = [];
    const map = document.createElement('canvas');
    map.width = s.canvas.width;
    map.height = s.canvas.height;
    const context = map.getContext('2d'),
      displacement = context.createImageData(map.width, map.height);
    s.maxOffset = bevel * 2.2;
    for (let y = 0; y < map.height; y++)
      for (let x = 0; x < map.width; x++) {
        const offset = (y * map.width + x) * 4,
          p = surfaceAt(
            ((x + 0.5) * width) / map.width,
            ((y + 0.5) * height) / map.height,
            geometry,
          );
        const coverage = clamp(p.distance * Math.min(map.width / width, map.height / height) + 0.5);
        displacement.data[offset] = 128 + (p.distance > 0 ? (p.dx / s.maxOffset) * 127 : 0);
        displacement.data[offset + 1] = 128 + (p.distance > 0 ? (p.dy / s.maxOffset) * 127 : 0);
        // The blue channel carries a smooth diffusion weight, independent of
        // displacement and silhouette coverage. Both branches share one tone map.
        displacement.data[offset + 2] = Math.round(smoothstep(0, bevel, p.distance) * 255);
        displacement.data[offset + 3] = 255;
        if (coverage > 0 && p.distance < bevel)
          s.normals.push({
            offset,
            distance: p.distance,
            u: (x + 0.5) / map.width,
            v: (y + 0.5) / map.height,
            nx: p.nx,
            ny: p.ny,
            nz: p.nz,
            edge: 1 - smoothstep(bevel * 0.55, bevel, p.distance),
            coverage,
          });
      }
    paint(s);
    if (!refractive) return;
    context.putImageData(displacement, 0, 0);
    const mapUrl = map.toDataURL();
    s.filter?.remove();
    // Support the largest authored scatter kernel plus displacement reach.
    // The displacement map only exists inside the lens; its output is clipped
    // there so undefined map pixels cannot be sampled as non-neutral vectors.
    const support = Math.ceil(
      3 * (s.large ? profile.large.scatter * 6.25 + 2.5 : profile.small.scatter + 14) + s.maxOffset,
    );
    const filter = svg('filter', {
      id: s.id,
      x: -support,
      y: -support,
      width: width + support * 2,
      height: height + support * 2,
      filterUnits: 'userSpaceOnUse',
      primitiveUnits: 'userSpaceOnUse',
      'color-interpolation-filters': 'sRGB',
    });
    s.blur = svg('feGaussianBlur', {
      in: 'SourceGraphic',
      stdDeviation: 4,
      edgeMode: 'duplicate',
      result: 'scattered',
    });
    s.displace = svg('feDisplacementMap', {
      in: 'scattered',
      in2: 'decoded-map',
      scale: s.maxOffset * 2,
      x: 0,
      y: 0,
      width,
      height,
      xChannelSelector: 'R',
      yChannelSelector: 'G',
      result: 'refracted',
    });
    const transfer = svg('feComponentTransfer', {
      in: !s.large && s.variant !== 'clear' ? 'transmission' : 'refracted',
      result: 'readable',
      x: 0,
      y: 0,
      width,
      height,
    });
    s.transfer = ['R', 'G', 'B'].map((c) =>
      svg(`feFunc${c}`, { type: 'table', tableValues: '0 .25 .5 .75 1' }),
    );
    // Backdrop sampling can carry fractional alpha at the lower/right capture
    // boundary. Transmission is a view of an opaque composited backdrop; do not
    // let that capture alpha reintroduce a dark interior band after tone mapping.
    transfer.append(...s.transfer, svg('feFuncA', { type: 'linear', slope: 0, intercept: 1 }));
    const decode = svg('feComponentTransfer', { in: 'map', result: 'decoded-map' });
    for (const channel of ['R', 'G'])
      decode.append(
        svg(`feFunc${channel}`, { type: 'linear', slope: 255 / 254, intercept: -1 / 254 }),
      );
    // Edge and interior differ only in diffusion. Blend their transmission
    // BEFORE one shared tone transfer so a uniform backdrop stays uniform.
    // Both displacements are bounded; no blur samples an undefined map edge.
    filter.append(
      s.blur,
      svg('feImage', {
        href: mapUrl,
        x: 0,
        y: 0,
        width,
        height,
        preserveAspectRatio: 'none',
        result: 'map',
      }),
      decode,
      s.displace,
    );
    s.sharpDisplace = null;
    if (!s.large && s.variant !== 'clear') {
      const bounds = { x: 0, y: 0, width, height };
      s.sharpDisplace = svg('feDisplacementMap', {
        ...bounds,
        in: 'polished',
        in2: 'decoded-map',
        scale: s.maxOffset * 2,
        xChannelSelector: 'R',
        yChannelSelector: 'G',
        result: 'sharp-refracted',
      });
      const opaque = (input, result) => {
        const node = svg('feComponentTransfer', { ...bounds, in: input, result });
        node.append(svg('feFuncA', { type: 'linear', slope: 0, intercept: 1 }));
        return node;
      };
      filter.append(
        svg('feGaussianBlur', {
          in: 'SourceGraphic',
          stdDeviation: 0.35,
          edgeMode: 'duplicate',
          result: 'polished',
        }),
        s.sharpDisplace,
        opaque('sharp-refracted', 'sharp-opaque'),
        opaque('refracted', 'diffuse-opaque'),
        svg('feColorMatrix', {
          ...bounds,
          in: 'map',
          type: 'matrix',
          values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 1 0 0',
          result: 'diffusion-mask',
        }),
        svg('feComposite', {
          ...bounds,
          in: 'sharp-opaque',
          in2: 'diffusion-mask',
          operator: 'out',
          result: 'edge-transmission',
        }),
        svg('feComposite', {
          ...bounds,
          in: 'diffuse-opaque',
          in2: 'diffusion-mask',
          operator: 'in',
          result: 'body-transmission',
        }),
        svg('feComposite', {
          ...bounds,
          in: 'edge-transmission',
          in2: 'body-transmission',
          operator: 'arithmetic',
          k1: 0,
          k2: 1,
          k3: 1,
          k4: 0,
          result: 'transmission',
        }),
      );
    }
    filter.append(transfer);
    defs.append(filter);
    s.filter = filter;
    s.el.style.setProperty('--lg-filter', `url("#${s.id}")`);
    adapt(s);
    updateFilter(s);
  }
  function tick(time) {
    frame = 0;
    if (destroyed || document.hidden) return;
    const dt = last ? Math.min(time - last, 40) : 16;
    last = time;
    const ease = 1 - Math.exp(-dt / 75);
    let more = false;
    for (const s of states.values()) {
      if (!s.visible) continue;
      if (reduced('motion')) continue;
      const opticalDelta = s.curve
        ? s.curve.reduce((sum, v, i) => sum + Math.abs(v - s.targetCurve[i]), 0) +
          Math.abs(s.scatter - s.targetScatter)
        : 0;
      const delta =
        opticalDelta +
        Math.abs(s.x - s.tx) +
        Math.abs(s.y - s.ty) +
        Math.abs(s.energy - s.targetEnergy) +
        Math.abs(s.targetReveal - s.reveal);
      if (delta < 0.003) continue;
      s.x += (s.tx - s.x) * ease;
      s.y += (s.ty - s.y) * ease;
      s.energy += (s.targetEnergy - s.energy) * ease;
      s.reveal += (s.targetReveal - s.reveal) * (1 - Math.exp(-dt / 65));
      if (!s.held) s.targetEnergy *= Math.exp(-dt / 160);
      if (s.curve) {
        const opticalEase = 1 - Math.exp(-dt / profile.adaptationMs);
        s.curve = s.curve.map((v, i) => v + (s.targetCurve[i] - v) * opticalEase);
        s.scatter += (s.targetScatter - s.scatter) * opticalEase;
        applyOpticalState(s);
      }
      paint(s);
      s.displace?.setAttribute('scale', s.maxOffset * 2 * s.reveal);
      more = true;
    }
    if (more) frame = requestAnimationFrame(tick);
    else last = 0;
  }
  function wake() {
    if (!frame && !destroyed && !document.hidden) {
      last = 0;
      frame = requestAnimationFrame(tick);
    }
  }
  function pulse(s, event) {
    const r = s.el.getBoundingClientRect(),
      x = event?.clientX ?? r.left + r.width / 2,
      y = event?.clientY ?? r.top + r.height / 2;
    for (const other of states.values()) {
      if (!other.visible) continue;
      const b = other.el.getBoundingClientRect(),
        dx = Math.max(b.left - x, 0, x - b.right),
        dy = Math.max(b.top - y, 0, y - b.bottom),
        distance = Math.hypot(dx, dy);
      if (distance > 160) continue;
      other.targetEnergy = Math.max(
        other.targetEnergy,
        (1 - distance / 160) * (other === s ? 1 : 0.42),
      );
      other.el.style.setProperty('--lg-px', `${clamp((x - b.left) / b.width) * 100}%`);
      other.el.style.setProperty('--lg-py', `${clamp((y - b.top) / b.height) * 100}%`);
    }
    wake();
  }
  function mount(el, options = {}) {
    if (destroyed) throw new Error('This glass manager has been destroyed.');
    options = options.options || options;
    if (states.has(el)) return states.get(el).handle;
    const originalData = { ...el.dataset },
      originalStyle = el.getAttribute('style');
    if (options.tint) {
      el.dataset.lgTint = '';
      el.style.setProperty('--lg-tint', options.tint);
    }
    const textWrappers = [];
    for (const node of [...el.childNodes])
      if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
        const span = document.createElement('span');
        node.before(span);
        span.append(node);
        textWrappers.push(span);
      }
    const local = new AbortController(),
      layer = document.createElement('span');
    layer.className = 'lg-optic';
    layer.setAttribute('aria-hidden', 'true');
    const lens = document.createElement('span');
    lens.className = 'lg-lens';
    const canvas = document.createElement('canvas');
    canvas.className = 'lg-light';
    layer.append(lens, canvas);
    el.prepend(layer);
    const addedClass = !el.classList.contains('lg');
    el.classList.add('lg');
    const s = {
      el,
      options,
      id: `liquid-${++serial}`,
      layer,
      canvas,
      ctx: canvas.getContext('2d'),
      local,
      addedClass,
      visible: false,
      key: '',
      large: options.size === 'large',
      variant: options.variant || el.dataset.glass || 'regular',
      appearance:
        options.preferredAppearance ||
        (typeof options.appearance === 'string' ? options.appearance : 'light'),
      x: -0.45,
      y: -0.65,
      tx: -0.45,
      ty: -0.65,
      energy: 0,
      targetEnergy: 0,
      reveal: 1,
      targetReveal: 1,
      held: false,
    };
    el.dataset.lgRenderer = refractive ? 'refractive' : 'css';
    el.dataset.lgVariant = s.variant;
    const on = (name, fn) => {
      if (options.interactive !== false) el.addEventListener(name, fn, { signal: local.signal });
    };
    on('pointermove', (e) => {
      if (reduced('motion') || e.pointerType === 'touch') return;
      const r = el.getBoundingClientRect();
      const u = clamp((e.clientX - r.left) / r.width),
        v = clamp((e.clientY - r.top) / r.height);
      // Contact light and reflected light share the current input location.
      // Otherwise hovering after a press leaves a glow at the old click point.
      el.style.setProperty('--lg-px', `${u * 100}%`);
      el.style.setProperty('--lg-py', `${v * 100}%`);
      s.tx = -0.45 + (u - 0.5) * 1.1;
      s.ty = -0.65 + (v - 0.5) * 0.8;
      s.targetEnergy = Math.max(s.targetEnergy, 0.12);
      wake();
    });
    on('pointerdown', (e) => {
      if (e.button !== 0) return;
      s.held = true;
      el.dataset.lgPressed = '';
      pulse(s, e);
    });
    on('pointerleave', () => {
      s.held = false;
      s.tx = -0.45;
      s.ty = -0.65;
      el.removeAttribute('data-lg-pressed');
      wake();
    });
    on('pointercancel', () => {
      s.held = false;
      el.removeAttribute('data-lg-pressed');
      wake();
    });
    on('focusin', () => pulse(s));
    const handle = {
      element: el,
      configure(value) {
        s.options = { ...s.options, ...value };
        if (value.appearance || value.preferredAppearance)
          s.appearance = value.preferredAppearance || value.appearance;
        if (value.size) s.key = '';
        build(s);
        adapt(s);
      },
      refresh: () => {
        s.key = '';
        build(s);
        adapt(s);
      },
      setPresence(value, { immediate = false } = {}) {
        s.targetReveal = clamp(value);
        if (immediate || reduced('motion')) s.reveal = s.targetReveal;
        applyOpticalState(s);
        paint(s);
        wake();
      },
      reveal: () => {
        s.targetReveal = 1;
        s.reveal = reduced('motion') ? 1 : 0;
        paint(s);
        updateFilter(s);
        wake();
      },
      setLight: (x, y) => {
        if (reduced('motion')) return;
        s.tx = clamp(x, -1.5, 1.5);
        s.ty = clamp(y, -1.5, 1.5);
        wake();
      },
      destroy: () => {
        local.abort();
        ro.unobserve(el);
        io.unobserve(el);
        s.filter?.remove();
        layer.remove();
        for (const span of textWrappers) span.replaceWith(...span.childNodes);
        if (addedClass) el.classList.remove('lg');
        for (const key of Object.keys(el.dataset))
          if (key.startsWith('lg')) {
            if (key in originalData) el.dataset[key] = originalData[key];
            else delete el.dataset[key];
          }
        for (const name of [...el.style])
          if (name.startsWith('--lg-')) el.style.removeProperty(name);
        if (originalStyle) {
          const temp = document.createElement('div');
          temp.setAttribute('style', originalStyle);
          for (const name of [...temp.style])
            if (name.startsWith('--lg-'))
              el.style.setProperty(name, temp.style.getPropertyValue(name));
        }
        states.delete(el);
      },
    };
    s.handle = handle;
    states.set(el, s);
    applyPreferences(s);
    ro.observe(el);
    io.observe(el);
    return handle;
  }
  function refresh() {
    if (destroyed) return;
    for (const s of states.values()) {
      build(s);
      adapt(s);
    }
  }
  const queueRefresh = () => {
    if (!refreshFrame)
      refreshFrame = requestAnimationFrame(() => {
        refreshFrame = 0;
        refresh();
      });
  };
  window.addEventListener('scroll', queueRefresh, { passive: true, capture: true, signal });
  window.addEventListener('resize', queueRefresh, { passive: true, signal });
  window.addEventListener(
    'pointerup',
    () => {
      for (const s of states.values()) {
        s.held = false;
        s.el.removeAttribute('data-lg-pressed');
      }
      wake();
    },
    { signal },
  );
  window.addEventListener(
    'blur',
    () => {
      for (const s of states.values()) {
        s.el.style.setProperty('--lg-opacity', '.55');
        s.held = false;
        s.el.removeAttribute('data-lg-pressed');
      }
      wake();
    },
    { signal },
  );
  window.addEventListener(
    'focus',
    () => {
      for (const s of states.values()) s.el.style.setProperty('--lg-opacity', '1');
      refresh();
    },
    { signal },
  );
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else {
        refresh();
        wake();
      }
    },
    { signal },
  );
  for (const m of Object.values(media))
    m.addEventListener(
      'change',
      () => {
        for (const s of states.values()) applyPreferences(s);
      },
      { signal },
    );
  return {
    renderer: refractive ? 'refractive' : 'css',
    profile: profile.id,
    setClarity(value) {
      clarity = clamp(value);
      for (const state of states.values()) updateFilter(state);
    },
    mount,
    refresh,
    scan: () =>
      [...root.querySelectorAll('[data-glass]')].map((el) =>
        mount(el, { size: el.dataset.glassSize, appearance: el.dataset.glassAppearance }),
      ),
    setPreferences(value) {
      preferences = { ...preferences, ...value };
      for (const s of states.values()) applyPreferences(s);
    },
    getPreferences: () => ({
      motion: reduced('motion'),
      transparency: reduced('transparency'),
      contrast: reduced('contrast'),
    }),
    setBackdropSampler(fn) {
      sampleBackdrop = fn;
      refresh();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(frame);
      cancelAnimationFrame(refreshFrame);
      abort.abort();
      ro.disconnect();
      io.disconnect();
      for (const s of [...states.values()]) s.handle.destroy();
      definition.remove();
    },
  };
}

/** A trigger and action menu share an origin, without stacked glass. */
export { createGlassMenu } from './menu.js';

export { createGlassRange } from './range.js';

/** A native switch keeps its checkbox state and semantics. Its solid resting
 * thumb becomes a temporary optical surface while directly manipulated. */
export function createGlassSwitch(glass, input) {
  const thumb = input.nextElementSibling;
  if (!(thumb instanceof HTMLElement))
    throw new Error('A glass switch needs a thumb span after its input.');
  const handle = glass.mount(thumb, { size: 'small', interactive: false });
  const abort = new AbortController(),
    signal = abort.signal;
  input.addEventListener('pointerdown', () => handle.reveal(), { signal });
  input.addEventListener(
    'keydown',
    (e) => {
      if (e.key === ' ') handle.reveal();
    },
    { signal },
  );
  return {
    destroy() {
      abort.abort();
      handle.destroy();
    },
  };
}
