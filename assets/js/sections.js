/* ═══════════════════════════════════════════════════════════
   sections.js — behaviour below the hero.

   The research projects' live scenes and their controls, the awards
   drum, and anchor scrolling. The 3D scenes are loaded only when the research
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

/* ── the research projects ────────────────────────────────
   Ordinary sections: they scroll by like the rest of the page, and
   nothing here reads the scroll position. Each has a live 3D scene
   (demos.js, loaded when the research section comes near) that runs on
   its own while it is on screen.

   The quadruped's trial plays from the start each time it comes into
   view. Its three buttons go to a state and hold it there until the
   project has been scrolled away. The flyby flies on a loop, and its
   slider sets the burn length. Under reduced motion both scenes are
   still, and the controls change them. */
(function initSlides() {
  const slides = Array.from(document.querySelectorAll('[data-slide]'));
  if (!slides.length) return;

  /* the scenes, stood up once, when the section is close */
  let loading = false;
  const load = () => {
    if (loading) return;
    loading = true;
    Promise.all([import('./demos.js?v=ad2c9d3e'), import('./flyby.js?v=ad2c9d3e')]).then(([mod, scale]) => {
      for (const s of slides) {
        const canvas = s.querySelector('[data-demo]');
        if (!canvas) continue;
        try {
          if (canvas.dataset.demo === 'flyby') burn(s, mod.initFlyby(canvas, { reducedMotion, hud: s.querySelector('.demo'), aside: true }), scale);
          else trial(s, mod.initQuadruped(canvas, { reducedMotion, aside: true }));
        } catch (e) { idle(s); }
      }
    }).catch(() => slides.forEach(idle));
  };
  /* no WebGL: the project reads without its scene, so its controls go */
  const idle = (s) => s.querySelectorAll('.tabs, .slide__ctl').forEach((el) => { el.hidden = true; });
  const near = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { near.disconnect(); load(); }
  }, { rootMargin: '55% 0px' });          /* not from the top of the page, so not during its load */
  slides.forEach((s) => near.observe(s));

  /* calls back with true once a good part of the scene is in view, and
     with false once all of it has gone (behind the bar counts as gone) */
  const watch = (s, fn) => new IntersectionObserver(([e]) => {
    if (e.intersectionRatio >= 0.35) fn(true);
    else if (!e.isIntersecting) fn(false);
  }, { threshold: [0, 0.35], rootMargin: '-64px 0px 0px' }).observe(s.querySelector('.demo__panel'));

  /* ── the quadruped's trial ─────────────────────────────── */
  const PHASES = [
    { at: 0.0, status: 'Nominal gait', detail: 'base policy · healthy', tone: 'ok' },
    { at: 0.4, status: 'Fault injected', detail: 'joint_lock · step 200', tone: 'bad' },
    { at: 0.52, status: 'Residual correcting', detail: 'schematic · not a measured trial', tone: 'warn' },
  ];
  /* A run in thirds, one to each state. This maps how far through the
     run it is to how far through the trial: the fault (0.40) falls where
     the second third begins and the correction (0.52) where the last
     does, on one smooth curve (monotone cubic) that slows through the
     fault. */
  const TRIAL = [0, 0.4, 0.52, 1], SLOPE = [1.2, 0.554, 0.576, 1.44];
  const trialAt = (p) => {
    const i = Math.min(2, Math.floor(p * 3)), u = p * 3 - i, v = 1 - u;
    return TRIAL[i] * v * v * (1 + 2 * u) + TRIAL[i + 1] * u * u * (3 - 2 * u)
      + (SLOPE[i] * u * v * v - SLOPE[i + 1] * u * u * v) / 3;
  };
  const RUN_S = 12, REST_S = 2;

  function trial(s, demo) {
    const tabs = s.querySelector('.tabs'), hud = s.querySelector('.demo__hud'), fill = s.querySelector('.demo__fill');
    let ran = 0, seen = false, held = false, step = 0;

    const mark = (n) => {
      if (n === step) return;
      step = n;
      s.dataset.step = String(n);
      tabs.style.setProperty('--step', n);
      tabs.querySelectorAll('.tabs__tab').forEach((t, i) => t.setAttribute('aria-pressed', String(i === n - 1)));
    };
    demo.onFrame = (dt) => {
      if (seen && !held && !reducedMotion) {
        ran = (ran + dt) % (RUN_S + REST_S);
        const p = Math.min(1, ran / RUN_S);
        demo.setProgress(trialAt(p));
        mark(Math.min(3, Math.floor(p * 3) + 1));
      }
      const p = demo.state.progress;
      let ph = PHASES[0];
      for (const x of PHASES) if (p >= x.at - 0.001) ph = x;
      if (hud.dataset.phase !== ph.status) {
        hud.dataset.phase = ph.status;
        hud.dataset.tone = ph.tone;
        hud.querySelector('[data-demo-status]').textContent = ph.status;
        hud.querySelector('[data-demo-detail]').textContent = ph.detail;
      }
      fill.style.setProperty('--p', p.toFixed(5));
    };
    tabs.querySelectorAll('.tabs__tab').forEach((t, i) => t.addEventListener('click', () => {
      held = true;
      mark(i + 1);
      demo.setStep(i + 1);
    }));
    if (reducedMotion) { mark(3); demo.setStep(3); return; }
    mark(1);
    watch(s, (on) => {
      seen = on;
      if (on) return;
      ran = 0; held = false;
      demo.setProgress(0);
      demo.state.progress = 0;
      mark(1);
    });
  }

  /* ── the flyby's burn length ─────────────────────────────
     The write-up's slider: 0 to 1000 along five decades of Π. */
  function burn(s, demo, { SPAN, PLAY_MS, piAt, valueAt, fmtPi }) {
    const range = s.querySelector('[data-pi-range]'), play = s.querySelector('[data-pi-play]');
    const out = s.querySelector('[data-pi-out]'), kept = s.querySelector('[data-pi-kept]');
    const loss = s.querySelector('[data-demo-loss]');
    let raf = 0;

    const set = (v, thumb = true) => {
      const pi = piAt(v), { eta } = demo.setPi(pi);
      const says = `keeps ${(100 * eta).toFixed(eta > 0.999 ? 3 : 1)}% of the impulsive Oberth bonus`;
      if (thumb) range.value = v.toFixed(2);
      out.textContent = fmtPi(pi);
      kept.textContent = `${says} · loss ${loss.textContent} of\u00a0Δv`;
      range.setAttribute('aria-valuetext', `Π ${fmtPi(pi)}, ${says}, loss ${loss.textContent} of Δv`);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      play.removeAttribute('data-playing');
      play.setAttribute('aria-label', 'Play the sweep');
    };
    /* from where the thumb is to `to`, on wall-clock time */
    const run = (to, ms, ease) => {
      const from = Number(range.value);
      let t0 = 0;
      const frame = (now) => {
        t0 ||= now;
        const u = Math.min(1, (now - t0) / ms);
        set(from + (to - from) * ease(u));
        if (u < 1) raf = requestAnimationFrame(frame); else stop();
      };
      raf = requestAnimationFrame(frame);
    };
    const glide = (to) => {
      stop();
      const far = Math.abs(to - Number(range.value));
      if (reducedMotion || far < 1) set(to);
      else run(to, 420 + far * 0.7, (u) => u * u * u * (u * (6 * u - 15) + 10));
    };

    range.addEventListener('pointerdown', stop);
    range.addEventListener('input', () => { stop(); set(Number(range.value), false); });
    range.addEventListener('keydown', (e) => {
      /* a tenth of a decade; Page keys a whole one */
      const by = { ArrowRight: 20, ArrowUp: 20, ArrowLeft: -20, ArrowDown: -20, PageUp: 200, PageDown: -200 }[e.key];
      if (by === undefined) return;
      e.preventDefault();
      stop();
      set(Math.min(SPAN, Math.max(0, Number(range.value) + by)));
    });
    s.querySelectorAll('[data-pi-go]').forEach((b) => b.addEventListener('click', () => glide(valueAt(Number(b.dataset.piGo)))));
    play.addEventListener('click', () => {
      if (play.hasAttribute('data-playing')) { stop(); return; }
      stop();
      if (Number(range.value) >= SPAN - 1) set(0);
      play.setAttribute('data-playing', '');
      play.setAttribute('aria-label', 'Pause the sweep');
      run(SPAN, PLAY_MS * (1 - Number(range.value) / SPAN), (u) => u);
    });
    watch(s, (on) => { if (!on) stop(); });
    set(Number(range.value));
  }
})();
