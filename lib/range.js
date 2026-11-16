/**
 * Native range input owns value, keyboard behavior, hit testing, and dragging.
 * A plain white thumb is the resting control; its separate material is visible
 * only while a primary pointer is adjusting the input. No page-coordinate math
 * or gesture interception is needed, including when the host uses CSS zoom.
 */
export function createGlassRange(glass, input) {
  if (!(input instanceof HTMLInputElement) || input.type !== 'range' || !input.parentElement) {
    throw new TypeError('createGlassRange requires a mounted input[type="range"].');
  }
  const host = input.parentElement;
  const abort = new AbortController();
  const { signal } = abort;
  const attributes = ['data-lg-range', 'data-lg-range-adjusting', 'data-lg-range-keyboard'].map(
    (name) => [name, host.getAttribute(name)],
  );
  const properties = ['--lg-fraction', '--lg-value'].map((name) => [
    name,
    host.style.getPropertyValue(name),
    host.style.getPropertyPriority(name),
  ]);
  const hadStyle = host.hasAttribute('style');
  const thumb = document.createElement('span');
  thumb.className = 'lg-range-thumb';
  thumb.setAttribute('aria-hidden', 'true');
  const material = document.createElement('span');
  material.className = 'lg-range-material';
  material.setAttribute('aria-hidden', 'true');
  thumb.append(material);
  host.append(thumb);
  host.dataset.lgRange = '';
  host.removeAttribute('data-lg-range-adjusting');
  host.removeAttribute('data-lg-range-keyboard');
  const handle = glass.mount(material, {
    size: 'small',
    variant: 'regular',
    interactive: false,
    clarity: 0.8,
  });
  let pointerId = null;
  let keyboard = false;
  let destroyed = false;
  handle.setPresence(0, { immediate: true });

  function update() {
    if (destroyed) return;
    const min = input.min !== '' && Number.isFinite(Number(input.min)) ? Number(input.min) : 0;
    const max = input.max !== '' && Number.isFinite(Number(input.max)) ? Number(input.max) : 100;
    const value = Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : min;
    const fraction = max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0;
    host.style.setProperty('--lg-fraction', String(fraction));
    host.style.setProperty('--lg-value', `${fraction * 100}%`);
    if (input.matches(':disabled')) finishAdjustment();
  }
  function finishAdjustment(event) {
    if (event && 'pointerId' in event && pointerId !== event.pointerId) return;
    pointerId = null;
    host.removeAttribute('data-lg-range-adjusting');
    // Hiding the optical subtree, rather than fading the whole thumb, preserves
    // the quiet white silhouette immediately on release/cancel.
    handle.setPresence(0, { immediate: true });
  }
  function keyboardCue(enabled) {
    host.toggleAttribute('data-lg-range-keyboard', enabled && document.activeElement === input);
  }
  input.addEventListener('input', update, { signal });
  input.addEventListener('change', update, { signal });
  input.addEventListener(
    'pointerdown',
    (event) => {
      if (
        input.matches(':disabled') ||
        !event.isPrimary ||
        event.button !== 0 ||
        pointerId !== null
      )
        return;
      keyboard = false;
      keyboardCue(false);
      pointerId = event.pointerId;
      host.dataset.lgRangeAdjusting = '';
      handle.refresh();
      handle.reveal();
      // Do not preventDefault or take pointer capture: the native range retains
      // its normal track clicks, dragging, touch behavior, and keyboard semantics.
    },
    { signal },
  );
  document.addEventListener(
    'pointerdown',
    () => {
      keyboard = false;
      keyboardCue(false);
    },
    { capture: true, signal },
  );
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, finishAdjustment, { capture: true, signal });
  }
  input.addEventListener('lostpointercapture', finishAdjustment, { signal });
  window.addEventListener('blur', () => finishAdjustment(), { signal });
  window.addEventListener('pagehide', () => finishAdjustment(), { signal });
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) finishAdjustment();
    },
    { signal },
  );
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Tab') keyboard = true;
    },
    { capture: true, signal },
  );
  input.addEventListener('focus', () => keyboardCue(keyboard), { signal });
  input.addEventListener(
    'blur',
    () => {
      keyboardCue(false);
      finishAdjustment();
    },
    { signal },
  );
  input.addEventListener(
    'keydown',
    (event) => {
      if (
        [
          'ArrowLeft',
          'ArrowRight',
          'ArrowUp',
          'ArrowDown',
          'Home',
          'End',
          'PageUp',
          'PageDown',
        ].includes(event.key)
      ) {
        keyboard = true;
        finishAdjustment();
        keyboardCue(true);
      }
    },
    { signal },
  );
  const observer = new MutationObserver(update);
  observer.observe(input, {
    attributes: true,
    attributeFilter: ['min', 'max', 'value', 'disabled'],
  });
  update();
  return {
    update,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      abort.abort();
      observer.disconnect();
      handle.destroy();
      thumb.remove();
      for (const [name, value] of attributes) {
        value === null ? host.removeAttribute(name) : host.setAttribute(name, value);
      }
      for (const [name, value, priority] of properties) {
        value ? host.style.setProperty(name, value, priority) : host.style.removeProperty(name);
      }
      if (!hadStyle && !host.getAttribute('style')) host.removeAttribute('style');
    },
  };
}
