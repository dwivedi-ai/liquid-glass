/** Native interaction controllers shared by the glass studies. Optics and layout
 * remain independent: these helpers own behavior, never the material renderer. */
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const timeLabel = value => {
  const seconds = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};
const attributes = (element, names) => {
  const previous = names.map(name => [name, element.getAttribute(name)]);
  return () => previous.forEach(([name, value]) => value === null
    ? element.removeAttribute(name) : element.setAttribute(name, value));
};

/** Real HTML audio playback, with native seeking and no automatic initial play. */
export function createPlayer(root, { tracks, onError = () => {} }) {
  if (!Array.isArray(tracks) || !tracks.length || tracks.some(track => !track.src)) {
    throw new TypeError('createPlayer requires at least one track with a source.');
  }
  const audio = root.querySelector('[data-player-audio]');
  if (!(audio instanceof HTMLAudioElement)) throw new TypeError('createPlayer requires audio[data-player-audio].');
  const abort = new AbortController(), { signal } = abort;
  const playButton = root.querySelector('[data-player-play]');
  const seek = root.querySelector('[data-player-seek]');
  const repeatButton = root.querySelector('[data-player-repeat]');
  const shuffleButton = root.querySelector('[data-player-shuffle]');
  let index = 0, shuffled = false, repeated = false, destroyed = false, generation = 0;
  const text = (selector, value) => {
    const element = root.querySelector(selector);
    if (element) element.textContent = value;
  };

  function sync() {
    if (destroyed) return;
    const playing = !audio.paused && !audio.ended;
    const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
    const current = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    root.dataset.playing = String(playing);
    root.style.setProperty('--player-progress', `${duration ? current / duration * 100 : 0}%`);
    playButton?.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    playButton?.setAttribute('aria-pressed', String(playing));
    text('[data-player-current]', timeLabel(current));
    text('[data-player-duration]', timeLabel(duration));
    if (seek) {
      seek.min = '0'; seek.max = String(duration || 1); seek.step = '0.1';
      seek.disabled = !duration;
      seek.value = String(clamp(current, 0, duration || 1));
      seek.setAttribute('aria-valuetext', `${timeLabel(current)} of ${timeLabel(duration)}`);
      if (!seek.hasAttribute('aria-label')) seek.setAttribute('aria-label', 'Playback position');
    }
  }
  async function play() {
    if (destroyed) return false;
    const request = generation;
    try {
      await audio.play();
      if (destroyed || generation !== request) return false;
      sync();
      return true;
    } catch (error) {
      if (!destroyed && generation === request) {
        sync();
        if (error?.name !== 'AbortError') onError(error);
      }
      return false;
    }
  }
  function pause() {
    if (destroyed) return;
    audio.pause(); sync();
  }
  function load(next, resume = false) {
    generation++;
    audio.pause();
    index = (next + tracks.length) % tracks.length;
    const track = tracks[index];
    root.dataset.track = String(track.id);
    text('[data-player-title]', track.title);
    text('[data-player-artist]', track.artist);
    const art = root.querySelector('[data-player-art]');
    if (art) { art.src = track.art; art.alt = `${track.title} cover`; }
    audio.src = track.src;
    audio.load(); sync();
    if (resume) void play();
  }
  function next(resume) {
    const offset = shuffled && tracks.length > 1 ? 1 + Math.floor(Math.random() * (tracks.length - 1)) : 1;
    load(index + offset, resume);
  }
  audio.autoplay = false;
  audio.preload = 'metadata';
  audio.loop = false;
  playButton?.addEventListener('click', () => audio.paused ? void play() : pause(), { signal });
  root.querySelector('[data-player-next]')?.addEventListener('click', () => next(!audio.paused), { signal });
  root.querySelector('[data-player-prev]')?.addEventListener('click', () => {
    if (audio.currentTime > 3) { audio.currentTime = 0; sync(); }
    else load(index - 1, !audio.paused);
  }, { signal });
  shuffleButton?.setAttribute('aria-pressed', 'false');
  shuffleButton?.addEventListener('click', () => {
    shuffled = !shuffled;
    shuffleButton.setAttribute('aria-pressed', String(shuffled));
  }, { signal });
  repeatButton?.setAttribute('aria-pressed', 'false');
  repeatButton?.addEventListener('click', () => {
    repeated = !repeated; audio.loop = repeated;
    repeatButton.setAttribute('aria-pressed', String(repeated));
  }, { signal });
  seek?.addEventListener('input', () => {
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      audio.currentTime = clamp(Number(seek.value) || 0, 0, audio.duration); sync();
    }
  }, { signal });
  for (const event of ['play', 'pause', 'timeupdate', 'loadedmetadata', 'durationchange', 'emptied']) {
    audio.addEventListener(event, sync, { signal });
  }
  audio.addEventListener('ended', () => next(true), { signal });
  audio.addEventListener('error', () => {
    sync();
    onError(new Error(audio.error?.message || `Audio could not be loaded (code ${audio.error?.code || 0}).`));
  }, { signal });
  load(0);
  return {
    play, pause,
    destroy() {
      if (destroyed) return;
      pause(); destroyed = true; generation++; abort.abort();
    },
  };
}

