/**
 * Interruptible trigger-to-menu morph on ONE createSurfaces surface.
 *
 * A single state — progress p and its velocity v — is advanced by a damped
 * spring toward 0 (closed) or 1 (open). Width, height, corner radius, anchor
 * offset, diffusion, tint and the two content opacities are all functions of
 * p alone, and the renderer re-derives shoulder, displacement and reflection
 * from that geometry in the same frame. Reversing or re-activating changes only
 * the target: p and v carry over, so nothing restarts. The default spring is
 * critically damped (no overshoot); it exists to preserve velocity, not to add
 * bounce. These timings are authored for this library, not Apple constants.
 */
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const lerp = (a, b, t) => a + (b - a) * t;

/** Advance {p, v} toward `target` by dt seconds. Pure; used by tests as well. */
export function stepSpring(state, target, dt, stiffness = 380, damping = 2 * Math.sqrt(stiffness)) {
  let { p, v } = state;
  const steps = Math.max(1, Math.ceil(dt / 0.004)), h = dt / steps;
  for (let i = 0; i < steps; i++) {
    v += (-stiffness * (p - target) - damping * v) * h;
    p += v * h;
  }
  return { p, v };
}

/**
 * @param surfaces a createSurfaces() manager
 * @param root `.liquid-morph` containing `.liquid-morph-shell`, which contains
 *   a `<button class="liquid-morph-trigger">` and a `.liquid-morph-menu[role=menu]`.
 */
