/** Page behavior. Every scene sample here is metadata, not a DOM pixel read. */
import {
  createGlass,
  createGlassMenu,
  createGlassRange,
  createGlassSwitch,
  createDOMBackdrop,
} from './lib/glass.js';
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
let domBackdrop = null;
const dark = matchMedia('(prefers-color-scheme: dark)');
function sampleBackdrop(rect, element) {
  const actual = domBackdrop?.sample(rect);
  if (actual && element.closest('#optical-stage')) return actual;
  let scene = element.closest('.scene');
  if (element.closest('.main-nav')) {
    const y = rect.top + rect.height / 2;
    scene =
      $$('.scene')
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.top <= y && r.bottom > y;
        })
        .at(-1) || $('.hero');
  }
  const preview = element.closest('.component-demo');
  if (preview) {
    const style = $('.catalog').dataset.preview;
    if (style === 'dark') return { luminance: 0.035, density: 0.1, color: [50, 65, 95] };
    if (style === 'color') return { luminance: 0.48, density: 0.35, color: [159, 151, 211] };
    return { luminance: 0.9, density: 0, color: [202, 213, 235] };
  }
  const tone = scene?.dataset.tone || 'light';
  const systemDark =
    dark.matches && scene && !['optical-stage', 'clear', 'build'].includes(scene.id);
  if (element.closest('.main-nav')) {
    const edge = $('#scroll-edge');
    edge.dataset.tone = ['clear', 'build'].includes(scene?.id) || dark.matches ? 'dark' : 'light';
    // Uniform content needs no extra separation. Only busy content activates
    // a restrained blur; the material already owns its legibility protection.
    const density = Number(scene?.dataset.density) || 0;
    edge.style.setProperty(
      '--lg-scroll-strength',
      String(Math.max(0, Math.min(1, (density - 0.25) / 0.75)) * 0.35),
    );
  }
  return {
    luminance: tone === 'dark' || systemDark ? 0.04 : 0.88,
    density: Number(scene?.dataset.density) || 0,
    color: (scene?.dataset.color || '190,200,220').split(',').map(Number),
  };
}
const glass = createGlass({ sampleBackdrop });
glass.scan();
const switches = $$('.lg-switch input').map((el) => createGlassSwitch(glass, el));
const ranges = $$('.lg-range input').map((el) => createGlassRange(glass, el));
const menus = [
  createGlassMenu(glass, $('#more-button'), $('#action-menu')),
  createGlassMenu(glass, $('#component-menu-trigger'), $('#component-menu')),
];
const lens = $('#demo-lens'),
  lensHandle = glass.mount(lens),
  stage = $('#optical-stage');
