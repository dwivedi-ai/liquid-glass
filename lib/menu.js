/**
 * Materialization uses a small uniform lift around the final optical shape.
 * The material keeps its radius and full opacity; foreground fades separately.
 * This is deliberately not a trigger-to-menu shared-geometry morph.
 */
let menuSerial = 0;

export function createGlassMenu(glass, trigger, panel) {
  const abort = new AbortController();
  const { signal } = abort;
  const snapshot = (element, names) => names.map((name) => [name, element.getAttribute(name)]);
  const restore = (element, attributes) =>
    attributes.forEach(([name, value]) =>
      value === null ? element.removeAttribute(name) : element.setAttribute(name, value),
    );
  const triggerAttributes = snapshot(trigger, ['aria-haspopup', 'aria-expanded', 'aria-controls']);
  const panelAttributes = snapshot(panel, [
    'role',
    'id',
    'hidden',
    'inert',
    'data-lg-menu',
    'data-lg-menu-input',
    'data-lg-appearance',
    'data-lg-motion',
    'data-lg-contrast',
  ]);
  const ownedStyles = ['left', 'top', 'max-width', 'color'];
  const panelStyles = ownedStyles.map((name) => [
    name,
    panel.style.getPropertyValue(name),
    panel.style.getPropertyPriority(name),
  ]);
  const panelHadStyle = panel.hasAttribute('style');
  const originalItems = new Map(
    [...panel.querySelectorAll('[role="menuitem"]')].map((item) => [
      item,
      item.getAttribute('tabindex'),
    ]),
  );
  const content = document.createElement('div');
  content.className = 'lg-menu-content';
  content.append(...panel.childNodes);
  const material = document.createElement('div');
  material.className = 'lg-menu-material';
  material.setAttribute('aria-hidden', 'true');
  panel.append(material, content);
  panel.dataset.lgMenu = '';
  panel.hidden = true;
  panel.setAttribute('role', 'menu');
  panel.id ||= `liquid-menu-${++menuSerial}`;
  trigger.setAttribute('aria-haspopup', 'menu');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', panel.id);
  const handle = glass.mount(material, { size: 'large', appearance: 'light', interactive: false });
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const duration = 240;
  let desiredOpen = false;
  let destroyed = false;
  let tracks = [];
  let geometry = null;
  let typeahead = '';
  let typeaheadTimer = 0;

  const items = () =>
    [...content.querySelectorAll('[role="menuitem"]')].filter(
      (item) =>
        !item.matches(':disabled, [aria-disabled="true"], [hidden]') &&
        item.getClientRects().length,
    );
  const reduceMotion = () => glass.getPreferences().motion;
  function focusItem(index) {
    const list = items();
    if (!list.length) return;
    const normalized = (index + list.length) % list.length;
    list.forEach((item, i) => {
      item.tabIndex = i === normalized ? 0 : -1;
    });
    const item = list[normalized];
    item.focus({ preventScroll: true });
    // Keep keyboard navigation within the menu's own scroll container.
    if (item.offsetTop < content.scrollTop) content.scrollTop = item.offsetTop;
    else if (item.offsetTop + item.offsetHeight > content.scrollTop + content.clientHeight)
      content.scrollTop = item.offsetTop + item.offsetHeight - content.clientHeight;
  }
  function cancelTracks() {
    tracks.forEach((track) => {
      track.onfinish = null;
      track.cancel();
    });
    tracks = [];
  }
  function finish() {
    cancelTracks();
    if (desiredOpen) {
      handle.setPresence(1, { immediate: true });
      material.style.transform = 'none';
      content.style.opacity = '1';
      content.style.transform = 'none';
      panel.inert = false;
      // Resolve any source sampling after the final transform has settled.
      handle.refresh();
    } else {
      panel.hidden = true;
      panel.inert = true;
      content.style.opacity = '0';
    }
  }
  function reflectPreferences() {
    panel.dataset.lgAppearance = material.dataset.lgAppearance || 'light';
    panel.dataset.lgMotion = material.dataset.lgMotion || 'full';
    panel.dataset.lgContrast = material.dataset.lgContrast || 'normal';
    panel.style.color = getComputedStyle(material).color;
    if (tracks.length && reduceMotion()) finish();
  }
  const observer = new MutationObserver(reflectPreferences);
  observer.observe(material, {
    attributes: true,
    attributeFilter: [
      'data-lg-appearance',
      'data-lg-motion',
      'data-lg-contrast',
      'data-lg-transparency',
    ],
  });
  media.addEventListener(
    'change',
    () => {
      if (tracks.length && reduceMotion()) finish();
    },
    { signal },
  );

  function place() {
    const viewport = window.visualViewport;
    const vx = viewport?.offsetLeft || 0,
      vy = viewport?.offsetTop || 0;
    const vw = viewport?.width || innerWidth,
      vh = viewport?.height || innerHeight;
    const margin = 12,
      gap = 8;
    // Fixed coordinates are viewport units; CSS zoom changes the element's
    // layout units. Convert once so zoom cannot create false overflow.
    const zoom =
      panel.getBoundingClientRect().width / parseFloat(getComputedStyle(panel).width) || 1;
    panel.style.maxWidth = `${Math.max(1, (vw - margin * 2) / zoom)}px`;
    content.style.maxHeight = '';
    const r = trigger.getBoundingClientRect();
    // Originating toolbar is part of the placement exclusion area, so the menu
    // does not finish on top of adjacent navigation controls.
    const toolbar = trigger.closest('[role="toolbar"], nav, .main-nav, .lg-toolbar');
    const bar = toolbar?.getBoundingClientRect() || r;
    const lowerEdge = Math.max(r.bottom, bar.bottom),
      upperEdge = Math.min(r.top, bar.top);
    const below = Math.max(0, vy + vh - margin - lowerEdge - gap);
    const above = Math.max(0, upperEdge - gap - vy - margin);
    const naturalHeight = panel.getBoundingClientRect().height;
    const goesBelow = below >= naturalHeight || below >= above;
    const available = goesBelow ? below : above;
    const style = getComputedStyle(panel);
    const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    content.style.maxHeight = `${Math.max(1, available / zoom - padding)}px`;
    const bounds = panel.getBoundingClientRect();
    const left = Math.max(
      vx + margin,
      Math.min(r.right - bounds.width, vx + vw - margin - bounds.width),
    );
    const top = goesBelow ? lowerEdge + gap : upperEdge - gap - bounds.height;
    panel.style.left = `${left / zoom}px`;
    panel.style.top = `${Math.max(vy + margin, top) / zoom}px`;
    const final = panel.getBoundingClientRect();
    const anchorX = Math.max(0, Math.min(final.width, r.left + r.width / 2 - final.left));
    material.style.transformOrigin = `${anchorX / zoom}px ${goesBelow ? 0 : final.height / zoom}px`;
    geometry = {
      transform: `translateY(${goesBelow ? -6 : 6}px) scale(.96)`,
      contentOffset: goesBelow ? '-4px' : '4px',
    };
  }
  function makeTracks(atEnd) {
    const timing = { duration, fill: 'both', easing: 'cubic-bezier(.22,.8,.22,1)' };
    tracks = [
      material.animate([{ transform: geometry.transform }, { transform: 'none' }], timing),
      content.animate(
        [
          { opacity: 0, transform: `translateY(${geometry.contentOffset})`, offset: 0 },
          { opacity: 0, transform: `translateY(${geometry.contentOffset})`, offset: 0.18 },
          { opacity: 1, transform: 'none', offset: 0.8 },
          { opacity: 1, transform: 'none', offset: 1 },
        ],
        timing,
      ),
    ];
    tracks.forEach((track) => {
      track.pause();
      track.currentTime = atEnd ? duration : 0;
    });
    tracks[0].onfinish = finish;
  }
  function travel(opening) {
    if (reduceMotion() || typeof material.animate !== 'function') {
      finish();
      return;
    }
    if (!tracks.length) makeTracks(!opening);
    const current = tracks[0].currentTime || 0;
    if ((!opening && current <= 0) || (opening && current >= duration)) {
      finish();
      return;
    }
    tracks.forEach((track) => {
      track.currentTime = current;
      track.updatePlaybackRate(opening ? 1 : -1);
      track.play();
    });
  }
  function show({ last = false } = {}) {
    if (destroyed) return;
    if (desiredOpen) {
      focusItem(last ? items().length - 1 : 0);
      return;
    }
    panel.dataset.lgMenuInput ||= 'keyboard';
    const reopening = !panel.hidden;
    desiredOpen = true;
    panel.hidden = false;
    panel.inert = false;
    trigger.setAttribute('aria-expanded', 'true');
    if (!reopening) {
      // Read the resolved material ancestor, not the source scene's guess.
      const appearance =
        trigger.closest('[data-lg-appearance]')?.dataset.lgAppearance ||
        panel.getAttribute('data-glass-appearance') ||
        'light';
      handle.configure({ appearance });
      place();
      handle.refresh();
      reflectPreferences();
      handle.reveal();
    } else {
      handle.setPresence(1);
    }
    travel(true);
    focusItem(last ? items().length - 1 : 0);
  }
  function close({ restoreFocus = true } = {}) {
    if (destroyed || !desiredOpen) return;
    desiredOpen = false;
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus({ preventScroll: true });
    panel.inert = true;
    handle.setPresence(0);
    travel(false);
  }
  function tabOut(backwards) {
    const focusable = [
      ...document.querySelectorAll('a[href], button, input, select, textarea, [tabindex]'),
    ].filter(
      (element) =>
        element.tabIndex >= 0 &&
        !element.matches(':disabled') &&
        !element.closest('[inert]') &&
        !panel.contains(element) &&
        element.getClientRects().length &&
        getComputedStyle(element).visibility !== 'hidden',
    );
    const index = focusable.indexOf(trigger);
    const next = focusable[index + (backwards ? -1 : 1)];
    close({ restoreFocus: false });
    (next || trigger).focus({ preventScroll: true });
  }
  trigger.addEventListener(
    'click',
    (event) => {
      panel.dataset.lgMenuInput = event.detail > 0 ? 'pointer' : 'keyboard';
      desiredOpen ? close() : show();
    },
    { signal },
  );
  trigger.addEventListener(
    'keydown',
    (event) => {
      panel.dataset.lgMenuInput = 'keyboard';
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        show({ last: event.key === 'ArrowUp' });
      } else if (event.key === 'Escape' && desiredOpen) {
        event.preventDefault();
        close();
      }
    },
    { signal },
  );
  panel.addEventListener(
    'keydown',
    (event) => {
      panel.dataset.lgMenuInput = 'keyboard';
      const list = items(),
        index = list.indexOf(document.activeElement);
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
      } else if (event.key === 'Tab') {
        event.preventDefault();
        tabOut(event.shiftKey);
      } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        focusItem(
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? list.length - 1
              : index + (event.key === 'ArrowDown' ? 1 : -1),
        );
      } else if (
        event.key.length === 1 &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        event.key !== ' '
      ) {
        clearTimeout(typeaheadTimer);
        typeahead += event.key.toLocaleLowerCase();
        const ordered = [...list.slice(index + 1), ...list.slice(0, index + 1)];
        const match = ordered.find((item) =>
          item.textContent.trim().toLocaleLowerCase().startsWith(typeahead),
        );
        if (match) focusItem(list.indexOf(match));
        typeaheadTimer = setTimeout(() => {
          typeahead = '';
        }, 650);
      }
    },
    { signal },
  );
  panel.addEventListener(
    'pointermove',
    (event) => {
      if (!desiredOpen || panel.inert || event.pointerType === 'touch') return;
      panel.dataset.lgMenuInput = 'pointer';
      const bounds = panel.getBoundingClientRect();
      handle.setLight(
        -0.45 + ((event.clientX - bounds.left) / bounds.width) * 0.35,
        -0.65 + ((event.clientY - bounds.top) / bounds.height) * 0.3,
      );
      const item = event.target instanceof Element && event.target.closest('[role="menuitem"]');
      const index = items().indexOf(item);
      if (index >= 0 && document.activeElement !== item) focusItem(index);
    },
    { signal },
  );
  panel.addEventListener(
    'click',
    (event) => {
      const item = event.target instanceof Element && event.target.closest('[role="menuitem"]');
      if (item && !item.matches(':disabled, [aria-disabled="true"]')) close();
    },
    { signal },
  );
  document.addEventListener(
    'pointerdown',
    (event) => {
      if (desiredOpen && !panel.contains(event.target) && !trigger.contains(event.target))
        close({ restoreFocus: false });
    },
    { signal },
  );
  document.addEventListener(
    'focusin',
    (event) => {
      if (desiredOpen && !panel.contains(event.target) && !trigger.contains(event.target))
        close({ restoreFocus: false });
    },
    { signal },
  );
  window.addEventListener('resize', () => close(), { signal });
  window.addEventListener(
    'scroll',
    (event) => {
      if (!(event.target instanceof Node) || !panel.contains(event.target))
        close({ restoreFocus: false });
    },
    { passive: true, capture: true, signal },
  );
  window.visualViewport?.addEventListener('resize', () => close(), { signal });
  return {
    open: () => show(),
    close,
    destroy() {
      if (destroyed) return;
      if (panel.contains(document.activeElement)) trigger.focus({ preventScroll: true });
      destroyed = true;
      abort.abort();
      observer.disconnect();
      cancelTracks();
      clearTimeout(typeaheadTimer);
      handle.destroy();
      content.replaceWith(...content.childNodes);
      material.remove();
      restore(trigger, triggerAttributes);
      restore(panel, panelAttributes);
      for (const [name, value, priority] of panelStyles) {
        value ? panel.style.setProperty(name, value, priority) : panel.style.removeProperty(name);
      }
      if (!panelHadStyle && !panel.getAttribute('style')) panel.removeAttribute('style');
      for (const [item, tabIndex] of originalItems) {
        tabIndex === null
          ? item.removeAttribute('tabindex')
          : item.setAttribute('tabindex', tabIndex);
      }
    },
  };
}
