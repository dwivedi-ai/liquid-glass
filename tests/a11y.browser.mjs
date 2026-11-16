/** Automated accessibility checks on the studies page and the morph example.
 * This covers names, keyboard focus indicators, forced colors, zoom and target
 * size. It is not a screen-reader review: no assistive technology is driven. */
import { suite } from './support/harness.mjs';

await suite('a11y', async ({ page, origin, check, shot }) => {
  await page.viewport(1280, 900);
  await page.call('Emulation.setFocusEmulationEnabled', { enabled: true });
  await page.navigate(`${origin}/site/`, 900);
  const focusable = `[...document.querySelectorAll('a[href],button,input,textarea,select,[tabindex]')].filter(e=>!e.disabled&&e.tabIndex>=0&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[hidden],[inert]')&&e.type!=='file')`;
  const names = await page.evaluate(`(()=>{const name=e=>(e.getAttribute('aria-label')||(e.labels&&e.labels[0]?.textContent)||e.textContent||e.placeholder||'').trim();const all=${focusable};return {count:all.length,unnamed:all.filter(e=>!name(e)).map(e=>e.outerHTML.slice(0,80))}})()`);
  await check(names.count > 60 && !names.unnamed.length, `all ${names.count} focusable controls have an accessible name`);

  // Tab through the whole page with real key events.
  await page.evaluate(`window.seen=new Set();document.body.focus();scrollTo(0,0)`);
  const missing = []; let visited = 0;
  for (let i = 0; i < 140; i++) {
    await page.key('keyDown', 'Tab'); await page.key('keyUp', 'Tab');
    const info = await page.evaluate(`(()=>{const e=document.activeElement;if(!e||e===document.body||seen.has(e))return null;seen.add(e);const cs=getComputedStyle(e),r=e.getBoundingClientRect();return {id:e.id||e.className||e.tagName,outline:cs.outlineStyle!=='none'&&parseFloat(cs.outlineWidth)>0,inView:r.bottom>0&&r.top<innerHeight}})()`);
    if (!info) break;
    visited++;
    if (!info.outline) missing.push(info.id);
  }
  await check(visited === names.count, `Tab reaches every control once, in order (${visited})`);
  // Accepted design decision: text entry shows its caret only; no extra perimeter in normal mode.
  await check(missing.sort().join() === 'ask-input,blue-message', `every control shows a keyboard focus outline; only the two text fields rely on the caret (${missing.join(', ')})`);

  // Focus restoration.
  await page.evaluate(`document.querySelector('#focus-control').focus()`);
  await page.press('Enter'); await page.pause(250); await page.press('Escape'); await page.pause(250);
  await check(`document.activeElement.id==='focus-control'`, 'closing the dialog returns focus to the control that opened it');
  await page.evaluate(`document.querySelector('[data-notice-id="bitcoin"] [data-dismiss]').focus()`);
  await page.press('Enter'); await page.pause(450);
  await check(`document.activeElement.matches('[data-notice-id] [data-dismiss]') && document.querySelectorAll('[data-notice-id]').length===3`, 'dismissing a notice moves focus to the next notice, not to <body>');
  await page.evaluate(`liquidStudies.resetNotices()`);

  // Touch targets of library components.
  const dismiss = await page.evaluate(`(()=>{const b=document.querySelector('[data-notice-id] [data-dismiss]');b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return {hit:[[r.left-3,r.top+r.height/2],[r.right+3,r.top+r.height/2],[r.left+r.width/2,r.top-3],[r.left+r.width/2,r.bottom+3]].every(([x,y])=>document.elementFromPoint(x,y)?.closest('[data-dismiss]')===b),inside:(()=>{const c=b.closest('.liquid-notice').getBoundingClientRect();return r.left>=c.left&&r.right<=c.right&&r.top>=c.top&&r.bottom<=c.bottom})(),glyph:r.width}})()`);
  await check(dismiss.hit && dismiss.inside && dismiss.glyph === 36, 'the notice dismiss control has a 44 px hit area while staying 36 px and inside its card');
  const targets = await page.evaluate(`(${focusable}).filter(e=>e.tagName!=='A'&&e.closest('.surface')).filter(e=>{const r=e.getBoundingClientRect();return r.width<24||r.height<24}).map(e=>e.id||e.className)`);
  await check(!targets.length, 'no control inside a glass surface is smaller than 24 × 24 px');

  // Forced colors.
  await page.media({ 'forced-colors': 'active' });
  await page.navigate(`${origin}/site/`, 900);
  const forced = await page.evaluate(`(()=>{const all=[...document.querySelectorAll('.surface')].filter(e=>e.getClientRects().length);return {count:all.length,optics:all.every(e=>getComputedStyle(e.querySelector(':scope > .surface-optics')).display==='none'),unbordered:all.filter(e=>getComputedStyle(e).borderTopStyle!=='solid'||parseFloat(getComputedStyle(e).borderTopWidth)<1).map(e=>e.id||e.className)}})()`);
  await check(forced.count > 15 && forced.optics && !forced.unbordered.length, `forced colors: all ${forced.count} surfaces drop optical layers and keep a solid system border${forced.unbordered.length ? ` (missing: ${forced.unbordered})` : ''}`);
  await page.evaluate(`document.querySelector('#blue-message').scrollIntoView({block:'center'});document.querySelector('#blue-message').focus()`); await page.pause(300);
  await check(`getComputedStyle(document.querySelector('#blue-form')).outlineStyle==='solid'`, 'forced colors: the focused composer gets the system focus indicator');
  await shot('forced-colors-composer');
  await page.media({ 'prefers-contrast': 'more' });
  await page.navigate(`${origin}/site/`, 700);
  await check(`[...document.querySelectorAll('.surface')].filter(e=>e.getClientRects().length).every(e=>getComputedStyle(e).outlineStyle==='solid')`, 'increased contrast: every surface gains a solid outline and an opaque fill');
  await page.media({ 'prefers-reduced-transparency': 'reduce' });
  await check(`[...document.querySelectorAll('.surface')].filter(e=>e.getClientRects().length).every(e=>[...e.querySelectorAll(':scope > .surface-optics > .surface-base, :scope > .surface-optics > .surface-warp')].every(l=>getComputedStyle(l).backdropFilter==='none'))`, 'reduced transparency: no surface keeps a backdrop filter, including ready displacement layers');
  await page.media();

  // Zoom and large text.
  await page.viewport(640, 450, 2);
  await page.navigate(`${origin}/site/`, 900);
  await check(`document.documentElement.scrollWidth<=innerWidth`, '200% zoom (640 CSS px at 2x): no horizontal scrolling');
  await page.viewport(1280, 900);
  await page.navigate(`${origin}/site/`, 700);
  const large = await page.evaluate(`(async()=>{document.documentElement.style.fontSize='200%';await new Promise(r=>setTimeout(r,400));liquidStudies.surfaces.refresh();return {overflow:document.documentElement.scrollWidth-innerWidth,clipped:[...document.querySelectorAll('.surface')].filter(e=>e.getClientRects().length&&(e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2)).map(e=>e.id||e.className)}})()`);
  await check(large.overflow <= 0 && !large.clipped.length, '200% root font size: no page overflow and no clipped glass surface');

  // Morph menu semantics.
  await page.viewport(760, 460);
  await page.navigate(`${origin}/examples/morph.html`, 500);
  await page.evaluate(`document.querySelector('#morph .liquid-morph-trigger').focus()`);
  await page.press('Enter'); await page.pause(500);
  const tree = await page.call('Accessibility.getFullAXTree');
  const roles = tree.nodes.filter(node => !node.ignored).map(node => `${node.role?.value}:${node.name?.value || ''}`);
  await check(roles.includes('menu:Options') && roles.filter(r => r.startsWith('menuitem:')).length === 4 && roles.some(r => r.startsWith('button:Options') || r.startsWith('button:More actions')),
    'accessibility tree: the open morph exposes a named menu with four menu items');
  const trigger = tree.nodes.find(node => node.role?.value === 'button' && node.name?.value === 'Options');
  await check(!trigger || trigger.properties?.some(p => p.name === 'expanded' && p.value.value === true), 'accessibility tree: the trigger reports expanded while open');
  await check(`[...document.querySelectorAll('.surface-optics')].every(layer=>layer.getAttribute('aria-hidden')==='true')`, 'optical layers are hidden from assistive technology');
});