domBackdrop = createDOMBackdrop($('.stage-art'), { onUpdate: () => glass.refresh() });
let toastTimer;
function notify(message) {
  const toast = $('#toast');
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => (toast.hidden = true), 3200);
}
const starter = `import { createGlass } from '@ankit/liquid-glass';\nimport '@ankit/liquid-glass/style.css';\n\nconst glass = createGlass();\nglass.scan();\n\n// HTML: <button data-glass="regular"><span>Hello, liquid.</span></button>\n// On unmount: glass.destroy();`;
async function copyCode() {
  try {
    await navigator.clipboard.writeText(starter);
    notify('Starter code copied. Make it yours.');
  } catch {
    notify('Copy is unavailable here. The example is in the guide.');
  }
}
$('#copy-code').addEventListener('click', copyCode);
$$('[data-action]').forEach((button) =>
  button.addEventListener('click', () => {
    const action = button.dataset.action;
    if (action === 'copy') copyCode();
    if (action === 'components') $('#components').scrollIntoView();
    if (action === 'build') $('#build').scrollIntoView();
    if (action === 'research') window.open('docs/LIQUID-GLASS-DESIGN-RESEARCH.md', '_blank', 'noopener');
    if (action === 'reset') {
      resetLens();
      $('#material').scrollIntoView();
      notify('A fresh start. The lens is centered.');
    }
  }),
);
$('#hello-button').addEventListener('click', () => {
  $('#hello-label').textContent = 'Hello, Ankit.';
  notify('A little light goes a long way.');
  setTimeout(() => ($('#hello-label').textContent = 'Say hello'), 4000);
});
$('#hero-explore').addEventListener('click', () => $('#material').scrollIntoView());
$('#primary-demo').addEventListener('click', () => $('#build').scrollIntoView());
let art = 4;
$('#save-art').addEventListener('click', (e) => {
  const button = e.currentTarget,
    on = button.getAttribute('aria-pressed') !== 'true';
  button.setAttribute('aria-pressed', on);
  button.querySelector('[data-label]').textContent = on ? 'Study saved' : 'Save study';
  notify(on ? 'Saved for this visit.' : 'Study removed from saved.');
});
$('#next-art').addEventListener('click', () => {
  art = art === 4 ? 5 : 4;
  $('.media-art').style.filter = art === 5 ? 'hue-rotate(40deg) saturate(.85)' : 'none';
  $('.media-title h3').textContent = art === 4 ? 'Nocturne, № 04' : 'Afterglow, № 05';
  $('#art-count').textContent = `0${art} / 05`;
  $('#save-art').setAttribute('aria-pressed', 'false');
  $('#save-art [data-label]').textContent = 'Save study';
  notify(art === 4 ? 'Nocturne. A study in violet.' : 'Afterglow. A different light.');
});
let position = { x: 0, y: 0 },
  drag = null;
