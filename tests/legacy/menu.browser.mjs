/**
 * Regressions for the legacy createGlassMenu controller. Start a scratch Chrome
 * CDP session and the static server; CDP_PORT and SITE_URL (origin) override the
 * defaults. This test adds and removes an isolated fixture inside
 * tests/fixtures/legacy-stage.html, which supplies only the library CSS.
 */
import assert from 'node:assert/strict';
const port = process.env.CDP_PORT || 9224;
const site = `${(process.env.SITE_URL || 'http://127.0.0.1:4340').replace(/\/$/, '')}/tests/fixtures/legacy-stage.html`;
const targets = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) =>
  response.json(),
);
const target = targets.find((candidate) => candidate.type === 'page');
assert.ok(target, 'A scratch Chrome page must be open.');
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }));
let serial = 0;
const pending = new Map();
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    message.error ? reject(new Error(message.error.message)) : resolve(message.result);
  }
});
const call = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++serial;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });

async function exerciseMenu() {
  const { createGlass } = await import('/lib/glass.js');
  const { createGlassMenu } = await import('/lib/menu.js');
  const toolbar = document.createElement('nav');
  toolbar.setAttribute('role', 'toolbar');
  toolbar.style.cssText =
    'position:fixed;left:200px;top:80px;width:400px;height:80px;z-index:9999;padding:10px';
  const trigger = document.createElement('button');
  trigger.textContent = 'Fixture menu';
  trigger.dataset.lgAppearance = 'dark';
  trigger.style.cssText = 'height:40px;width:120px;border-radius:20px';
  const next = document.createElement('button');
  next.textContent = 'Next control';
  toolbar.append(trigger, next);
  const panel = document.createElement('div');
  panel.className = 'lg-menu';
  panel.hidden = true;
  panel.style.cssText = 'left:1px;color:red;z-index:10000';
  panel.innerHTML =
    '<button role="menuitem">First action</button><button role="menuitem">Second action</button>';
  document.body.append(toolbar, panel);
  const manager = createGlass({
    sampleBackdrop: () => ({ luminance: 0.9, density: 0, color: [220, 220, 220] }),
  });
  manager.setPreferences({ motion: false });
  const menu = createGlassMenu(manager, trigger, panel);
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const results = {};
  try {
    menu.open();
    const material = panel.querySelector('.lg-menu-material');
    const animation = material
      .getAnimations()
      .find((track) => track.effect.getKeyframes().some((frame) => frame.transform));
    const keyframes = animation.effect.getKeyframes();
    results['materialization never animates optical radius or material opacity'] = keyframes.every(
      (frame) => !('borderRadius' in frame) && !('opacity' in frame),
    );
    results['material uses a restrained uniform lift rather than a stretched trigger shape'] =
      keyframes[0].transform.includes('scale(0.96)') ||
      keyframes[0].transform.includes('scale(.96)');
    results['materialization finishes within 240 milliseconds'] =
      animation.effect.getTiming().duration <= 240;
    await wait(440);
    results['resting menu clears the complete toolbar'] =
      panel.getBoundingClientRect().top >= toolbar.getBoundingClientRect().bottom + 7;
    results['large material inherits dark trigger despite light scene sample'] =
      panel.dataset.lgAppearance === 'dark' &&
      panel.querySelector('.lg-menu-material').dataset.lgAppearance === 'dark';
    results['settled foreground has no scaling transform'] =
      getComputedStyle(panel.querySelector('.lg-menu-content')).transform === 'none';
    results['opening places focus in the menu'] = panel.contains(document.activeElement);
    results['settled menu releases animation tracks'] =
      panel.getAnimations({ subtree: true }).length === 0;
    const hoverItem = panel.querySelectorAll('[role="menuitem"]')[1];
    hoverItem.dispatchEvent(
      new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }),
    );
    results['pointer hover moves the active row without a second focused selection'] =
      document.activeElement === hoverItem;
    results['pointer hover does not paint a second surface'] =
      getComputedStyle(hoverItem).backgroundColor === 'rgba(0, 0, 0, 0)' &&
      panel.dataset.lgMenuInput === 'pointer';
    hoverItem.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    results['keyboard selection remains visible independently of pointer hover'] =
      panel.dataset.lgMenuInput === 'keyboard' &&
      getComputedStyle(document.activeElement).textDecorationLine.includes('underline');
    const pixels = panel.querySelector('canvas').toDataURL();
    manager.refresh();
    results['settled optical field already matches final radius'] =
      pixels === panel.querySelector('canvas').toDataURL();
    menu.close();
    await wait(50);
    menu.open();
    await wait(50);
    menu.close();
    await wait(35);
    menu.open();
    await wait(440);
    results['repeated interrupted reversal reaches the requested open state'] =
      !panel.hidden && trigger.getAttribute('aria-expanded') === 'true';
    panel
      .querySelector('button')
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await wait(400);
    results['Escape closes and restores trigger focus'] =
      panel.hidden && document.activeElement === trigger;
    menu.open();
    await wait(50);
    manager.setPreferences({ motion: true });
    await wait(40);
    results['Reduce Motion settles an in-flight transition'] =
      !panel.hidden && panel.getAnimations({ subtree: true }).length === 0;
    panel
      .querySelector('button')
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    await wait(20);
    results['Tab exits to the control following the trigger'] =
      panel.hidden && document.activeElement === next;
    menu.open();
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await wait(20);
    results['outside pointer closes the menu'] = panel.hidden;
    document.body.style.zoom = '2';
    menu.open();
    await wait(40);
    const zoomBounds = panel.getBoundingClientRect(),
      scroller = panel.querySelector('.lg-menu-content');
    results['200% CSS zoom preserves available menu space without false scrolling'] =
      scroller.scrollHeight <= scroller.clientHeight &&
      zoomBounds.top >= 0 &&
      zoomBounds.bottom <= innerHeight &&
      zoomBounds.right <= innerWidth;
    document.body.style.zoom = '';
    panel.style.backgroundColor = 'pink';
    menu.destroy();
    results['destroy restores owned attributes and styles while preserving later host styles'] =
      panel.hidden &&
      !panel.querySelector('.lg-menu-material, .lg-menu-content') &&
      panel.style.left === '1px' &&
      panel.style.color === 'red' &&
      panel.style.backgroundColor === 'pink' &&
      !trigger.hasAttribute('aria-expanded');
    return results;
  } finally {
    document.body.style.zoom = '';
    menu.destroy();
    manager.destroy();
    toolbar.remove();
    panel.remove();
  }
}

