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

assets/css/         tokens · base · hero · sections · projects · footer
assets/js/          hero      page chrome: theme, bar and progress, menu, ⌘K,
                              painted strips, footer wordmark
                    vehicle   the rocket on the first screen (raw WebGL)
                    sections  the research scenes and their controls, the awards drum
                    clock     live Pacific time and the email COPY button
                    demos     the two research demos in 3D: the quadruped, the flyby
                    projects · flyby   the write-up dialogs and the 2D flyby explorer
                    oberth.js   the Oberth atlas's flyby simulator, vendored
                    three.module.min.js   vendored, MIT
assets/fonts/       Livery (this site's own), Geist (SIL OFL)
assets/img/         icons
tools/stamp.py      Cache-busting stamper. See below.
tools/livery.py     Draws the display face and writes livery.woff.
```

`assets/css/tokens.css` is the single source for every colour, size, space and
duration. Nothing downstream hardcodes a value, and the measured contrast of
every text pair, for both themes, is recorded in that file's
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

- New CSS and JS filenames are lowercase letters only (`vehicle.js`, not
  `launch-vehicle.js` or `Vehicle.js`). Anything else is silently left unstamped.
- Every import is a literal, single-quoted relative path:
  `import('./vehicle.js')` or `from './oberth.js'`. A computed or double-quoted
  path is never stamped.

When editing a reference by hand or by search, match the stamp optionally,
`foo\.js(\?v=[0-9a-f]+)?`, or the edit misses every reference that already
carries one.

---

## What the page is

Sections behind one set of anchors: `#overview`, `#research` (also
`#projects`), `#work`, `#education`, `#awards`, `#contact`.

The look is a launch vehicle's livery: the black and white blocks, called a
roll pattern, that let cameras measure how far a rocket has turned. Flat sky
blue, white paint, black blocks. Day is the default theme and night is on the
toggle; the choice is saved in `localStorage` and applied by the inline script
in `<head>` before first paint. The research section and the simulations stay
dark in both themes, on tokens scoped under `.instrument`, which `flyby.js` and
`demos.js` read (`--signal`, `--limb`, `--paint`, `--ink`, `--ink-2`, `--ink-3`,
`--hair-2`, `--inst-bg`). Orange only ever means a fault, a burn or a live dot.

Display type is **Livery**, a heavy block face drawn for this site by
`tools/livery.py` (standard library only). It has one case and no Greek, so
never set Π, η or Δ in it. `python tools/livery.py "SOME TEXT"` prints a line's
width in em, which is how the full-width lines are fitted. Everything else is
Geist. Both are self-hosted and preloaded.

The mark in the bar is a V and an A sharing a stroke. Turned half way round it
is the same shape, so it rolls on hover.

The first screen is `vehicle.js`: one fragment shader drawing a solid of
revolution with the name painted round it. It rolls, follows the pointer, and
launches over the first 80% of a screen of scroll. The shader compiles in the
background. Without graphics hardware it is redrawn only on scroll; without
WebGL or scripting a flat CSS version stands in; under reduced motion it is
still.

Each research project is an ordinary section about a screen tall, with its scene
filling the space behind the words on a wide screen and standing under them on a
narrow one (`initQuadruped` and `initFlyby` in `demos.js`). Nothing pins: the
scenes run on their own while they are on screen. Both are chronophotographs:
exposures at equal steps of time left standing in one frame. The quadruped is a
schematic of the mechanism (nominal, fault at step 200, correction), labelled as
such, and its trial plays from the start each time it comes into view. The flyby
is the vendored simulator's own output, flown again for whatever burn length Π
its slider asks for (0.01 to 1000, the write-up's scale), each blade one equal
step of time and as tall as the craft is fast.

Work is a list of organisations, Education two
edge-to-edge blocks, and Awards a six-sided drum turned by the scroll (a plain
list on phones, under reduced motion and without scripting). ⌘K / Ctrl K opens
a command menu.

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
