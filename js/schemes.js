/* Colour scheme picker, shared by every page.
   Three schemes, each one of the hero flower's palettes (the values are the palette numbers):
   0 flower colours on black (default), 2 white on black, 3 ink on paper, which switches the page to paper.
   The saved choice is applied before first paint by the inline script in each page's <head>. */
export const PAPER = new Set([3]);

export function initSchemes(onChange = () => {}) {
  const root = document.documentElement;
  const buttons = [...document.querySelectorAll("#schemes [data-scheme]")];
  const themeMeta = document.querySelector('meta[name="theme-color"]');

  function apply(i) {
    root.dataset.scheme = i;
    root.classList.toggle("paper", PAPER.has(i));
    for (const b of buttons) b.setAttribute("aria-pressed", String(+b.dataset.scheme === i));
    if (themeMeta) themeMeta.content = PAPER.has(i) ? "#f3f1ea" : "#0b0b0b";
    try { localStorage.setItem("scheme", String(i)); } catch (e) {}
    onChange(i);
  }

  for (const b of buttons) b.addEventListener("click", () => apply(+b.dataset.scheme));
  const offered = new Set(buttons.map((b) => +b.dataset.scheme));
  const saved = +root.dataset.scheme || 0;
  const start = offered.has(saved) ? saved : 0;
  apply(start);
  return start;
}
