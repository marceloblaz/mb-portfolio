/* The hero flower (js/alstroemeria.js) and the colour scheme picker.
   The four schemes are the flower's palettes; the paper ones (1, 3) also switch the page to ink on paper. */
import { mountAlstroemeria, PALETTES } from "./alstroemeria.js";

const PAPER = new Set([1, 3]);
/* match each palette's ground to the page, so the canvas edge disappears */
for (const p of PALETTES) p.bg = p.bg[0] < 100 ? [11, 11, 11] : [243, 241, 234];

const root = document.documentElement;
let scheme = +root.dataset.scheme || 0;   /* set before first paint by the inline script in <head> */

const el = document.getElementById("flower");
const flower = el ? mountAlstroemeria(el, { palette: scheme }) : null;

const buttons = [...document.querySelectorAll("#schemes [data-scheme]")];
const themeMeta = document.querySelector('meta[name="theme-color"]');

function apply(i) {
  scheme = i;
  root.dataset.scheme = i;
  root.classList.toggle("paper", PAPER.has(i));
  for (const b of buttons) b.setAttribute("aria-pressed", String(+b.dataset.scheme === i));
  if (themeMeta) themeMeta.content = PAPER.has(i) ? "#f3f1ea" : "#0b0b0b";
  if (flower) flower.update({ palette: i });
  try { localStorage.setItem("scheme", String(i)); } catch (e) {}
}

for (const b of buttons) b.addEventListener("click", () => apply(+b.dataset.scheme));
apply(scheme);

/* video covers: hold still for people who prefer less motion */
if (matchMedia("(prefers-reduced-motion: reduce)").matches)
  for (const v of document.querySelectorAll(".vis.cover video")) { v.removeAttribute("autoplay"); v.pause(); }