try {
  await call('Emulation.setDeviceMetricsOverride', {
    width: 1200,
    height: 900,
    deviceScaleFactor: 1,
    mobile: false,
  });
  await call('Emulation.setEmulatedMedia', { features: [] });
  // Headless pages are unfocused by default, so :focus never matches and the
  // keyboard-selection style could not be observed at all.
  await call('Emulation.setFocusEmulationEnabled', { enabled: true });
  await call('Page.navigate', { url: site });
  await new Promise((resolve) => setTimeout(resolve, 800));
  const response = await call('Runtime.evaluate', {
    expression: `(${exerciseMenu.toString()})()`,
    awaitPromise: true,
    returnByValue: true,
  });
  if (response.exceptionDetails)
    throw new Error(
      response.exceptionDetails.exception?.description || response.exceptionDetails.text,
    );
  const results = response.result.value;
  const failed = [];
  for (const [description, passed] of Object.entries(results)) {
    if (passed) console.log(`✓ ${description}`);
    else {
      failed.push(description);
      console.log(`✗ ${description}`);
    }
  }
  const total = Object.keys(results).length;
  assert.equal(failed.length, 0, `${failed.length} of ${total} menu checks failed: ${failed.join('; ')}`);
  console.log(`${total} menu browser checks passed, 0 known failures, 0 retired.`);
} finally {
  socket.close();
}
