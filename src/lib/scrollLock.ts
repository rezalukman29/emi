// Stops the page behind an open drawer / modal from scrolling (owner 2026-12-03: "I can scroll the area under the overlay").
// The app scrolls inside <main class="main">, not the document, so both are locked. Counted, so nested overlays
// (drawer + confirm modal) unlock only when the last one closes.
let locks = 0;
let saved: Array<[HTMLElement, string]> = [];
export function lockScroll(): () => void {
  if (locks === 0) {
    const targets = [document.documentElement, ...Array.from(document.querySelectorAll<HTMLElement>('main.main'))];
    saved = targets.map((el) => [el, el.style.overflow]);
    targets.forEach((el) => { el.style.overflow = 'hidden'; });
  }
  locks += 1;
  let released = false;
  return () => {
    if (released) return; released = true;
    locks = Math.max(0, locks - 1);
    if (locks === 0) { saved.forEach(([el, v]) => { el.style.overflow = v; }); saved = []; }
  };
}
