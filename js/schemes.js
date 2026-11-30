/* Colour scheme picker, shared by every page.
   Four schemes, matching the hero flower's palettes: 0 flower colours on black, 1 flower colours on paper,
   2 white on black, 3 ink on paper. The paper ones (1, 3) switch the page to ink on paper.
   The saved choice is applied before first paint by the inline script in each page's <head>. */
export const PAPER = new Set([1, 3]);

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
  const start = +root.dataset.scheme || 0;
  apply(start);
  return start;
}
