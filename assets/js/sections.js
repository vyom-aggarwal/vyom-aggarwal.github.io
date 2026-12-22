/* ═══════════════════════════════════════════════════════════
   sections.js — behaviour below the hero.

   The scroll-driven research slides, the awards drum, and anchor
   scrolling. The slides' 3D scenes are loaded only when the research
   section comes near.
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

/* ── the awards drum ──────────────────────────────────────
   Six faces, one award to each, turned by the scroll. It rests on each
   face and turns between them. On a small screen or under reduced
   motion the CSS never makes a drum of it and the list stands. */
(function initDrum() {
  const sec = document.querySelector('[data-drum]');
  const drum = sec?.querySelector('.awards__drum');
  if (!drum) return;
  const can = matchMedia('(min-width: 761px) and (min-height: 560px) and (prefers-reduced-motion: no-preference)');
  const faces = Array.from(drum.children);
  const last = faces.length - 1;
  const set = () => sec.classList.toggle('is-drum', can.matches);

  let ticking = false;
  const turn = () => {
    ticking = false;
    if (!can.matches) return;
    const r = sec.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const run = r.height - innerHeight;
    const p = Math.min(1, Math.max(0, (60 - r.top) / run)) * (last + 0.6) - 0.3;
    const i = Math.min(last, Math.max(0, Math.round(p)));
    /* hold on the face, then swing: a steep ease about the half way */
    const f = Math.min(0.5, Math.max(-0.5, p - i)) * 2;
    const at = Math.min(last, Math.max(0, i + 0.5 * Math.sign(f) * Math.abs(f) ** 3.2));
    drum.style.setProperty('--turn', at.toFixed(4));
    faces.forEach((el, k) => el.style.setProperty('--shade', Math.min(0.72, Math.abs(k - at) * 0.46).toFixed(3)));
  };
  const ask = () => { if (!ticking) { ticking = true; requestAnimationFrame(turn); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  can.addEventListener('change', () => { set(); ask(); });
  set();
  turn();
})();

/* ── the research slides ──────────────────────────────────
   Each slide pins (CSS) for three screens of scroll. This reads how
   far through it the reader is, sets the step, 1 to 3, moves the step
   control, and drives that slide's live 3D demo (demos.js, loaded when
   the research section comes near): the flyby by step, the quadruped's
   trial continuously, so its timeline glides with the scroll. The step pills are
   buttons: pressing one scrolls to that part of the slide.

   A slide pins only on a wide screen without reduced motion, and only
   while its content fits the viewport under the bar; a short window
   gets a compact layout first (CSS, max-height: 800px), and a slide
   that still does not fit is unpinned (.is-unpinned) rather than
   drawn over its neighbour. An unpinned slide shows every caption,
   and its demo plays its three states on its own while on screen;
   under reduced motion the demo shows its last state, still. */
(function initSlides() {
  const slides = Array.from(document.querySelectorAll('[data-slide]'));
  if (!slides.length) return;
  const wide = matchMedia('(min-width: 1001px) and (prefers-reduced-motion: no-preference)');
  const NAV = 60;   /* --nav-h */

  /* ── the demos, stood up once, when the section is close ── */
  const demos = new Map();
  let loading = null;
  const load = () => loading || (loading = import('./demos.js?v=e56d761f').then((mod) => {
    for (const s of slides) {
      const canvas = s.querySelector('[data-demo]');
      if (!canvas) continue;
      const hud = s.querySelector('.demo');
      try {
        const demo = canvas.dataset.demo === 'flyby'
          ? mod.initFlyby(canvas, { reducedMotion, hud, aside: true })
          : mod.initQuadruped(canvas, { reducedMotion, aside: true });
        demos.set(s, demo);
        if (demo.state) demo.onFrame = (dt) => { playOn(s, demo, dt); hudFor(s, demo); };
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
    s.querySelector('.demo__fill')?.style.setProperty('--p', p.toFixed(5));
  };
  const isOn = (s) => { const r = s.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };

  const setDemo = (s, step) => demos.get(s)?.setStep(step);

  /* The quadruped's trial is a timeline, so it runs as one. This maps
     how far through the slide the reader is to how far through the
     trial: the fault (0.40) falls where step 2 begins and the
     correction (0.52) where step 3 does, on one smooth curve (monotone
     cubic) that slows through the fault. */
  const TRIAL = [0, 0.4, 0.52, 1], SLOPE = [1.2, 0.554, 0.576, 1.44];
  const trialAt = (p) => {
    const i = Math.min(2, Math.floor(p * 3)), u = p * 3 - i, v = 1 - u;
    return TRIAL[i] * v * v * (1 + 2 * u) + TRIAL[i + 1] * u * u * (3 - 2 * u)
      + (SLOPE[i] * u * v * v - SLOPE[i + 1] * u * u * v) / 3;
  };
  const stepAt = (p) => Math.min(3, Math.floor(p * 3) + 1);

  /* ── does each slide fit? ──────────────────────────────── */
  const fits = () => {
    for (const s of slides) {
      const text = s.querySelector('.slide__text');
      /* measured as it is when pinned, with one caption showing */
      s.classList.remove('is-unpinned');
      if (wide.matches && !s.dataset.step) s.dataset.step = '1';
      const room = innerHeight - NAV - 16;
      s.classList.toggle('is-unpinned', !!text && text.getBoundingClientRect().height > room);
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
      const step = stepAt(p);
      if (s.dataset.step !== String(step)) s.dataset.step = String(step);
      const demo = demos.get(s);
      if (demo?.setProgress) demo.setProgress(trialAt(p));
      else setDemo(s, step);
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

  /* ── not pinned: the demo plays itself ───────────────────
     The trial runs straight through, rests on its end, and starts
     again; the flyby changes case every few seconds. */
  const RUN_S = 12, REST_S = 2;
  let ran = 0;
  function playOn(s, demo, dt) {
    if (reducedMotion || !dt || pinned(s) || held.has(s)) return;
    ran = (ran + dt) % (RUN_S + REST_S);
    const p = Math.min(1, ran / RUN_S);
    demo.setProgress(trialAt(p));
    marks(s, stepAt(p));
  }
  const auto = new Map();
  setInterval(() => {
    for (const s of slides) {
      if (pinned(s) || !isOn(s)) continue;
      if (held.has(s)) continue;
      if (reducedMotion) { setDemo(s, 3); marks(s, 3); continue; }
      if (demos.get(s)?.setProgress) continue;      /* playOn has it */
      const n = ((auto.get(s) || 0) % 3) + 1;
      auto.set(s, n);
      setDemo(s, n);
      marks(s, n);
    }
  }, 3600);

  fits();
  update();
})();
