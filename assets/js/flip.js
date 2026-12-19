/* ═══════════════════════════════════════════════════════════
   flip.js — a card with a front and a back.

   [data-flip] holds a .flip__front and a .flip__back. Without this
   module both faces show, one after the other. With it they share
   one place and the card turns over: by its "Flip card" button
   (a toggle, aria-pressed), or by a click anywhere on the card. The
   face turned away is inert and hidden from assistive technology.
   Under reduced motion the faces swap without turning.
   ═══════════════════════════════════════════════════════════ */

export function initFlip(root) {
  if (root.classList.contains('is-flip')) return;
  const btn = root.querySelector('[data-flip-btn]');
  const card = root.querySelector('.flip__card');
  const front = root.querySelector('.flip__front');
  const back = root.querySelector('.flip__back');
  if (!btn || !card || !front || !back) return;

  root.classList.add('is-flip');
  btn.hidden = false;

  const set = (on) => {
    root.classList.toggle('is-flipped', on);
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? 'Flip back' : 'Flip card';
    front.inert = on; front.setAttribute('aria-hidden', String(on));
    back.inert = !on; back.setAttribute('aria-hidden', String(!on));
  };
  const toggle = () => set(!root.classList.contains('is-flipped'));

  btn.addEventListener('click', toggle);
  card.addEventListener('click', (e) => {
    if (e.target.closest('a, button') || getSelection()?.toString()) return;
    toggle();
  });
  set(false);
}
