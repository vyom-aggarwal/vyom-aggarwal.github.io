# vyom-aggarwal.github.io

Personal portfolio for Vyom Aggarwal, served from this repository's root by
GitHub Pages at <https://vyom-aggarwal.github.io/>.

Static HTML, CSS and ES modules. No framework, no bundler, no package manager,
no dependency install. Open `index.html` and it runs.

---

## Running it locally

```bash
python .claude/devserver.py 4321
```

Then open <http://localhost:4321/>.

That is a plain static server with caching switched off. `python -m http.server`
also works, but it sends no cache headers, so browsers hold on to old scripts
and images across reloads and you end up looking at yesterday's build.

---

## Layout

```
index.html          The whole page. Every word of both project write-ups is in
                    here, including the content inside the dialogs, so a crawler
                    and a visitor without JavaScript both read all of it.
404.html

assets/css/         tokens · base · hero · sections · panels · projects · footer
assets/js/          hero      page chrome: theme, bar and progress, menu, ⌘K,
                              entrances, manifesto fill, footer wordmark
                    sections  the pinned research slides, anchors, lazy components
                    clock     live Pacific time and the email COPY button
                    stack     the experience card stack
                    flip      the education flip cards
                    roll      numbers that roll up like an odometer
                    terrain   the hero's potential-field map (raw WebGL)
                    demos     the two research demos in 3D: the quadruped, the flyby
                    projects · flyby   the write-up dialogs and the 2D flyby explorer
                    oberth.js   the Oberth atlas's flyby simulator, vendored
                    three.module.min.js   vendored, MIT
assets/fonts/       Geist, Geist Mono, Instrument Serif — SIL OFL
assets/img/         icons
tools/stamp.py      Cache-busting stamper. See below.
```

`assets/css/tokens.css` is the single source for every colour, size, space and
duration. Nothing downstream hardcodes a value, and the measured contrast of
every text pair, for both themes and the navy band, is recorded in that file's
header.

`404.html` loads only `/assets/css/tokens.css` and `/assets/css/base.css`, by
absolute path and without a stamp.

---

## After changing anything under `assets/`

```bash
python tools/stamp.py
```

Every stylesheet, module and image keeps the same filename for its whole life
while its contents change underneath, and both browsers and GitHub Pages cache
on the URL. Without a stamp, a returning visitor keeps the version they already
have and your update never reaches them. This appends `?v=<hash>` to every
reference and commits the result.

It also reports two things worth watching: an asset that is referenced but
missing from disk, and an asset on disk that nothing references. The second is
usually the tell that a rename only half landed.

Run it before committing, and commit what it rewrites. The output is part of
the site, not a build artefact — the site serves correctly without ever running
it again.

Two rules keep the stamper working, because it finds references by pattern:

- New CSS and JS filenames are lowercase letters only (`stack.js`, not
  `card-stack.js` or `Stack.js`). Anything else is silently left unstamped.
- Every import is a literal, single-quoted relative path:
  `import('./stack.js')` or `from './roll.js'`. A computed or double-quoted
  path is never stamped.

When editing a reference by hand or by search, match the stamp optionally,
`foo\.js(\?v=[0-9a-f]+)?`, or the edit misses every reference that already
carries one.

---

## What the page is

Sections behind one set of anchors: `#overview`, `#profile`, `#research` (also
`#projects`), `#method`, `#work`, `#education`, `#awards`, `#contact`.

Dark by default, warm charcoal (`#181714`) with cream ink, and a warm paper
light theme (`#F6F1EA`, ink `#22282A`) on the toggle. The choice is saved in
`localStorage` and applied by the inline script in `<head>` before first paint,
so there is no flash of the wrong theme. The contact band is deep navy
(`#111A2E`) in both themes; `.band` re-scopes the tokens for it. The simulation
screens stay dark in both themes; they carry scoped tokens under `.instrument`,
and `flyby.js` reads `--signal`, `--limb`, `--ink`, `--ink-2`, `--ink-3` and
`--hair-2` from there. One accent blue (`#8099FF` dark, `#2D4ED8` light);
orange only for faults, burns and live dots; a green `--ok` only for the
decorative "available" dot.

Type is Geist for body and UI, Geist Mono for labels and data, and Instrument
Serif, regular and italic, for display headings and italic accents. All three
are self-hosted, each with a metric-matched fallback `@font-face` in `base.css`.
Only Geist and Instrument Serif italic are preloaded.

The layout is a strict 12-column grid of rounded panels (24px), with pill
buttons and tags, under a floating nav bar that carries a scroll-progress
hairline. The bar is a solid fill over the hero and turns to frosted glass once
the hero is out of view, because blurring the live terrain canvas every frame is
expensive on phones. Only the first screen's CSS (tokens, base, hero) is in the
head; the other stylesheets are linked in the body just before the sections
that use them.

The hero sits on a potential field drawn as contour lines (`terrain.js`). The
pointer is a softened point mass that bends the equipotentials; a click drops a
labelled mass that fades. It is decorative and aria-hidden, and without WebGL
the hero is just its type. The hero strip shows the live time in California
(`clock.js`). ⌘K / Ctrl K opens a command menu.

About is a serif manifesto that fills in as it scrolls, two columns of text,
four number tiles that roll up (`roll.js`) and a spec-sheet panel.

The research section pins each project for three screens of scroll and plays
its live 3D demo through three states (`initQuadruped` and `initFlyby` in
`demos.js`). A pill step control follows along; pressing a step scrolls to it.
The quadruped is a schematic of the mechanism (nominal, fault at step 200,
correction), labelled as such; the flyby is the vendored simulator's own output
for Π = 1, 10 and 100. Slides pin only at 1001px wide and up, and only without
reduced motion. A window 760px tall or shorter gets a compact slide that fits
about 600px, and `sections.js` unpins any slide whose content is still taller
than the viewport (`.is-unpinned`) rather than let it draw over its neighbour.

Method is four numbered steps joined by arrows. Experience is a card stack
(`stack.js`: drag or swipe, arrow buttons, dots, arrow keys, and a polite live
region that says "1 of 4"). Education is two flip cards (`flip.js`). Awards is a
bento grid that becomes a horizontal scroll-snap row on phones.

The footer is the navy band: a four-column index (Index, Elsewhere including
the Oberth interactive article, Projects opening the write-ups by deep link, and
Say hello with the email, a copy button, phone, live time and "Open to
internships"), a serif wordmark fitted to its column, a 0 / 0 / 0 spec box
(cookies, trackers, frameworks) and a Back to top pill.

The stack, flip and roll components start lazily: `sections.js` watches for
each with an IntersectionObserver and imports its module when it comes near.
Without JavaScript every stack and flip card is a plain list or card, and the
write-ups show inline.

Each project's button opens a native `<dialog>` carrying the full write-up,
deep-linkable at `#project/fault-tolerant-control` and
`#project/oberth-efficiency-atlas`, with the first also addressable per step,
`#project/fault-tolerant-control/3`.

---

## Credits

`assets/js/oberth.js` is `explorer/sim.js` from
[oberth-efficiency-atlas](https://github.com/vyom-aggarwal/oberth-efficiency-atlas),
with its commit recorded in the file header. It is vendored, not rewritten: to change
it, change it there and copy it over.
Font licences are in `assets/fonts/LICENSES.md`.
