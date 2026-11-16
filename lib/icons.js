/** Small original SVG icon set shared by the material examples. */
const paths = {
  paperclip: '<path d="M8 14V7a4 4 0 0 1 8 0v10a6 6 0 0 1-12 0V8m4 0v9a2 2 0 0 0 4 0V7"/>',
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 9h18M3 15h18"/>',
  play: '<path d="m8 5 11 7-11 7Z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>',
  previous: '<path d="M5 5v14m14-14L8 12l11 7Z"/>',
  next: '<path d="M19 5v14M5 5l11 7-11 7Z"/>',
  shuffle: '<path d="M3 6h3c4 0 6 12 10 12h5m-4-4 4 4-4 4M3 18h3c1 0 2-1 3-3m4-6c1-2 2-3 3-3h5m-4-4 4 4-4 4"/>',
  repeat: '<path d="M4 10V8a3 3 0 0 1 3-3h13m-3-3 3 3-3 3M20 14v2a3 3 0 0 1-3 3H4m3-3-3 3 3 3"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  mic: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3"/>',
  wave: '<path d="M3 10v4m4-8v12m5-16v20m5-16v12m4-8v4"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  moon: '<path d="M20 15.5A9 9 0 0 1 8.5 4 9 9 0 1 0 20 15.5Z" fill="currentColor" stroke="none"/>',
  lock: '<rect x="8" y="10" width="8" height="8" rx="1.5"/><path d="M10 10V7a3 3 0 0 1 6 0M4 15a9 9 0 1 1 16-8m-3 0h4V3"/>',
  mirror: '<rect x="8" y="8" width="13" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2"/>',
  bell: '<path d="M5 17c2-2 2-4 2-7a5 5 0 0 1 10 0c0 3 0 5 2 7Zm5 3h4" fill="currentColor" stroke-linejoin="round"/>',
  layout: '<rect x="3" y="4" width="10" height="6" rx="1.5"/><rect x="3" y="14" width="10" height="6" rx="1.5"/><rect x="17" y="4" width="5" height="16" rx="1.5"/>',
  chevrons: '<path d="m9 8 3-3 3 3m-6 8 3 3 3-3"/>',
  down: '<path d="M12 4v16m-6-6 6 6 6-6"/>',
  swap: '<path d="M3 8h17m-4-4 4 4-4 4M21 16H4m4-4-4 4 4 4"/>',
  up: '<path d="M12 20V4m-6 6 6-6 6 6"/>',
  sliders: '<path d="M3 6h8m4 0h6M3 18h3m4 0h11"/><circle cx="13" cy="6" r="2"/><circle cx="8" cy="18" r="2"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  code: '<path d="m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18"/>',
  download: '<path d="M12 2v13m-5-5 5 5 5-5M4 16v5h16v-5"/>',
  reset: '<path d="M3 4v6h6M4 9a8 8 0 1 1 0 6"/>',
  headphones: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="12" width="4" height="9" rx="2"/><rect x="17" y="12" width="4" height="9" rx="2"/>',
};
export function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.plus}</svg>`;
}