/** A mutually exclusive button group, with one flat moving selection indicator. */
export function createSegmented(root, { onChange = () => {} } = {}) {
  const abort = new AbortController(), { signal } = abort;
  const buttons = [...root.querySelectorAll('button[data-value]')];
  if (!buttons.length) throw new TypeError('createSegmented requires buttons with data-value.');
  const restore = buttons.map(button => attributes(button, ['tabindex', 'aria-pressed']));
  const oldX = root.style.getPropertyValue('--segment-x');
  const oldWidth = root.style.getPropertyValue('--segment-width');
  let destroyed = false;
  let selected = buttons.find(button => button.getAttribute('aria-pressed') === 'true' && !button.disabled)
    || buttons.find(button => !button.disabled) || buttons[0];
  function position() {
    if (destroyed || !selected) return;
    const container = root.getBoundingClientRect(), item = selected.getBoundingClientRect();
    // Undo visual transforms so an entrance scale cannot become a baked offset.
    const scale = root.offsetWidth ? container.width / root.offsetWidth : 1;
    root.style.setProperty('--segment-x', `${(item.left - container.left) / (scale || 1) - root.clientLeft}px`);
    root.style.setProperty('--segment-width', `${item.width / (scale || 1)}px`);
  }
  function update() {
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button === selected));
      button.tabIndex = button === selected ? 0 : -1;
    }
    position();
  }
  function select(value) {
    if (destroyed) return;
    const button = buttons.find(item => item.dataset.value === value && !item.disabled);
    if (!button || selected === button) return;
    selected = button; update(); onChange(value);
  }
  root.addEventListener('click', event => {
    const button = event.target.closest('button[data-value]');
    if (buttons.includes(button)) select(button.dataset.value);
  }, { signal });
  root.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    if (!buttons.includes(event.target)) return;
    const enabled = buttons.filter(button => !button.disabled);
    if (!enabled.length) return;
    event.preventDefault();
    const current = enabled.indexOf(event.target);
    const rtl = getComputedStyle(root).direction === 'rtl';
    const step = event.key === 'ArrowUp' || (event.key === 'ArrowLeft' && !rtl) || (event.key === 'ArrowRight' && rtl) ? -1 : 1;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? enabled.length - 1 : (current + step + enabled.length) % enabled.length;
    select(enabled[next].dataset.value); enabled[next].focus();
  }, { signal });
  const observer = new ResizeObserver(position);
  observer.observe(root); buttons.forEach(button => observer.observe(button));
  update();
  return {
    get value() { return selected.dataset.value; },
    select,
    destroy() {
      if (destroyed) return;
      destroyed = true; abort.abort(); observer.disconnect(); restore.forEach(fn => fn());
      oldX ? root.style.setProperty('--segment-x', oldX) : root.style.removeProperty('--segment-x');
      oldWidth ? root.style.setProperty('--segment-width', oldWidth) : root.style.removeProperty('--segment-width');
    },
  };
}

/** Native button toggle. The host supplies meaningful labels and content. */
export function createToggle(root, { onChange = () => {} } = {}) {
  const abort = new AbortController();
  const restore = attributes(root, ['aria-pressed']);
  let pressed = root.getAttribute('aria-pressed') === 'true', destroyed = false;
  root.setAttribute('aria-pressed', String(pressed));
  function set(value) {
    if (destroyed || root.disabled || root.getAttribute('aria-disabled') === 'true') return;
    const next = !!value;
    if (next === pressed) return;
    pressed = next; root.setAttribute('aria-pressed', String(pressed)); onChange(pressed);
  }
  root.addEventListener('click', () => set(!pressed), { signal: abort.signal });
  return {
    get pressed() { return pressed; },
    set,
    destroy() { if (!destroyed) { destroyed = true; abort.abort(); restore(); } },
  };
}

/** Dismiss real DOM notices. The app owns creation, restoring and empty states. */
export function createDismissibleList(root, { onDismiss = () => {} } = {}) {
  const abort = new AbortController();
  const animations = new Map();
  let destroyed = false;
  async function dismiss(notice) {
    if (destroyed || !notice || !root.contains(notice) || animations.has(notice)) return;
    const focused = notice.contains(document.activeElement);
    const siblings = [...root.querySelectorAll('[data-notice-id]')];
    const index = siblings.indexOf(notice);
    const next = siblings[index + 1] || siblings[index - 1];
    const controls = [...notice.querySelectorAll('button')];
    const disabled = controls.map(control => control.disabled);
    controls.forEach(control => control.disabled = true);
    const animation = !matchMedia('(prefers-reduced-motion: reduce)').matches && notice.animate
      ? notice.animate([{ opacity: 1, transform: 'translateX(0)' }, { opacity: 0, transform: 'translateX(18px)' }], { duration: 180, easing: 'ease-out' })
      : null;
    animations.set(notice, { animation, controls, disabled });
    if (animation) { try { await animation.finished; } catch { /* Canceled on teardown. */ } }
    if (destroyed) return;
    animations.delete(notice);
    const id = notice.dataset.noticeId;
    notice.remove();
    if (focused) next?.querySelector('button, a[href], [tabindex="0"]')?.focus();
    onDismiss(id, notice);
  }
  root.addEventListener('click', event => {
    const control = event.target.closest('[data-dismiss]');
    if (control && root.contains(control)) void dismiss(control.closest('[data-notice-id]'));
  }, { signal: abort.signal });
  return {
    dismiss,
    destroy() {
      if (destroyed) return;
      destroyed = true; abort.abort();
      animations.forEach(({ animation, controls, disabled }) => {
        animation?.cancel(); controls.forEach((control, index) => control.disabled = disabled[index]);
      });
      animations.clear();
    },
  };
}

export { createCountdown } from './countdown.js';
