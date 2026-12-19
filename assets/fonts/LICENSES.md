# Self-hosted faces

All are SIL Open Font License 1.1.

| File | Family | Copyright | Source | Bytes |
|---|---|---|---|---|
| `Geist-var.woff2` | Geist, variable 100–900 | © 2023 Vercel, in collaboration with basement.studio | npm `geist@1.3.1`, `dist/fonts/geist-sans/Geist-Variable.woff2` | 56,800 |
| `GeistMono-var.woff2` | Geist Mono, variable 100–900 | © 2023 Vercel, in collaboration with basement.studio | npm `geist@1.3.1`, `dist/fonts/geist-mono/GeistMono-Variable.woff2` | 58,048 |
| `instrument-serif-latin-400-normal.woff2` | Instrument Serif, regular | Copyright 2022 The Instrument Serif Project Authors (https://github.com/Instrument/instrument-serif) | npm `@fontsource/instrument-serif@5.3.1`, `files/instrument-serif-latin-400-normal.woff2` | 21,032 |
| `instrument-serif-latin-400-italic.woff2` | Instrument Serif, italic | Copyright 2022 The Instrument Serif Project Authors (https://github.com/Instrument/instrument-serif) | npm `@fontsource/instrument-serif@5.3.1`, `files/instrument-serif-latin-400-italic.woff2` | 22,128 |

None of the faces carries Greek, so Π, η and Δ in the project write-ups fall
back to the system UI face glyph by glyph. That is deliberate: they read as
symbols, and another download for three characters is not worth it.

The font files are never renamed or edited, so their URLs need no cache stamp.
Each `@font-face` in `base.css` has a metric-matched fallback face (local Arial,
Georgia or Consolas with `size-adjust` and ascent/descent overrides measured
from these files), so the swap from fallback to webfont moves nothing.
