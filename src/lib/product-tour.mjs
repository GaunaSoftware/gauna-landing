// Recorrido interactivo de /transgest/ (06/12/2026): pestañas de pantallas, puntos numerados
// con su explicación y reproducción automática opcional. Sin JavaScript se ven la primera
// pantalla y la leyenda numerada de cada una; con «reducir movimiento» no avanza solo.
export function installProductTour(doc, win) {
  const root = doc.querySelector('[data-tour]');
  if (!root) return;
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  const panels = [...root.querySelectorAll('[role="tabpanel"]')];
  const play = root.querySelector('[data-tour-play]');
  const reduced = win.matchMedia('(prefers-reduced-motion: reduce)');
  const STEP_MS = 7000;
  let current = 0;
  let timer = null;
  let started = 0;
  let frame = null;
  root.classList.add('is-ready');

  const closePins = (scope = root) => {
    scope.querySelectorAll('[data-pin][aria-expanded="true"]').forEach((pin) => {
      pin.setAttribute('aria-expanded', 'false');
      doc.getElementById(pin.getAttribute('aria-controls'))?.setAttribute('hidden', '');
    });
  };

  const setProgress = (value) => {
    tabs.forEach((tab, index) => tab.style.setProperty('--progress', index === current ? String(value) : '0'));
  };

  function select(index, { focus = false, fromTimer = false } = {}) {
    current = (index + tabs.length) % tabs.length;
    tabs.forEach((tab, i) => {
      const active = i === current;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
    panels.forEach((panel, i) => {
      if (i === current) panel.removeAttribute('hidden');
      else panel.setAttribute('hidden', '');
    });
    closePins();
    const image = panels[current].querySelector('img');
    if (image) image.loading = 'eager';
    if (focus) tabs[current].focus();
    if (!fromTimer) stop();
    setProgress(0);
  }

  function tick(now) {
    const value = Math.min(1, (now - started) / STEP_MS);
    setProgress(value);
    if (value >= 1) {
      select(current + 1, { fromTimer: true });
      started = now;
    }
    frame = win.requestAnimationFrame(tick);
  }

  function start() {
    if (reduced.matches) { select(current + 1); return; }
    timer = true;
    started = win.performance.now();
    frame = win.requestAnimationFrame(tick);
    play.setAttribute('aria-pressed', 'true');
    play.innerHTML = '<span aria-hidden="true">Ⅱ</span> Pausar el recorrido';
  }

  function stop() {
    if (!timer) return;
    timer = null;
    win.cancelAnimationFrame(frame);
    setProgress(0);
    play.setAttribute('aria-pressed', 'false');
    play.innerHTML = '<span aria-hidden="true">▷</span> Reproducir el recorrido';
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(index));
    tab.addEventListener('keydown', (event) => {
      const moves = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
      if (event.key in moves) { event.preventDefault(); select(index + moves[event.key], { focus: true }); }
      if (event.key === 'Home') { event.preventDefault(); select(0, { focus: true }); }
      if (event.key === 'End') { event.preventDefault(); select(tabs.length - 1, { focus: true }); }
    });
  });

  play?.addEventListener('click', () => (timer ? stop() : start()));

  root.addEventListener('click', (event) => {
    const pin = event.target.closest('[data-pin]');
    if (!pin) {
      if (!event.target.closest('.tg-pin-card')) closePins();
      return;
    }
    stop();
    const open = pin.getAttribute('aria-expanded') === 'true';
    closePins();
    if (!open) {
      pin.setAttribute('aria-expanded', 'true');
      doc.getElementById(pin.getAttribute('aria-controls'))?.removeAttribute('hidden');
    }
  });
  root.addEventListener('keydown', (event) => { if (event.key === 'Escape') closePins(); });

  // Las tarjetas de «capacidades» llevan a su pantalla en el recorrido.
  doc.querySelectorAll('[data-tour-go]').forEach((button) => {
    button.addEventListener('click', () => {
      select(Number(button.dataset.tourGo));
      root.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'start' });
      tabs[current].focus({ preventScroll: true });
    });
  });

  doc.addEventListener('visibilitychange', () => { if (doc.hidden) stop(); });
  reduced.addEventListener?.('change', stop);
}
