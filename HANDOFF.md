# HANDOFF

First written 2026-09-10, when the redesign was promoted from `redesign/` to
the repository root and became the live site. Rewritten 2026-12-18 for the v4
redesign (warm charcoal and paper, Instrument Serif, the navy contact band).

Status and quirks live here and are expected to rot. The code wins.

---

## 1. Orientation

Vyom Aggarwal's portfolio: a 15-year-old sophomore at River Islands High School,
dual-enrolled at San Joaquin Delta College, doing student research at MIT CSAIL
and the AIEA Lab at UC Santa Cruz.

The audience is research mentors, lab PIs, internship reviewers and admissions
readers, and they are skeptical by default. **The site's credibility comes from
what it refuses to claim**, not from what it asserts. Both project write-ups
state plainly what is not built and what is not verified, and the fault-recovery
project keeps the paragraph explaining that every recovery figure predating a
criterion rebuild was discarded. Do not trim those to save space. They are the
most persuasive thing on the page.

The positioning is aerospace-directed: control that has to hold after something
breaks. Earlier versions kept the word "aerospace" out of the copy entirely. v4
says it, as a direction and nothing more: the hero lede ends "Aiming at
aerospace.", and the about text names aerospace as the field being aimed at and
the internship being sought. That is the limit. The copy still claims no
aerospace role, course or affiliation, because none exists; the work it points
to is fault tolerance, control, dynamics and simulation. Keep any new mention of
the word on the same side of that line.

---

## 2. Ground rules that shaped the build

- **No invented facts.** Every number on the page traces to something real: the
  research repository's CSVs, the Oberth atlas repository's numbers files, or a simulator run. Where a
  figure could only be obtained by inventing it, there is no figure.
- **No build step.** Static files, served as-is. `tools/stamp.py` writes cache
  busters into the source and its output is committed; the site never needs it
  run to serve correctly.
- **One accent.** One blue (`#8099FF` dark, `#2D4ED8` light). Orange only for
  faults, burns and live dots. A green `--ok` token exists only for the
  decorative "available" dot and never carries text. No fourth hue. The
  instrument screens have their own blue and orange pair (`--signal`,
  `--limb`) with the same meanings.
- **Two themes.** Dark by default, warm charcoal `#181714` with cream ink; a
  warm paper light theme, `#F6F1EA` with ink `#22282A`. The toggle is saved in
  `localStorage` and applied by the inline `<head>` script before first paint,
  so there is no flash. The contact band is deep navy `#111A2E` in both themes
  (`.band` re-scopes the tokens), and the simulation screens stay dark in both
  (`.instrument`, whose scoped tokens `flyby.js` reads). Measured contrast for
  both themes and the band is in the header of `tokens.css`.
- **Things deliberately removed and not coming back:** the custom cursor
  (`cursor.js` is deleted), the compile intro, the % ruler, and the G grid
  overlay (removed in 7026992).

---

## 3. Current state

v4 is a restyle and rebuild of the sections around the same content and the
same anchors: `#overview #profile #research` (also `#projects`) `#method #work
#education #awards #contact`.

- **Type.** Geist (body, UI), Geist Mono (labels, data), Instrument Serif
  regular and italic (display headings, italic accents). All self-hosted, each
  with a metric-matched fallback `@font-face` in `base.css`. Only Geist and
  Instrument Serif italic are preloaded.
- **Layout.** A strict 12-column grid, rounded panels (24px), pill buttons and
  tags, a floating nav bar with a scroll-progress hairline. Over the hero it is
  a dense fill; once the hero is out of view `hero.js` adds `.is-glass` and it
  turns to frosted glass (`backdrop-filter` with the `-webkit-` prefix). See §4.
- **CSS loading.** Only `tokens.css`, `base.css` and `hero.css` sit in the
  head. `sections.css`, `panels.css` and `projects.css` are linked in the body
  just before About, and `footer.css` just before the footer: a body stylesheet
  holds back only the content after it. The `<noscript>` overrides in the head
  are prefixed `html:not(.js)` so they still beat the later sheets.
- **Hero.** The potential field (`terrain.js`) and live Pacific time
  (`clock.js`).
- **About.** Serif manifesto that fills on scroll, two-column text, roll-up
  tiles (`roll.js`), spec-sheet panel.
- **Research.** Pinned slides with live 3D demos (`initQuadruped` and
  `initFlyby` in `demos.js`) and a pill step control whose buttons scroll to
  that step. Slides pin only at `min-width: 1001px` with
  `prefers-reduced-motion: no-preference`; see §4 for the short-window rule.
- **Method.** Four numbered steps joined by arrows.
- **Experience.** Card stack (`stack.js`): drag or swipe, arrow buttons, dots,
  arrow keys, and a polite live region reading "1 of 4".
- **Education.** Flip cards (`flip.js`).
- **Awards.** Bento grid; a horizontal scroll-snap row on phones.
- **Footer.** The navy band: four-column index (Index /01; Elsewhere /02,
  including the Oberth interactive article; Projects /03, opening the write-ups
  by deep link; Say hello /04, with email and COPY button, phone, live time and
  "Open to internships"), a fitted serif wordmark, the 0/0/0 spec box, a Back to
  top pill. The bottom line reads "© 2026 Vyom Aggarwal · Student researcher".
- **Write-ups.** Same content and mechanics as before (`projects.js`),
  restyled with serif headings.
- **Lazy components.** `sections.js` starts the stack, flip and roll modules
  through an IntersectionObserver (`import('./stack.js')` and so on). Without
  JavaScript every stack and flip card is a plain list or card, and the
  write-ups show inline through the `<noscript>` styles.