function moveLens(x, y) {
  const maxX = (stage.clientWidth - lens.offsetWidth) / 2 - 12,
    maxY = (stage.clientHeight - lens.offsetHeight) / 2 - 70;
  position = { x: Math.max(-maxX, Math.min(maxX, x)), y: Math.max(-maxY, Math.min(maxY, y)) };
  lens.style.translate = `${position.x}px ${position.y}px`;
  glass.refresh();
}
function resetLens() {
  moveLens(0, 0);
  lensHandle.reveal();
}
lens.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  drag = { x: e.clientX, y: e.clientY, ox: position.x, oy: position.y };
  lens.setPointerCapture(e.pointerId);
});
lens.addEventListener('pointermove', (e) => {
  if (drag) moveLens(drag.ox + e.clientX - drag.x, drag.oy + e.clientY - drag.y);
});
lens.addEventListener('pointerup', () => (drag = null));
lens.addEventListener('pointercancel', () => (drag = null));
lens.addEventListener('keydown', (e) => {
  const moves = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] };
  if (moves[e.key]) {
    e.preventDefault();
    moveLens(position.x + moves[e.key][0], position.y + moves[e.key][1]);
  } else if (e.key === 'Home') {
    e.preventDefault();
    resetLens();
  }
});
$('#reset-lens').addEventListener('click', resetLens);
window.addEventListener('resize', () => moveLens(position.x, position.y));
$$('[name="scene"]').forEach((input) =>
  input.addEventListener('change', () => {
    const value = input.value;
    stage.dataset.scene = value;
    stage.dataset.density = value === 'type' ? '1' : value === 'spectrum' ? '.35' : '0';
    stage.dataset.color = value === 'spectrum' ? '157,156,214' : '230,232,238';
    $('#scene-label').textContent = {
      paper: '01 — Paper',
      spectrum: '02 — Spectrum',
      type: '03 — Typography',
    }[value];
    glass.refresh();
    lensHandle.reveal();
  }),
);
const search = $('#component-search');
function searchComponents() {
  const query = search.value.trim().toLowerCase();
  let count = 0;
  $$('.component').forEach((el) => {
    const show = (el.dataset.search + ' ' + el.textContent).toLowerCase().includes(query);
    el.hidden = !show;
    if (show) count++;
  });
  $('#clear-search').hidden = !query;
  $('#empty-state').hidden = count > 0;
  $('#search-count').textContent = query
    ? `${count} ${count === 1 ? 'component' : 'components'} found`
    : '6 components to make your own';
  glass.refresh();
}
search.addEventListener('input', searchComponents);
$('#clear-search').addEventListener('click', () => {
  search.value = '';
  searchComponents();
  search.focus();
});
$$('[name="preview"]').forEach((input) =>
  input.addEventListener('change', () => {
    $('.catalog').dataset.preview = input.value;
    glass.refresh();
  }),
);
$('#light-range').addEventListener('input', (e) => {
  const value = Number(e.target.value);
  $('#light-value').value = `${value}%`;
  lensHandle.setLight(-0.8 + value / 100, -0.85);
  stage.style.setProperty('--demo-light', String(value / 100));
  $('.stage-art').style.filter = `brightness(${0.85 + value * 0.0023})`;
});
$('#material-clarity').addEventListener('input', (event) => {
  const value = Number(event.target.value);
  glass.setClarity(value / 100);
  $('#clarity-value').value = `${value}%`;
});
const preferenceInputs = {
  motion: $('#reduce-motion'),
  transparency: $('#reduce-transparency'),
  contrast: $('#increase-contrast'),
};
function syncPreferences() {
  const prefs = glass.getPreferences();
  document.body.dataset.motion = prefs.motion ? 'reduce' : 'full';
  for (const [name, input] of Object.entries(preferenceInputs)) {
    const system = matchMedia(
      name === 'motion'
        ? '(prefers-reduced-motion: reduce)'
        : name === 'transparency'
          ? '(prefers-reduced-transparency: reduce)'
          : '(prefers-contrast: more)',
    ).matches;
    input.checked = prefs[name];
    input.disabled = system;
    input.title = system ? 'Enabled by your system preferences' : '';
  }
  $('#preview-switch').checked = prefs.motion;
  $('#preview-switch').disabled = preferenceInputs.motion.disabled;
  $('#preferences-status').textContent = Object.values(prefs).some(Boolean)
    ? 'Material preferences applied across the page.'
    : 'Following your system preferences.';
}
for (const [name, input] of Object.entries(preferenceInputs))
  input.addEventListener('change', () => {
    glass.setPreferences({ [name]: input.checked });
    syncPreferences();
  });
$('#preview-switch').addEventListener('change', (e) => {
  glass.setPreferences({ motion: e.target.checked });
  syncPreferences();
});
$('#hard-edge').addEventListener('change', (e) => {
  $('#scroll-edge').dataset.style = e.target.checked ? 'hard' : 'soft';
});
for (const query of [
  '(prefers-reduced-motion: reduce)',
  '(prefers-reduced-transparency: reduce)',
  '(prefers-contrast: more)',
])
  matchMedia(query).addEventListener('change', syncPreferences);
dark.addEventListener('change', () => glass.refresh());
syncPreferences();
const navObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries)
      if (entry.isIntersecting) {
        const id = entry.target.id;
        $$('.nav-links a').forEach((a) => {
          if (a.hash === `#${id}`) a.setAttribute('aria-current', 'location');
          else a.removeAttribute('aria-current');
        });
      }
  },
  { rootMargin: '-15% 0px -65% 0px' },
);
['material', 'components', 'build'].forEach((id) =>
  navObserver.observe(document.getElementById(id)),
);
// Exposed for a consumer's teardown, and for integration smoke tests.
window.liquidDemo = {
  glass,
  menus,
  ranges,
  switches,
  resetLens,
  domBackdrop,
  destroy() {
    domBackdrop?.destroy();
    navObserver.disconnect();
    menus.forEach((m) => m.destroy());
    ranges.forEach((r) => r.destroy());
    switches.forEach((s) => s.destroy());
    glass.destroy();
  },
};