export function createMorphMenu(surfaces, root, {
  onSelect = () => {}, onToggle = () => {}, stiffness = 460, bounce = 0,
  openMaterial = { blur: 10, tint: 0.42 }, kind,
} = {}) {
  const shell = root.querySelector('.liquid-morph-shell');
  const trigger = root.querySelector('.liquid-morph-trigger');
  const menu = root.querySelector('.liquid-morph-menu');
  if (!shell || !(trigger instanceof HTMLButtonElement) || !menu) {
    throw new TypeError('createMorphMenu requires .liquid-morph-shell with a button.liquid-morph-trigger and a .liquid-morph-menu.');
  }
  const abort = new AbortController(), { signal } = abort;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const damping = 2 * Math.sqrt(stiffness) * (1 - clamp(bounce, 0, 0.9));
  const handle = surfaces.mount(shell, kind ? { kind } : {});
  const saved = new Map([[trigger, ['aria-haspopup', 'aria-expanded', 'aria-controls']], [menu, ['id', 'hidden', 'role']]]
    .map(([element, names]) => [element, names.map(name => [name, element.getAttribute(name)])]));
  if (!menu.id) menu.id = `liquid-morph-menu-${Math.random().toString(36).slice(2, 8)}`;
  if (!menu.hasAttribute('role')) menu.setAttribute('role', 'menu');
  trigger.setAttribute('aria-haspopup', 'menu');
  trigger.setAttribute('aria-controls', menu.id);
  trigger.setAttribute('aria-expanded', 'false');
  menu.hidden = true;

  let p = 0, v = 0, target = 0, frame = 0, last = 0, destroyed = false;
  let rest = null; // geometry and recipe captured when leaving the closed state
  const items = () => [...menu.querySelectorAll('[role^="menuitem"]')].filter(item => !item.disabled && item.getAttribute('aria-disabled') !== 'true');

  function measure() {
    const style = getComputedStyle(shell);
    const w0 = parseFloat(style.width), h0 = parseFloat(style.height);
    const r0 = Math.min(parseFloat(style.borderTopLeftRadius) || 0, w0 / 2, h0 / 2);
    root.style.width = `${w0}px`; root.style.height = `${h0}px`;
    root.dataset.morphActive = '';
    menu.hidden = false;
    const w1 = Math.max(menu.offsetWidth, w0), h1 = Math.max(menu.offsetHeight, h0);
    const r1 = Math.min(parseFloat(getComputedStyle(menu).getPropertyValue('--morph-radius')) || 24, w1 / 2, h1 / 2);
    // Grow toward the side with room; the trigger corner stays where it is.
    const anchor = root.getBoundingClientRect();
    const up = anchor.top + h1 > innerHeight - 8 && anchor.bottom - h1 >= 8;
    const end = anchor.left + w1 > document.documentElement.clientWidth - 8 && anchor.right - w1 >= 8;
    const material = handle.material;
    rest = { w0, h0, r0, w1, h1, r1, up, end, blur: material.blur, tint: material.tint };
    for (const element of [trigger, menu]) {
      element.style.top = up ? 'auto' : '0'; element.style.bottom = up ? '0' : 'auto';
      element.style.left = end ? 'auto' : '0'; element.style.right = end ? '0' : 'auto';
    }
    trigger.style.width = `${w0}px`; trigger.style.height = `${h0}px`;
  }
  function render() {
    const { w0, h0, r0, w1, h1, r1, up, end } = rest;
    const width = Math.max(1, lerp(w0, w1, p)), height = Math.max(1, lerp(h0, h1, p));
    shell.style.width = `${width}px`; shell.style.height = `${height}px`;
    shell.style.borderRadius = `${Math.max(0, Math.min(lerp(r0, r1, p), width / 2, height / 2))}px`;
    shell.style.left = `${end ? w0 - width : 0}px`; shell.style.top = `${up ? h0 - height : 0}px`;
    const eased = clamp(p);
    trigger.style.opacity = clamp(1 - eased * 2.6); menu.style.opacity = clamp((eased - 0.28) / 0.5);
    // Hidden only while open(ing): on the way back the trigger must be focusable at once.
    trigger.style.visibility = target === 1 && eased > 0.42 ? 'hidden' : '';
    root.style.setProperty('--morph-progress', eased.toFixed(4));
    // One call updates the recipe and rebuilds geometry-derived optics for this frame.
    handle.configure({ material: {
      blur: lerp(rest.blur, openMaterial.blur ?? rest.blur, eased),
      tint: lerp(rest.tint, openMaterial.tint ?? rest.tint, eased),
    } });
  }
  function settleClosed() {
    menu.hidden = true;
    for (const element of [shell, trigger, menu]) {
      for (const name of ['width', 'height', 'border-radius', 'left', 'top', 'right', 'bottom', 'opacity', 'visibility']) element.style.removeProperty(name);
    }
    root.style.removeProperty('width'); root.style.removeProperty('height'); root.style.removeProperty('--morph-progress');
    delete root.dataset.morphActive;
    handle.configure({ material: { blur: null, tint: null } });
    rest = null;
  }
  function tick(now) {
    frame = 0;
    const dt = Math.min(0.064, Math.max(0.001, (now - last) / 1000));
    last = now;
    ({ p, v } = stepSpring({ p, v }, target, dt, stiffness, damping));
    if (Math.abs(p - target) < 0.0015 && Math.abs(v) < 0.02) { p = target; v = 0; }
    render();
    if (p === target && v === 0) { if (target === 0) settleClosed(); return; }
    frame = requestAnimationFrame(tick);
  }
  function go(next) {
    if (destroyed || target === next) return;
    if (!rest) measure();
    target = next;
    trigger.setAttribute('aria-expanded', String(next === 1));
    menu.inert = next === 0;
    onToggle(next === 1);
    if (motion.matches) {
      // Reduced motion: the final state is applied at once; nothing animates.
      cancelAnimationFrame(frame); frame = 0; p = next; v = 0;
      render(); if (next === 0) settleClosed();
      return;
    }
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }
  const focusItem = index => { const list = items(); list.at(index)?.focus({ preventScroll: true }); };
  function open(focus = 0) { go(1); if (focus !== null) focusItem(focus); }
  function close({ restoreFocus = true } = {}) {
    const inside = menu.contains(document.activeElement);
    go(0);
    // The trigger is hidden while its content is faded out; reveal before focusing.
    if (restoreFocus && inside) { trigger.style.visibility = ''; trigger.focus({ preventScroll: true }); }
  }
  trigger.addEventListener('click', () => (target === 1 ? close() : open()), { signal });
  trigger.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); open(event.key === 'ArrowDown' ? 0 : -1); }
  }, { signal });
  menu.addEventListener('keydown', event => {
    const list = items(), current = list.indexOf(document.activeElement);
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); return; }
    if (event.key === 'Tab') { close({ restoreFocus: false }); return; }
    let next = null;
    if (event.key === 'ArrowDown') next = (current + 1) % list.length;
    else if (event.key === 'ArrowUp') next = (current - 1 + list.length) % list.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = list.length - 1;
    else if (event.key.length === 1 && /\S/.test(event.key)) {
      const hit = [...list.slice(current + 1), ...list.slice(0, current + 1)]
        .find(item => item.textContent.trim().toLowerCase().startsWith(event.key.toLowerCase()));
      if (hit) next = list.indexOf(hit);
    }
    if (next !== null && list.length) { event.preventDefault(); list[next].focus({ preventScroll: true }); }
  }, { signal });
  menu.addEventListener('click', event => {
    const item = event.target.closest('[role^="menuitem"]');
    if (!item || !menu.contains(item) || item.disabled || item.getAttribute('aria-disabled') === 'true') return;
    onSelect(item);
    close();
  }, { signal });
  document.addEventListener('pointerdown', event => {
    if (target === 1 && !root.contains(event.target)) close({ restoreFocus: false });
  }, { signal, capture: true });
  root.addEventListener('focusout', event => {
    if (target === 1 && event.relatedTarget && !root.contains(event.relatedTarget)) close({ restoreFocus: false });
  }, { signal });
  addEventListener('resize', () => { if (target === 1) close({ restoreFocus: false }); }, { signal });
  motion.addEventListener('change', () => {
    if (motion.matches && frame) { cancelAnimationFrame(frame); frame = 0; p = target; v = 0; render(); if (target === 0) settleClosed(); }
  }, { signal });

  return {
    open: () => open(), close, toggle: () => (target === 1 ? close() : open()),
    /** The single animation state. `open` is the target, not the settled value. */
    get state() { return { progress: p, velocity: v, open: target === 1, settled: !frame }; },
    destroy() {
      if (destroyed) return;
      destroyed = true; abort.abort(); cancelAnimationFrame(frame); frame = 0;
      if (rest) { p = target = 0; v = 0; settleClosed(); }
      menu.inert = false;
      saved.forEach((entries, element) => entries.forEach(([name, value]) =>
        value === null ? element.removeAttribute(name) : element.setAttribute(name, value)));
      handle.destroy();
    },
  };
}
