/** Browser-local UI prototype. Sample content is explicit; no model API, file
 * upload or microphone capture is hidden behind the interface. */
import { createSurfaces } from '../../lib/surface.js';
import { mark } from './mark.js';

const paths = {
  sidebar: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 4v16"/>',
  compose: '<path d="M12 4H6a3 3 0 0 0-3 3v11a3 3 0 0 0 3 3h11a3 3 0 0 0 3-3v-6M16 3l5 5M10 14l-1 4 4-1L22 8a2 2 0 0 0-5-5z"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>',
  library: '<rect x="4" y="5" width="16" height="16" rx="3"/><path d="M7 2h10M4 10h16"/>',
  chevrons: '<path d="m8 8 4-4 4 4m-8 8 4 4 4-4"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  temporary: '<path d="M8 3a9 9 0 1 1-5 9M3 4v5h5"/><path d="M12 7v5l3 2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"/>',
  moon: '<path d="M20 15.5A9 9 0 0 1 8.5 4 9 9 0 1 0 20 15.5Z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  sliders: '<path d="M4 7h5m4 0h7M4 17h9m4 0h3"/><circle cx="11" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>',
  mic: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2m-7 9v3m-3 0h6"/>',
  wave: '<path d="M4 10v4m4-8v12m4-15v18m4-15v12m4-8v4"/>',
  'arrow-up': '<path d="M12 19V5m-6 6 6-6 6 6"/>',
  sparkle: '<path d="m12 2 2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6Z"/>',
  book: '<path d="M12 5v16M3 3c4-1 7 0 9 2 2-2 5-3 9-2v16c-4-1-7 0-9 2-2-2-5-3-9-2Z"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m16 8-2.5 5.5L8 16l2.5-5.5Z"/>',
  thought: '<path d="M8 19H5l1-3a8 8 0 1 1 4 3"/><path d="M8 11h.01M12 11h.01M16 11h.01"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="3"/><path d="M15 5V4a2 2 0 0 0-2-2H5a3 3 0 0 0-3 3v8a2 2 0 0 0 2 2h1"/>',
  like: '<path d="M7 10v11H3V10Zm0 0 5-8c3 0 3 3 2 7h5a2 2 0 0 1 2 2l-2 8a2 2 0 0 1-2 2H7"/>',
  refresh: '<path d="M20 4v6h-6M4 20v-6h6M4.5 9a8 8 0 0 1 13-5L20 7M4 17l2.5 3a8 8 0 0 0 13-5"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8m-8 4h6"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  monitor: '<rect x="3" y="3" width="18" height="13" rx="3"/><path d="M12 16v5m-5 0h10"/>',
};
function icon(name) {
  if (name === 'mark') {
    return mark;
  }
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.sparkle}</svg>`;
}
const $ = selector => document.querySelector(selector);
const escape = text => String(text).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c]);
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));
const app = $('#app'), prompt = $('#prompt'), popover = $('#popover');
popover.innerHTML = '<div class="popover-content"></div>';
const surfaces = createSurfaces({
  renderer: new URLSearchParams(location.search).get('renderer') || 'auto',
  // A thin application lens: preserve the backdrop instead of whitening it.
  materials: { composer: { blur: 0.65, tint: 0.035 } },
  // Everything floats over the fixed wallpaper; naming it lets Firefox refract.
  backdrop: '.wallpaper',
});
const composer = $('#composer');
const composerSurface = surfaces.mount(composer);
const conversation = $('#conversation-scroll');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let textBlocks = [], density = 0, densityFrame = 0, lastFrame = 0;

// Message blocks are stacked in document order. Find the first overlapping
// block without measuring the entire history or waiting for observer delivery.
function measureText() {
  const box = composer.getBoundingClientRect();
  let start = 0, end = textBlocks.length;
  while (start < end) {
    const mid = Math.floor((start + end) / 2);
    if (textBlocks[mid].getBoundingClientRect().bottom <= box.top) start = mid + 1;
    else end = mid;
  }
  let area = 0;
  for (let i = start; i < textBlocks.length; i++) {
    const rect = textBlocks[i].getBoundingClientRect();
    if (rect.top >= box.bottom) break;
    const width = Math.max(0, Math.min(rect.right, box.right) - Math.max(rect.left, box.left));
    const height = Math.max(0, Math.min(rect.bottom, box.bottom) - Math.max(rect.top, box.top));
    area += width * height;
  }
  return Math.min(1, area / Math.max(1, box.width * box.height));
}
function queueMeasurement() {
  if (!densityFrame) {
    lastFrame = performance.now();
    densityFrame = requestAnimationFrame(adaptComposer);
  }
}
function adaptComposer(now) {
  densityFrame = 0;
  const target = measureText();
  const elapsed = Math.max(0, now - lastFrame);
  density = target + (density - target) * Math.exp(-elapsed / 55);
  if (reducedMotion.matches || Math.abs(target - density) < 0.01) density = target;
  else {
    lastFrame = now;
    densityFrame = requestAnimationFrame(adaptComposer);
  }
  composer.style.setProperty('--text-density', density);
  const dark = document.documentElement.dataset.theme === 'dark';
  composerSurface.setContext(density ? { luminance: dark ? 0.1 : 0.9, density } : null);
}
const composerLayout = new ResizeObserver(queueMeasurement);
for (const el of [composer, conversation, $('#messages')]) composerLayout.observe(el);
conversation.addEventListener('scroll', queueMeasurement, { passive: true });
const storageKey = 'liquid-chat-v1';
let stored = {};
try { stored = JSON.parse(localStorage.getItem(storageKey) || '{}') || {}; } catch { /* A disabled store still permits a session. */ }

const responses = {
  design: 'A good place to start: make the experience feel calm before making it feel clever.\n\n## Give each layer a job\nKeep the conversation on a quiet, readable canvas. Let navigation and the composer float above it, with just enough transparency to stay connected to what’s underneath.\n\n- Use one shared glass surface for each group of controls.\n- Let edge refraction establish depth; keep the center calm.\n- Make highlights directional and shadows soft.\n- Save color for content and the action that matters.\n\nThe most useful test is the ordinary moment: reading a long answer, reaching for a button, or picking up where you left off. That should feel effortless.',
  sunset: 'At sunset, sunlight takes a much longer path through the atmosphere.\n\nAir molecules scatter short blue wavelengths more strongly than longer red wavelengths. With more atmosphere in the way, more blue light is scattered out of the direct beam before it reaches your eyes. The remaining light looks warmer: yellow, orange, and red.\n\n## Why every sunset looks different\nClouds, particles in the air, and the angle of the Sun all change the light you see. Clouds can catch that warm light from below, spreading it across a much larger part of the sky.\n\nThink of the atmosphere as a filter whose thickness changes as the Sun moves toward the horizon.',
  weekend: 'Let’s leave enough room for the weekend to feel like a weekend.\n\n## Saturday · Make room\n- Start without a screen. Coffee, breakfast, and ten minutes outside.\n- Choose one thing you’ve been meaning to do, and give it an unhurried hour.\n- Keep the afternoon open for a long walk or a conversation.\n\n## Sunday · Follow your curiosity\n- Visit a bookshop, try a recipe, or go somewhere familiar by a new route.\n- Set aside a small pocket of time to prepare for Monday.\n- End with something that helps you slow down.\n\nOne small rule: pick a single anchor for each day. Everything else is optional.',
  decision: 'Let’s make the decision a little easier to see.\n\n## Separate the choice from the pressure\nWrite down the options in plain language. Then ask three questions:\n\n- What matters most to me about the outcome?\n- Which parts of this decision are reversible?\n- What small experiment could replace an assumption with evidence?\n\nYou don’t need certainty about every consequence. You need enough clarity to take the next sensible step.\n\nWhat are the options you’re weighing?',
  creative: 'Try changing the question before changing the solution.\n\nInstead of “What should I make?”, ask: “What would make one ordinary moment feel better?”\n\n## Three directions to explore\n- Something quieter. Remove a step, a distraction, or an unnecessary choice.\n- Something more personal. Start with a detail only you would notice.\n- Something unexpected. Borrow a behavior from another medium: a book, an instrument, or a physical tool.\n\nPick one direction and make the smallest version you can react to. A rough thing you can try will teach you more than a perfect description.',
};
const seeds = [
  ['A calmer kind of interface', 'How would you design a calmer chat interface?', 'design'],
  ['A weekend without a rush', 'Help me plan a slower, more intentional weekend.', 'weekend'],
  ['Finding a fresh perspective', 'Help me find a fresh angle for a creative project.', 'creative'],
  ['Why sunsets feel different', 'Explain why the sky changes color at sunset.', 'sunset'],
  ['Making room for better decisions', 'Help me think through a decision.', 'decision'],
];
const validChat = chat => chat && typeof chat.id === 'string' && typeof chat.title === 'string'
  && Array.isArray(chat.messages) && chat.messages.every(m => m && ['user','assistant'].includes(m.role) && typeof m.text === 'string');
let chats = Array.isArray(stored.chats) ? stored.chats.filter(validChat).slice(0, 40) : seeds.map(([title,text,key], i) => ({ id: `seed-${i}`, title, messages: [{ role:'user', text }, { role:'assistant', text:responses[key] }], seeded:true }));
let currentId = null, temporary = false, attachments = [], library = [], model = 'Auto', timer = null;
let popupAnchor = null, popupKind = null, toastTimer;
let keyboardInput = false;
let themePreference = ['light','dark','system'].includes(stored.theme) ? stored.theme : 'light';
let wallpaper = ['pearl','paper','tide'].includes(stored.wallpaper) ? stored.wallpaper : 'pearl';
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
let sessionMessages = [];

function save() {
  try { localStorage.setItem(storageKey, JSON.stringify({ chats, theme: themePreference, wallpaper })); }
  catch { toast('Storage is unavailable. This preview will keep working for this session.'); }
}
function toast(text) {
  const el = $('#toast'); el.textContent = text; el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.hidden = true, 3500);
}
function applyTheme() {
  const dark = themePreference === 'dark' || (themePreference === 'system' && systemTheme.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.wallpaper = wallpaper;
  composerSurface.configure({ material: { tint: dark ? 0.14 : 0.035 } });
  surfaces.refresh();
  queueMeasurement();
  $('#appearance-button').innerHTML = icon(dark ? 'moon' : 'sun');
  document.querySelector('meta[name="theme-color"]').content = dark ? '#1c222c' : '#eff2f5';
}
systemTheme.addEventListener('change', applyTheme);
applyTheme();

function renderHistory() {
  $('#chat-history').innerHTML = chats.map((chat, i) => `${i === 3 ? '<div class="history-group">Earlier</div>' : ''}<button data-chat="${escape(chat.id)}" ${chat.id === currentId ? 'aria-current="page"' : ''}>${escape(chat.title)}</button>`).join('');
}
function prose(text) {
  const groups = text.split('\n\n');
  return groups.map(group => {
    if (group.startsWith('## ')) {
      const [heading, ...rest] = group.split('\n');
      return `<h2>${escape(heading.slice(3))}</h2>${rest.length ? prose(rest.join('\n')) : ''}`;
    }
    if (group.startsWith('- ')) return `<ul>${group.split('\n').map(line => `<li>${escape(line.replace(/^- /,''))}</li>`).join('')}</ul>`;
    return `<p>${escape(group)}</p>`;
  }).join('');
}
function renderMessages() {
  const hasMessages = sessionMessages.length > 0;
  app.classList.toggle('has-chat', hasMessages);
  $('#messages').hidden = !hasMessages;
  $('#welcome').hidden = hasMessages;
  $('#messages').innerHTML = sessionMessages.map((message, i) => `<article class="message ${message.role}" aria-label="${message.role === 'user' ? 'You' : 'Sample assistant reply'}">${message.role === 'assistant' ? `<div class="reply-heading">${icon('mark')} ChatGPT <small>Sample reply</small></div>${prose(message.text)}<div class="message-actions"><button class="icon-button" data-copy="${i}" aria-label="Copy reply">${icon('copy')}</button><button class="icon-button" data-like="${i}" aria-label="Mark reply as helpful" aria-pressed="${message.liked || false}">${icon('like')}</button><button class="icon-button" data-retry="${i}" aria-label="Replay sample reply">${icon('refresh')}</button></div>` : `<p>${escape(message.text)}</p>`}</article>`).join('');
  textBlocks = $('#messages').querySelectorAll('p, h2, li, .reply-heading, .message-actions');
  queueMeasurement();
  renderHistory();
  updateInput();
}
function scrollEnd() {
  const scroller = $('#conversation-scroll');
  requestAnimationFrame(() => scroller.scrollTo({ top: scroller.scrollHeight, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }));
}
function newChat() {
  clearTimeout(timer); timer = null; currentId = null; sessionMessages = []; attachments = [];
  prompt.value = ''; renderAttachments(); renderMessages(); closePopup(); closeSidebar();
  $('#conversation-scroll').scrollTop = 0;
  $('#send-button').disabled = false;
  prompt.focus({ preventScroll: true });
}
function openChat(id) {
  const chat = chats.find(item => item.id === id); if (!chat) return;
  clearTimeout(timer); timer = null; temporary = false;
  $('#temporary-button').setAttribute('aria-pressed','false');
  currentId = id; sessionMessages = chat.messages.map(m => ({ ...m }));
  attachments = []; prompt.value = ''; renderAttachments(); renderMessages();
  closeSidebar(); closePopup(); scrollEnd();
}
function persistCurrent() {
  if (temporary) return;
  const existing = chats.find(chat => chat.id === currentId);
  if (existing) existing.messages = sessionMessages.map(m => ({ ...m }));
  else {
    currentId = crypto.randomUUID();
    const title = sessionMessages.find(m => m.role === 'user')?.text.replace(/\s+/g,' ').slice(0, 48) || 'New conversation';
    chats.unshift({ id: currentId, title, messages: sessionMessages.map(m => ({ ...m })) });
    chats = chats.slice(0,40);
  }
  save(); renderHistory();
}
function responseFor(text) {
  if (/sunset|sky|sunlight/i.test(text)) return responses.sunset;
  if (/weekend|plan|day|slow/i.test(text)) return responses.weekend;
  if (/decision|think|weigh|choice/i.test(text)) return responses.decision;
  if (/creat|idea|make|project|fresh/i.test(text)) return responses.creative;
  if (/glass|design|interface|apple/i.test(text)) return responses.design;
  return 'This is a local conversation preview, so I haven’t sent your message to an AI model.\n\nYou can explore the interface by asking about a creative project, a slower weekend, a decision, the colors of a sunset, or Liquid Glass design. Each opens a sample answer you can scroll, copy, and revisit from the sidebar.\n\nYour message stays in this browser. A real assistant can be connected separately.';
}
function submit(event) {
  event.preventDefault();
  const text = prompt.value.trim(); if ((!text && !attachments.length) || timer) return;
  const attachmentText = attachments.length ? `\n\nAttached locally: ${attachments.map(file => file.name).join(', ')}` : '';
  sessionMessages.push({ role: 'user', text: (text || 'Look at these files') + attachmentText });
  prompt.value = ''; attachments = []; renderAttachments(); renderMessages(); persistCurrent(); scrollEnd();
  $('#announcement').textContent = 'Preparing a local sample reply.';
  timer = setTimeout(() => {
    timer = null;
    const reply = responseFor(text);
    sessionMessages.push({ role: 'assistant', text: model === 'Quick' ? reply.split('\n\n').slice(0,2).join('\n\n') : reply });
    renderMessages(); persistCurrent(); scrollEnd();
    $('#announcement').textContent = 'Sample reply ready.';
  }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 550);
  updateInput();
}
function updateInput() {
  prompt.style.height = 'auto'; prompt.style.height = `${Math.min(prompt.scrollHeight,160)}px`;
  const ready = !!prompt.value.trim() || !!attachments.length;
  $('#send-button').hidden = !ready; $('#voice-button').hidden = ready;
  $('#send-button').disabled = !!timer;
}
function renderAttachments() {
  const list = $('#attachment-list'); list.hidden = !attachments.length;
  list.innerHTML = attachments.map((file,i) => `<span class="attachment-chip">${icon('file')}<span>${escape(file.name)}</span><button type="button" data-remove-file="${i}" aria-label="Remove ${escape(file.name)}">${icon('close')}</button></span>`).join('');
  updateInput();
}
function closeSidebar() {
  app.classList.remove('sidebar-visible'); $('#sidebar-scrim').hidden = true;
  $('#main').inert = false;
  if (matchMedia('(max-width: 760px)').matches) $('#sidebar').inert = true;
  document.querySelector('.sidebar-open').setAttribute('aria-expanded','false');
}
function toggleSidebar() {
  if (matchMedia('(max-width: 760px)').matches) {
    const open = app.classList.toggle('sidebar-visible');
    $('#sidebar-scrim').hidden = !open; $('#sidebar').inert = !open;
    $('#main').inert = open;
    document.querySelector('.sidebar-open').setAttribute('aria-expanded',String(open));
    if (open) $('.sidebar-close').focus();
  } else {
    const closed = app.classList.toggle('sidebar-hidden');
    $('#sidebar').inert = closed;
    if (closed) $('.sidebar-open').focus();
  }
}
function option(label, action, glyph, sub = '', selected = false) {
  return `<button type="button" data-option="${escape(action)}">${icon(glyph)}<span class="option-text">${escape(label)}${sub ? `<small>${escape(sub)}</small>` : ''}</span>${selected ? `<span class="check">${icon('check')}</span>` : ''}</button>`;
}
function closePopup(returnFocus = false) {
  popover.hidden = true;
  popupAnchor?.setAttribute('aria-expanded','false');
  if (returnFocus) popupAnchor?.focus();
  popupAnchor = null; popupKind = null;
}
function positionPopup() {
  if (!popupAnchor) return;
  const r = popupAnchor.getBoundingClientRect();
  const p = popover.getBoundingClientRect();
  const below = r.bottom + 10;
  const top = below + p.height < innerHeight - 12 ? below : Math.max(12, r.top - p.height - 10);
  popover.style.top = `${top}px`;
  popover.style.left = `${Math.max(12, Math.min(r.left, innerWidth - p.width - 12))}px`;
}
function openPopup(kind, anchor) {
  if (popupKind === kind && popupAnchor === anchor) { closePopup(); return; }
  closePopup(); popupKind = kind; popupAnchor = anchor;
  let content = '';
  if (kind === 'model') content = '<h2>Response style · preview</h2>'
    + option('Auto','model:Auto','sparkle','A balanced sample response',model === 'Auto')
    + option('Quick','model:Quick','wave','A shorter sample response',model === 'Quick')
    + option('Thinking','model:Thinking','thought','The full sample response',model === 'Thinking');
  if (kind === 'appearance') content = '<h2>Appearance</h2>'
    + option('Light','theme:light','sun','',themePreference === 'light')
    + option('Dark','theme:dark','moon','',themePreference === 'dark')
    + option('System','theme:system','monitor','',themePreference === 'system')
    + '<hr><h2>Canvas</h2><div class="theme-swatches">'
    + [['pearl','#dce6ee'],['paper','#eff1f4'],['tide','linear-gradient(135deg,#9dc6de,#beb7dc)']].map(([name,color]) => `<button data-option="wallpaper:${name}" style="--swatch:${color}" aria-label="${name} canvas" aria-pressed="${wallpaper === name}"></button>`).join('') + '</div>';
  if (kind === 'tools') content = '<h2>Start with a direction</h2>'
    + option('Write & create','tool:creative','sparkle','Find a fresh angle')
    + option('Learn something','tool:sunset','book','Make an idea easier to understand')
    + option('Make a plan','tool:weekend','compass','Give your day some space')
    + option('Think it through','tool:decision','thought','Explore your options');
  if (kind === 'profile') content = '<h2>Ankit’s workspace</h2>'
    + option('Appearance','appearance','sun') + option('Your library','library','library')
    + option('Design research','research','book') + '<hr><p>This independent interface concept runs locally. No OpenAI or Apple account is connected.</p>';
  popover.querySelector('.popover-content').innerHTML = content;
  popover.setAttribute('aria-label',kind === 'model' ? 'Response style' : kind);
  popover.hidden = false; anchor.setAttribute('aria-expanded','true');
  positionPopup(); surfaces.refresh();
  if (keyboardInput) popover.querySelector('button')?.focus({ preventScroll:true });
}
function openSearch() {
  closePopup(); $('#search-dialog').showModal(); $('#chat-search').value = ''; renderSearch(); $('#chat-search').focus();
}
function renderSearch() {
  const query = $('#chat-search').value.toLowerCase().trim();
  const matches = chats.filter(chat => `${chat.title} ${chat.messages.map(m => m.text).join(' ')}`.toLowerCase().includes(query));
  $('#search-results').innerHTML = matches.length ? matches.map(chat => `<button data-chat="${escape(chat.id)}">${escape(chat.title)}</button>`).join('') : '<p>No conversations found. Try a different word.</p>';
}
function openLibrary() {
  closePopup();
  $('#library-list').innerHTML = library.length ? library.map(file => `<div class="library-file">${escape(file.name)}<small>${Math.max(1,Math.round(file.size / 1024))} KB · Added locally</small></div>`).join('') : '<p class="library-empty">No files yet. Use the + button in the composer to add one.</p>';
  $('#library-dialog').showModal();
}

$('#composer').addEventListener('submit', submit);
prompt.addEventListener('input', updateInput);
prompt.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && !matchMedia('(pointer: coarse)').matches) { event.preventDefault(); $('#composer').requestSubmit(); }
});
document.addEventListener('click', async event => {
  const button = event.target.closest('button'); if (!button) return;
  const action = button.dataset.action;
  if (action === 'new') newChat();
  if (action === 'sidebar') toggleSidebar();
  if (action === 'search') openSearch();
  if (action === 'library') openLibrary();
  if (button.dataset.chat) { openChat(button.dataset.chat); $('#search-dialog').close(); }
  if (button.dataset.prompt) { prompt.value = button.dataset.prompt; updateInput(); prompt.focus(); }
  if (button.dataset.close) document.getElementById(button.dataset.close).close();
  if (button.hasAttribute('data-remove-file')) { attachments.splice(Number(button.dataset.removeFile),1); renderAttachments(); }
  if (button.hasAttribute('data-copy')) {
    try { await navigator.clipboard.writeText(sessionMessages[Number(button.dataset.copy)].text); toast('Reply copied.'); }
    catch { toast('Clipboard access is unavailable. You can select and copy the reply.'); }
  }
  if (button.hasAttribute('data-like')) {
    const m = sessionMessages[Number(button.dataset.like)]; m.liked = !m.liked; button.setAttribute('aria-pressed',String(m.liked)); persistCurrent();
  }
  if (button.hasAttribute('data-retry')) {
    const article = button.closest('article');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) article.animate([{ opacity:.3,transform:'translateY(5px)' },{ opacity:1,transform:'none' }],{ duration:300,easing:'ease-out' });
    toast('Replayed the local sample. No model request was made.');
  }
  if (button.dataset.option) {
    const [type,value] = button.dataset.option.split(':');
    if (type === 'model') { model = value; $('.model-label').textContent = value; closePopup(true); }
    if (type === 'theme') { themePreference = value; applyTheme(); save(); closePopup(true); }
    if (type === 'wallpaper') { wallpaper = value; applyTheme(); save(); closePopup(true); }
    if (type === 'appearance') openPopup('appearance',$('#appearance-button'));
    if (type === 'library') openLibrary();
    if (type === 'research') { window.open('../docs/research/web-reference-study.md','_blank','noopener'); closePopup(true); }
    if (type === 'tool') {
      const preset = { creative:seeds[2][1], sunset:seeds[3][1], weekend:seeds[1][1], decision:seeds[4][1] };
      prompt.value = preset[value]; updateInput(); closePopup(); prompt.focus();
    }
  }
});
$('#model-button').addEventListener('click', () => openPopup('model',$('#model-button')));
$('#appearance-button').addEventListener('click', () => openPopup('appearance',$('#appearance-button')));
$('#tools-button').addEventListener('click', () => openPopup('tools',$('#tools-button')));
$('#profile-button').addEventListener('click', () => openPopup('profile',$('#profile-button')));
$('#temporary-button').addEventListener('click', () => {
  newChat(); temporary = !temporary; $('#temporary-button').setAttribute('aria-pressed',String(temporary));
  toast(temporary ? 'Temporary chat. This conversation won’t be saved.' : 'Chat history is on.');
});
$('#attach-button').addEventListener('click', () => $('#file-input').click());
$('#file-input').addEventListener('change', event => {
  const files = Array.from(event.target.files || []);
  attachments = [...attachments,...files].slice(0,8);
  library.push(...files); event.target.value = ''; renderAttachments();
  if (files.length) toast('Added locally for the preview. Files are not uploaded or analyzed.');
});
$('#voice-button').addEventListener('click', () => $('#voice-dialog').showModal());
$('#dictate-button').addEventListener('click', () => toast('Dictation is not connected in this interface preview.'));
$('#sidebar-scrim').addEventListener('click', closeSidebar);
$('#chat-search').addEventListener('input', renderSearch);
document.addEventListener('pointerdown', event => {
  keyboardInput = false;
  if (popupAnchor && !popover.contains(event.target) && !popupAnchor.contains(event.target)) closePopup();
});
document.addEventListener('keydown', event => {
  keyboardInput = true;
  if (event.key === 'Escape') {
    const dialog = [...document.querySelectorAll('dialog[open]')].at(-1);
    if (dialog) { event.preventDefault(); dialog.close(); return; }
  }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); openSearch(); }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'n') { event.preventDefault(); newChat(); }
  if (event.key === 'Escape') {
    closePopup(true);
    const wasOpen = app.classList.contains('sidebar-visible');
    closeSidebar();
    if (wasOpen) $('.sidebar-open').focus();
  }
  if (event.key === 'Tab' && app.classList.contains('sidebar-visible')) {
    const items = [...$('#sidebar').querySelectorAll('a[href],button')];
    const first = items[0], last = items.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
  if (!popover.hidden && ['ArrowDown','ArrowUp','Home','End'].includes(event.key)) {
    event.preventDefault(); const buttons = [...popover.querySelectorAll('button')];
    const current = buttons.indexOf(document.activeElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : (current + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
    buttons[next]?.focus();
  }
});
popover.addEventListener('focusout', () => setTimeout(() => {
  if (!popover.hidden && !popover.contains(document.activeElement)) closePopup();
},0));
document.addEventListener('focusin', event => {
  if (!popover.hidden && !popover.contains(event.target) && event.target !== popupAnchor) closePopup();
});
window.addEventListener('resize', () => {
  closePopup();
  if (!matchMedia('(max-width: 760px)').matches) {
    app.classList.remove('sidebar-visible'); $('#sidebar-scrim').hidden = true;
    $('#main').inert = false;
    $('#sidebar').inert = app.classList.contains('sidebar-hidden');
  } else $('#sidebar').inert = !app.classList.contains('sidebar-visible');
});
if (matchMedia('(max-width: 760px)').matches) $('#sidebar').inert = true;
renderHistory(); updateInput();
window.liquidChat = { surfaces, get state() { return { model, temporary, currentId, count:chats.length }; } };
window.addEventListener('pagehide', event => {
  if (event.persisted) return;
  clearTimeout(timer);
  cancelAnimationFrame(densityFrame);
  conversation.removeEventListener('scroll', queueMeasurement);
  composerLayout.disconnect();
  surfaces.destroy();
});
