/* Homepage: the hero flower (js/alstroemeria.js), recoloured by the scheme picker. */
import { mountAlstroemeria, PALETTES } from "./alstroemeria.js";
import { initSchemes } from "./schemes.js";
import { initCovers } from "./covers.js";

/* match each palette's ground to the page, so the canvas edge disappears */
for (const p of PALETTES) p.bg = p.bg[0] < 100 ? [11, 11, 11] : [243, 241, 234];

const el = document.getElementById("flower");
const flower = el ? mountAlstroemeria(el, { palette: +document.documentElement.dataset.scheme || 0 }) : null;
initSchemes((i) => flower && flower.update({ palette: i }));

/* video covers: hold still for people who prefer less motion */
if (matchMedia("(prefers-reduced-motion: reduce)").matches)
  for (const v of document.querySelectorAll(".vis.cover video")) { v.removeAttribute("autoplay"); v.pause(); }

initCovers();
