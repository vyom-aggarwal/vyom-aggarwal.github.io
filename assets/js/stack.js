/* ═══════════════════════════════════════════════════════════
   stack.js — a deck of cards, the next two peeking behind.

   [data-stack] holds an ordered list ([data-stack-list]); without
   this module it is simply that list. With it, the list becomes a
   stack: the front card is the current one, the next two sit behind
   it, offset and scaled down, and the rest wait out of sight.

   Moved by drag or swipe on the front card, the arrow buttons, the
   dots, or ←/→ (and Home/End) while the deck has focus. The counter
   reads "01 / 04", and a polite live region says "1 of 4" and the
   card's heading to a screen reader. Cards behind the front one are
   inert and hidden from assistive technology, so the deck reads as
   one card at a time. Under reduced motion the cards change without
   travelling (the CSS transitions collapse to nothing).
   ═══════════════════════════════════════════════════════════ */

const pad = (k) => String(k).padStart(2, '0');

export function initStack(root) {
  if (root.classList.contains('is-stack')) return;
  const list = root.querySelector('[data-stack-list]');
  const cards = list ? Array.from(list.children) : [];
  const n = cards.length;
  if (n < 2) return;

  const count = root.querySelector('[data-stack-count]');
  const say = root.querySelector('[data-stack-say]');
  const dotsBox = root.querySelector('[data-stack-dots]');
  const prev = root.querySelector('[data-stack-prev]');
  const next = root.querySelector('[data-stack-next]');
  const title = (c) => c.querySelector('h3')?.textContent.trim() || '';
  let cur = 0;

  root.classList.add('is-stack');
  list.tabIndex = 0;
  list.setAttribute('aria-roledescription', 'card stack');
  list.setAttribute('aria-label', 'Roles, one at a time. Use the arrow keys to move.');

  const dots = cards.map((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'stack__dot';
    b.setAttribute('aria-label', `${i + 1} of ${n}: ${title(c)}`);
    b.addEventListener('click', () => go(i));
    dotsBox?.appendChild(b);
    return b;
  });

  /* Every card takes the tallest card's height, so the two behind the
     front one always peek out below it; the deck adds the two peeks. */
  const size = () => {
    let tallest = 0;
    for (const c of cards) c.style.height = '';
    for (const c of cards) tallest = Math.max(tallest, c.offsetHeight);
    for (const c of cards) c.style.height = `${tallest}px`;
    list.style.height = `${tallest + 2 * 14}px`;
  };

  const layout = () => {
    cards.forEach((c, i) => {
      const k = (i - cur + n) % n;
      c.dataset.k = String(Math.min(k, 3));
      const front = k === 0;
      c.inert = !front;
      c.setAttribute('aria-hidden', String(!front));
    });
    dots.forEach((d, i) => d.setAttribute('aria-current', String(i === cur)));
    if (count) count.textContent = `· ${pad(cur + 1)} / ${pad(n)}`;
  };

  function go(to, { announce = true } = {}) {
    cur = ((to % n) + n) % n;
    layout();
    if (announce && say) say.textContent = `${cur + 1} of ${n}: ${title(cards[cur])}`;
  }

  prev?.addEventListener('click', () => go(cur - 1));
  next?.addEventListener('click', () => go(cur + 1));
  list.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); go(cur + 1); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); go(cur - 1); }
    else if (e.key === 'Home') { e.preventDefault(); go(0); }
    else if (e.key === 'End') { e.preventDefault(); go(n - 1); }
  });

  /* ── drag and swipe ─────────────────────────────────────
     The front card follows the pointer sideways and tilts a little;
     past a threshold it goes, otherwise it springs back. Vertical
     movement is left to the page (touch-action: pan-y). */
  let x0 = null, y0 = 0, dx = 0, id = null, dragging = false;
  const front = () => cards[cur];
  list.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('a, button')) return;
    x0 = e.clientX; y0 = e.clientY; dx = 0; id = e.pointerId; dragging = false;
  });
  list.addEventListener('pointermove', (e) => {
    if (x0 === null || e.pointerId !== id) return;
    dx = e.clientX - x0;
    if (!dragging) {
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(e.clientY - y0)) return;
      dragging = true;
      list.setPointerCapture(id);
      root.classList.add('is-dragging');
    }
    front().style.setProperty('--dx', `${dx}px`);
  });
  const end = (e) => {
    if (x0 === null || (e && e.pointerId !== id)) return;
    const card = front();
    root.classList.remove('is-dragging');
    card.style.removeProperty('--dx');
    if (dragging && Math.abs(dx) > Math.min(90, list.clientWidth * 0.18)) go(cur + (dx < 0 ? 1 : -1));
    x0 = null; dragging = false; dx = 0;
  };
  list.addEventListener('pointerup', end);
  list.addEventListener('pointercancel', end);

  new ResizeObserver(size).observe(list);
  document.fonts?.ready.then(size);
  go(0, { announce: false });
  size();
}
