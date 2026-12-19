/* ═══════════════════════════════════════════════════════════
   sections.js — behaviour below the hero.

   The scroll-driven research slides, anchor scrolling, and the lazy
   start of the small components (card stacks, flip cards, number
   roll-ups), each loaded only when its section comes near.
   Everything is progressive enhancement; with this file removed the
   page still reads.
   ═══════════════════════════════════════════════════════════ */

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── anchors ──────────────────────────────────────────────
   Scroll without smooth-scroll fighting the browser's own focus
   handling. */
for (const a of document.querySelectorAll('a[href^="#"]')) {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href').slice(1);
    const target = id && document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(null, '', `#${id}`);
  });
}

/* ── components, started when they come near ───────────── */
function lazy(selector, load) {
  const els = Array.from(document.querySelectorAll(selector));
  if (!els.length) return;
  if (!('IntersectionObserver' in window)) { load().then((init) => els.forEach(init)).catch(() => {}); return; }
  const io = new IntersectionObserver((entries) => {
    const near = entries.filter((e) => e.isIntersecting).map((e) => e.target);
    if (!near.length) return;
    near.forEach((el) => io.unobserve(el));
    load().then((init) => near.forEach(init)).catch(() => { /* the plain list stands */ });
  }, { rootMargin: '300px 0px' });
  els.forEach((el) => io.observe(el));
}
lazy('[data-stack]', () => import('./stack.js?v=a97deecb').then((m) => m.initStack));
lazy('[data-flip]', () => import('./flip.js?v=a97deecb').then((m) => m.initFlip));
lazy('[data-roll]', () => import('./roll.js?v=a97deecb').then((m) => m.initRoll));

/* ── the research slides ──────────────────────────────────
   Each slide pins (CSS) for three screens of scroll. This reads how
   far through it the reader is, sets the step, 1 to 3, moves the step
   control, and hands the step to that slide's live 3D demo (demos.js,
   loaded when the research section comes near). The step pills are
   buttons: pressing one scrolls to that part of the slide.

   A slide pins only on a wide screen without reduced motion, and only
   while its content fits the viewport under the bar; a short window
   gets a compact layout first (CSS, max-height: 760px), and a slide
   that still does not fit is unpinned (.is-unpinned) rather than
   drawn over its neighbour. An unpinned slide shows every caption,
   and its demo plays its three states on its own while on screen;
   under reduced motion the demo shows its last state, still. */
