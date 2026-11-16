/** A wall-clock countdown: background-tab throttling must not stretch a session.
 * Native buttons and a non-live timer output keep keyboard/AT behavior ordinary. */
export function createCountdown(root, { duration = 300, onComplete = () => {} } = {}) {
  const abort = new AbortController();
  const output = root.querySelector('[data-countdown-output]');
  const toggle = root.querySelector('[data-countdown-toggle]');
  let total, remaining, deadline = 0, interval, running = false, destroyed = false;
  function validate(value) {
    if (!Number.isFinite(value) || value <= 0) throw new TypeError('Countdown duration must be a positive number of seconds.');
    return value;
  }
  function render() {
    const seconds = Math.ceil(remaining / 1000);
    if (output) output.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2,'0')}`;
    root.dataset.running = String(running);
    root.style.setProperty('--countdown-progress', String(1 - remaining / (total * 1000)));
    toggle?.setAttribute('aria-label', running ? 'Pause timer' : remaining ? 'Start timer' : 'Restart timer');
    toggle?.setAttribute('aria-pressed', String(running));
  }
  function tick() {
    if (!running || destroyed) return;
    remaining = Math.max(0, deadline - Date.now());
    if (!remaining) {
      running = false; clearInterval(interval); render(); onComplete(); return;
    }
    render();
  }
  function start() {
    if (running || destroyed) return;
    if (!remaining) remaining = total * 1000;
    running = true; deadline = Date.now() + remaining; render();
    interval = setInterval(tick, 250);
  }
  function pause() {
    if (!running || destroyed) return;
    tick(); running = false; clearInterval(interval); render();
  }
  function reset(next = total) {
    if (destroyed) return;
    total = validate(next); running = false; clearInterval(interval);
    remaining = total * 1000; render();
  }
  reset(duration);
  toggle?.addEventListener('click', () => running ? pause() : start(), { signal: abort.signal });
  root.querySelector('[data-countdown-reset]')?.addEventListener('click', () => reset(), { signal: abort.signal });
  document.addEventListener('visibilitychange', tick, { signal: abort.signal });
  return {
    start, pause, reset,
    get remaining() { return Math.ceil((running ? Math.max(0,deadline - Date.now()) : remaining) / 1000); },
    get running() { return running; },
    destroy() {
      if (destroyed) return;
      if (running) remaining = Math.max(0, deadline - Date.now());
      running = false; render(); destroyed = true;
      clearInterval(interval); abort.abort();
    },
  };
}
