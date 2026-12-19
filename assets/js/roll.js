/* ═══════════════════════════════════════════════════════════
   roll.js — numbers that roll up like an odometer.

   [data-roll] holds a plain number ("4.86", "02", "14"). Each digit
   becomes a column the width of the real glyph, with a reel of 0–9
   that turns to it when the number comes into view, the columns a
   beat apart. The final glyph stays in place, transparent, so the
   width and the baseline never move; the column clips with
   clip-path rather than overflow, which would shift the baseline.

   The whole number is kept as one string for a screen reader; the
   reels are hidden from it. Without scripting, or under reduced
   motion, the number is simply the number.
   ═══════════════════════════════════════════════════════════ */

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function initRoll(el) {
  if (reduced || el.dataset.rolled) return;
  const text = el.textContent.trim();
  if (!/\d/.test(text)) return;
  el.dataset.rolled = '';

  const said = document.createElement('span');
  said.className = 'u-sr';
  said.textContent = text;
  const shown = document.createElement('span');
  shown.className = 'roll';
  shown.setAttribute('aria-hidden', 'true');

  let col = 0;
  for (const ch of text) {
    if (!/\d/.test(ch)) { shown.append(ch); continue; }
    const c = document.createElement('span');
    c.className = 'roll__col';
    c.style.setProperty('--d', ch);
    c.style.setProperty('--i', String(col++));
    c.append(ch);
    const reel = document.createElement('span');
    reel.className = 'roll__reel';
    for (let k = 0; k <= 9; k++) {
      const g = document.createElement('span');
      g.textContent = String(k);
      reel.append(g);
    }
    c.append(reel);
    shown.append(c);
  }
  el.textContent = '';
  el.append(said, shown);

  const io = new IntersectionObserver((entries) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    io.disconnect();
    /* a frame after the reels are laid out at 0, so they travel */
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('is-rolled')));
  }, { threshold: 0.6 });
  io.observe(el);
}
