/* ═══════════════════════════════════════════════════════════
   clock.js — live local time, and the copy button.

     [data-clock]    filled with the time in California (Pacific),
                     e.g. "08:27 PM PST", refreshed each minute on
                     the minute. Hidden until it has a value, so a
                     visitor without scripting sees nothing empty.
     [data-copy]     copies its value to the clipboard and shows a
                     copied state for a moment. A polite live region
                     next to it says so to a screen reader.
   ═══════════════════════════════════════════════════════════ */

const fmt = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles', hour: '2-digit', minute: '2-digit', timeZoneName: 'short',
});

export function initClock() {
  const clocks = Array.from(document.querySelectorAll('[data-clock]'));
  const paint = () => {
    const now = new Date();
    const text = fmt.format(now);
    for (const c of clocks) {
      if (c.textContent !== text) c.textContent = text;
      c.dateTime = now.toISOString();
      c.closest('[data-clock-wrap]')?.removeAttribute('hidden');
    }
    /* next tick on the minute boundary, not every second */
    setTimeout(paint, 60000 - (now.getSeconds() * 1000 + now.getMilliseconds()) + 50);
  };
  if (clocks.length) paint();

  document.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.hidden = false;
    const label = btn.querySelector('[data-copy-label]') || btn;
    const idle = label.textContent;
    const say = btn.parentElement.querySelector('[data-copy-say]');
    let t = 0;
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
      } catch (e) {
        if (say) say.textContent = 'Copy failed. Select the address instead.';
        return;
      }
      btn.dataset.copied = '';
      label.textContent = 'Copied';
      if (say) say.textContent = 'Email address copied.';
      clearTimeout(t);
      t = setTimeout(() => {
        delete btn.dataset.copied;
        label.textContent = idle;
        if (say) say.textContent = '';
      }, 1800);
    });
  });
}