(function initSlides() {
  const slides = Array.from(document.querySelectorAll('[data-slide]'));
  if (!slides.length) return;
  const wide = matchMedia('(min-width: 1001px) and (prefers-reduced-motion: no-preference)');
  const NAV = 76;   /* --nav-h */

  /* ── the demos, stood up once, when the section is close ── */
  const demos = new Map();
  let loading = null;
  const load = () => loading || (loading = import('./demos.js?v=a97deecb').then((mod) => {
    for (const s of slides) {
      const canvas = s.querySelector('[data-demo]');
      if (!canvas) continue;
      const hud = s.querySelector('.demo__panel');
      try {
        const demo = canvas.dataset.demo === 'flyby'
          ? mod.initFlyby(canvas, { reducedMotion, hud })
          : mod.initQuadruped(canvas, { reducedMotion });
        demos.set(s, demo);
      } catch (e) { /* no WebGL: the slide reads without its demo */ }
    }
    update();
  }).catch(() => {}));
  const near = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { near.disconnect(); load(); }
  }, { rootMargin: '100% 0px' });
  slides.forEach((s) => near.observe(s));

  /* the quadruped's HUD, written from its own state */
  const PHASES = [
    { at: 0.0, status: 'Nominal gait', detail: 'base policy · healthy', tone: 'ok' },
    { at: 0.4, status: 'Fault injected', detail: 'joint_lock · step 200', tone: 'bad' },
    { at: 0.52, status: 'Residual correcting', detail: 'schematic · not a measured trial', tone: 'warn' },
  ];
  const hudFor = (s, demo) => {
    if (!demo.state) return;
    const p = demo.state.progress;
    let ph = PHASES[0];
    for (const x of PHASES) if (p >= x.at - 0.001) ph = x;
    const hud = s.querySelector('.demo__hud');
    if (hud && hud.dataset.phase !== ph.status) {
      hud.dataset.phase = ph.status;
      hud.dataset.tone = ph.tone;
      hud.querySelector('[data-demo-status]').textContent = ph.status;
      hud.querySelector('[data-demo-detail]').textContent = ph.detail;
    }
    s.querySelector('.demo__panel')?.style.setProperty('--p', p.toFixed(3));
  };
  const isOn = (s) => { const r = s.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };
  /* the HUD follows the demo's eased progress, so it is polled on a
     timer while a slide is visible rather than set once per step */
  setInterval(() => { for (const [s, d] of demos) if (isOn(s)) hudFor(s, d); }, 120);

  const setDemo = (s, step) => demos.get(s)?.setStep(step);

  /* ── does each slide fit? ──────────────────────────────── */
  const fits = () => {
    for (const s of slides) {
      const grid = s.querySelector('.slide__grid');
      const room = innerHeight - NAV - 8;
      s.classList.toggle('is-unpinned', !!grid && grid.getBoundingClientRect().height > room);
    }
  };
  const pinned = (s) => wide.matches && !s.classList.contains('is-unpinned');

  const marks = (s, step) => {
    const tabs = s.querySelector('.tabs');
    tabs?.style.setProperty('--step', step);
    s.querySelectorAll('.tabs__tab').forEach((t, i) => t.setAttribute('aria-pressed', String(i === step - 1)));
  };

  /* ── pinned: scroll position decides ───────────────────── */
  const progress = (s) => {
    const r = s.getBoundingClientRect();
    const run = r.height - (innerHeight - NAV);
    return { p: run > 0 ? Math.min(1, Math.max(0, -r.top / run)) : 1, run, top: r.top };
  };

  let ticking = false;
  function update() {
    ticking = false;
    for (const s of slides) {
      if (!pinned(s)) {
        if (s.hasAttribute('data-step')) s.removeAttribute('data-step');
        continue;
      }
      const { p } = progress(s);
      const step = Math.min(3, Math.floor(p * 3) + 1);
      if (s.dataset.step !== String(step)) s.dataset.step = String(step);
      setDemo(s, step);
      marks(s, step);
    }
  }
  const ask = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', () => { fits(); ask(); });
  wide.addEventListener('change', () => { fits(); update(); });
  document.fonts?.ready.then(() => { fits(); update(); });

  /* ── the step pills ──────────────────────────────────────
     Pinned: scroll to the middle of that step's stretch of the slide.
     Unpinned: show that state in the demo and hold it there. */
  const held = new Map();
  for (const s of slides) {
    s.querySelectorAll('.tabs__tab').forEach((t, i) => {
      t.addEventListener('click', () => {
        const step = i + 1;
        if (pinned(s)) {
          const { run, top } = progress(s);
          window.scrollTo({ top: scrollY + top + run * ((step - 0.5) / 3), behavior: reducedMotion ? 'auto' : 'smooth' });
        } else {
          held.set(s, step);
          marks(s, step);
          setDemo(s, step);
        }
      });
    });
  }

  /* ── not pinned: the demo plays itself ─────────────────── */
  const auto = new Map();
  setInterval(() => {
    for (const s of slides) {
      if (pinned(s) || !isOn(s)) continue;
      if (held.has(s)) continue;
      if (reducedMotion) { setDemo(s, 3); marks(s, 3); continue; }
      const n = ((auto.get(s) || 0) % 3) + 1;
      auto.set(s, n);
      setDemo(s, n);
      marks(s, n);
    }
  }, 3600);

  fits();
  update();
})();
