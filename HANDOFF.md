# HANDOFF

First written 2026-09-10, when the redesign was promoted from `redesign/` to
the repository root and became the live site. Rewritten 2026-12-21 for v5,
"livery", which replaced the whole look of v4 (warm charcoal, Instrument Serif)
around the same content.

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
breaks. Earlier versions kept the word "aerospace" out of the copy entirely. Since
v4 it is said, as a direction and nothing more: the hero lede ends "Aiming at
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
- **Colour has jobs.** Sky, white and black carry the design. Orange only for
  faults, burns and live dots; blue for coast and healthy. No fourth hue.
- **Two themes.** Day by default, night on the toggle, applied by the inline
  `<head>` script before first paint. The research section and simulations are
  dark in both (`.instrument`). Measured contrast is in the header of
  `tokens.css`.
- **No decorative annotations.** No section numbers, "Fig. 01", spec callouts
  or tags that say nothing. The owner asked for them out.
- **Things deliberately removed and not coming back:** the custom cursor
  (`cursor.js` is deleted), the compile intro, the % ruler, the G grid overlay
  (removed in 7026992), and with v5 the terrain, card stack, flip cards and
  odometer modules.

---

## 3. Current state

The README describes what each part is. What it does not say:

- **CSS loading.** Only `tokens.css`, `base.css` and `hero.css` sit in the head.
  `sections.css` and `projects.css` are linked in the body just before About,
  `footer.css` just before the footer. The `<noscript>` overrides in the head are
  prefixed `html:not(.js)` so they still beat the later sheets.
- **The vehicle** sizes itself to the band between the two blocks of hero text:
  a short window flattens its climb and lowers it. The name keeps its size (it
  may shrink by a tenth at most): an earlier version thinned the vehicle freely
  and the owner found the name squeezed. Only the tail is turned toward the
  viewer (`LEAN`) so the bell can be seen into; the letters stand straight.
- **The flame answers the scroll.** Scrolling moves the vehicle far faster than
  its gas streams, so a flame at its usual pace rides along like a still
  picture (the owner saw this twice). `stream()` in `vehicle.js` measures how
  fast the vehicle is moving and speeds up the gas (`uTime`), the flicker
  (`uChurn`) and the roughness (`uRush`), and stretches or bunches the plume
  with the direction (`uPush`). Judge it from frames taken mid-scroll, not at rest.
- **The trial's timeline is continuous.** `trialAt()` in `sections.js` maps the
  scroll to the trial's progress, so the bar glides instead of leaping between
  three states; the captions still switch at thirds, and the curve passes the
  fault (0.40) and the correction (0.52) exactly there. In the write-up the
  slider's thumb glides to its six stops (`moveTo()` in `projects.js`).
- **The quadruped's trail** is a ring of instanced lines written every 1/14 s and
  carried back by the ground's own run, so spacing is speed. The robot's speed is
  part of the schematic, not data.
- **The flyby's blades** come from the simulator's velocities. The caption's
  sentence about them has to stay true if the scene changes.
- **The slide fit test** measures a slide as it is when pinned, with one caption
  showing. Measuring it unpinned made it stay unpinned.
- **404** loads only `/assets/css/tokens.css` and `/assets/css/base.css`,
  absolute and unstamped.

Lighthouse (v5), measured 2026-12-21 against a local static server
(uncompressed, HTTP/1.1, headless Chrome using this machine's GPU):

| | Desktop | Mobile, simulated 4G |
|---|---|---|
| Performance | 100 | 97 |
| Accessibility | 100 | 100 |
| Best practices | 100 | 100 |
| SEO | 100 | 100 |
| CLS | 0 | 0 |

PageSpeed Insights runs without a GPU, so its performance number may differ.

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
Fading the whole panel in on load suppressed the metric entirely on mobile. Keep
any entrance on an LCP candidate transform-only.

**Asking whether a shader compiled stops the page until it has.** The vehicle's
took 576 ms of the main thread and mobile performance to 67; the 3D scenes made
a 762 ms hitch in the scroll. `vehicle.js` polls `KHR_parallel_shader_compile`
and `demos.js` uses `compileAsync`. Never check compile status right after linking.

**The preview pane in the Claude Code desktop app runs `requestAnimationFrame`
at 1 fps.** Nothing animated can be judged there, and several apparent bugs were
that throttling. Verify motion in a real browser window.

**Headless Chrome barely runs rAF either.** Screenshots catch stale frames, and
a `toDataURL` a tick after a render returns an empty image because WebGL clears
the drawing buffer after compositing. Render and read in the same task. (The
old scene modules exposed a `snapshot()` for this; the current ones do not.)

**`backdrop-filter` over a live canvas** re-blurs every frame. It cost v4 about
800 ms of blocking time on a throttled phone. v5 uses none.

**Pinned slides at short viewports.** A slide pinned for three screens is a
sticky box exactly one viewport tall; if its content is taller, it draws over
the slide before it. That shipped once: project 02's numeral drew over project
01 in a short window. The rule now: a window 800px tall or shorter
(`max-height: 800px`) gets a compact slide layout sized to fit about 600px under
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
3. **Safari is untested.** Most likely to differ: `background-clip: text` on the
   manifesto and the 3D transforms of the awards drum.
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
every import must be a literal single-quoted relative path (`import('./vehicle.js')`,
`from './oberth.js'`), or the stamper will not find them.