- **404.** Loads only `/assets/css/tokens.css` and `/assets/css/base.css`,
  absolute and unstamped.

Lighthouse (v4), measured 2026-12-18 with Lighthouse 13.5 against the local
dev server (uncompressed, HTTP/1.1, headless Chrome with software WebGL):

| | Desktop | Mobile, simulated 4G |
|---|---|---|
| Performance | 99–100 | 83–90 |
| Accessibility | 100 | 100 |
| Best practices | 100 | 100 |
| SEO | 100 | 100 |
| CLS | 0.001 | 0.0005 |

The same setup scores `main` (v3) at 79–80 on mobile, so these are comparable
to each other, not to the 97/98 recorded for v3 on the live site. Re-run
against the deployed site after merging; GitHub Pages serves gzip over HTTP/2,
which this setup does not.

**Safari is untested.** Three things are most likely to differ there:
`backdrop-filter` on the glass bar, `background-clip: text` on the manifesto
fill, and `backface-visibility` on the 3D flip cards.

---

## 4. Things that have bitten, more than once

**Cache staleness.** This cost hours across the build, twice producing a page
that appeared not to have changed at all. Two causes, both now handled: the dev
server sends no-store, and every asset URL carries a content hash. If something
looks stale, check the served bytes with `curl` before believing the browser.

**Find-and-replace against stamped URLs.** Editing a reference by plain string
match silently misses once `?v=` has been appended. It has produced a model
swapped but its poster left pointing at the old image, and an import line that
quietly failed. Always match the stamp optionally: `foo\.js(\?v=[0-9a-f]+)?`.

**Premultiplied alpha.** Three.js canvases are premultiplied, so additive
blending uses `blendSrc = ONE`. A shader writing `vec4(colour, a)` adds the full
colour regardless of alpha and blows out to white. Write `vec4(colour * a, a)`.
Both the atmosphere and the shared halo of the old Earth hero had this bug;
the same rule applies to anything new drawn with Three.js in `demos.js`.

**`overflow: hidden` disables `position: sticky`** in every browser. Nothing
with `overflow: hidden` may be an ancestor of a sticky element. The research
slide's sticky pin (`.slide__pin`) sits outside the clipped demo panel for that
reason, and the clipped elements that remain (`.demo__panel`, the nav bar, the
footer) each carry a comment noting that no sticky element lives inside.

**Opacity on an ancestor removes descendants from Chrome's LCP candidate set.**
Fading the whole panel in on load suppressed the metric entirely on mobile. The
hero headline's entrance and the `[data-reveal]` entrances are transform-only
for that reason; keep any new entrance on an LCP candidate the same.

**The preview pane in the Claude Code desktop app runs `requestAnimationFrame`
at 1 fps.** Nothing animated can be judged there, and several apparent bugs were
that throttling. Verify motion in a real browser window.

**Headless Chrome barely runs rAF either.** Screenshots catch stale frames, and
a `toDataURL` a tick after a render returns an empty image because WebGL clears
the drawing buffer after compositing. Render and read in the same task. (The
old scene modules exposed a `snapshot()` for this; the current ones do not.)

**`backdrop-filter` over a live canvas.** Blurring the animated terrain behind
the glass bar forces a re-blur every frame. On a throttled phone that was about
800 ms of blocking time and took mobile performance from about 83 to 66. The
bar is therefore solid over the hero and frosted only once the hero (and its
paused canvas) is out of view. Keep any new blur off live canvases.

**Pinned slides at short viewports.** A slide pinned for three screens is a
sticky box exactly one viewport tall; if its content is taller, it draws over
the slide before it. That shipped once: project 02's numeral drew over project
01 in a short window. The rule now: a window 760px tall or shorter
(`max-height: 760px`) gets a compact slide layout sized to fit about 600px under
the bar, and `sections.js` measures each slide and unpins any that still do not
fit (`.is-unpinned`), so it reads as a normal page section. If you add content
to a slide, check it at a short window height, and keep the compact rules in
`sections.css` in step.

---

## 5. Open threads

1. **Re-run Lighthouse on the deployed site** after merging; §3 has the local
   numbers and why they are not comparable to the old ones.
2. **Both write-ups were re-checked against their repositories on 3 December.**
   The fault-recovery one now quotes the re-run Baseline A (700-step window), the
   held-out amplitude-controller result and the four-policy offset probes (the
   last from the commit message of c6359f1, since the probe output is not
   committed). The Oberth one quotes the 19 October audit (600 tests, 69/69
   outputs); its analysis numbers and the nine-claim register were unchanged, and
   Robbins (1966) is still unread. Re-check both whenever either repository moves.
3. **Safari is untested.** See §3: `backdrop-filter`, `background-clip: text`
   on the manifesto, and `backface-visibility` on the flip cards.
4. **The quadruped is a stand-in.** It is geometry authored from primitives in
   Laikago proportions. The URDF the research actually trains on ships inside
   pybullet's own data directory, not in the project repository, so its
   redistribution licence was never cleared. It is built in `initQuadruped` in
   `assets/js/demos.js` (there is no `kit.js`); swapping it means replacing the
   robot construction there.
5. **The old site is gone from the root but lives in history.** If anything from
   it is wanted back, it is in the commits before this promotion.

---

## 6. Repository

The site is the root. `.claude/` holds local tooling and is gitignored, so
`devserver.py` will not be in a fresh clone — the README documents it, and
`python -m http.server` is a workable substitute if you remember the caching
caveat.

After changing anything under `assets/`, run `python tools/stamp.py` and commit
what it rewrites. New CSS and JS filenames must be lowercase letters only, and
every import must be a literal single-quoted relative path (`import('./stack.js')`,
`from './roll.js'`), or the stamper will not find them.
