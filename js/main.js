/* The hero flower: a 3D alstroemeria drawn in letters (js/alstroemeria.js). */
import { mountAlstroemeria, PALETTES } from "./alstroemeria.js";

const FLOWER_COLOURS_ON_BLACK = 0;
PALETTES[FLOWER_COLOURS_ON_BLACK].bg = [11, 11, 11];   /* match the page ground (#0b0b0b) so the canvas edge disappears */

const el = document.getElementById("flower");
if (el) mountAlstroemeria(el, { palette: FLOWER_COLOURS_ON_BLACK });
