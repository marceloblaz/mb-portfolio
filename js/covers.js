/* Project covers redrawn in typewriter letters, like the hero flower.
   Each cover video keeps playing underneath; a canvas on top samples it into a grid of Courier Prime
   characters whose density follows the picture's brightness. Hovering or focusing the card fades the
   canvas out (CSS), showing the video in colour. Rendering pauses when a cover is off-screen or revealed. */
const RAMP = " .,:;-~=+*cvoxaeO#%@";
const CELL_W = 6.6, CELL_H = 11, FPS = 18;
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;

export function initCovers() {
  /* phones and tablets can't hover to reveal the colour, so they keep the plain videos */
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  const root = document.documentElement;
  const covers = [...document.querySelectorAll(".vis.cover")].map(setup).filter(Boolean);
  if (!covers.length) return;

  /* the scheme picker changes the page colours: re-read them */
  let theme = readTheme();
  new MutationObserver(() => { theme = readTheme(); covers.forEach((c) => (c.dirty = true)); })
    .observe(root, { attributes: true, attributeFilter: ["class", "data-scheme"] });

  let last = 0;
  (function tick(now) {
    requestAnimationFrame(tick);
    if (now - last < 1000 / FPS) return;
    last = now;
    for (const c of covers) if (c.visible && (!c.revealed || c.dirty)) draw(c, theme);
  })(0);

  function readTheme() {
    const cs = getComputedStyle(root);
    return { paper: root.classList.contains("paper"), ink: cs.getPropertyValue("--ink").trim(), panel: cs.getPropertyValue("--panel").trim() };
  }
}

function setup(box) {
  const video = box.querySelector("video");
  if (!video) return null;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  box.appendChild(canvas);
  const c = { box, video, canvas, ctx: canvas.getContext("2d"), sample: document.createElement("canvas"), visible: false, revealed: false, dirty: true, W: 0, H: 0 };
  c.sctx = c.sample.getContext("2d", { willReadFrequently: true });

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    c.W = box.clientWidth; c.H = box.clientHeight;
    canvas.width = Math.round(c.W * dpr); canvas.height = Math.round(c.H * dpr);
    c.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.cols = Math.max(1, Math.floor(c.W / CELL_W)); c.rows = Math.max(1, Math.floor(c.H / CELL_H));
    c.sample.width = c.cols; c.sample.height = c.rows;
    c.dirty = true;
  };
  new ResizeObserver(resize).observe(box);
  new IntersectionObserver(([e]) => { c.visible = e.isIntersecting; }, { rootMargin: "100px" }).observe(box);

  const card = box.closest("a.card");
  if (card) {
    const on = () => (c.revealed = true), off = () => { c.revealed = false; c.dirty = true; };
    card.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && on());
    card.addEventListener("pointerleave", off);
    card.addEventListener("focus", on); card.addEventListener("blur", off);
  }
  /* people who prefer less motion get one still frame in letters */
  if (RM) { video.addEventListener("loadeddata", () => { c.dirty = true; }, { once: true }); video.preload = "auto"; }
  return c;
}

function draw(c, theme) {
  const { video, ctx, sctx, cols, rows, W, H } = c;
  if (video.readyState < 2 || !W) return;
  if (RM && !c.dirty) return;
  c.dirty = false;

  /* the panel has the video's own shape, so the whole frame maps onto the grid */
  sctx.drawImage(video, 0, 0, cols, rows);
  const d = sctx.getImageData(0, 0, cols, rows).data;

  ctx.fillStyle = theme.panel; ctx.fillRect(0, 0, W, H);
  ctx.font = `400 ${CELL_H - 1}px "Courier Prime", "Courier New", monospace`;
  ctx.textBaseline = "top";
  ctx.fillStyle = theme.ink;
  const offX = (W - cols * CELL_W) / 2, offY = (H - rows * CELL_H) / 2, n = RAMP.length - 1;

  /* like the flower, the background stays empty: find the frame's dominant tone (the histogram peak)
     and draw letters only where the picture departs from it, denser the further it departs */
  const L = new Float32Array(cols * rows), hist = new Uint32Array(64);
  for (let i = 0; i < L.length; i++) {
    const l = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
    L[i] = l; hist[Math.min(63, (l * 64) | 0)]++;
  }
  let peak = 0; for (let k = 1; k < 64; k++) if (hist[k] > hist[peak]) peak = k;
  const bg = (peak + 0.5) / 64;
  let far = 0; for (let i = 0; i < L.length; i++) far = Math.max(far, Math.abs(L[i] - bg));
  const span = Math.max(0.12, far);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = y * cols + x, l = L[i];
    let v = Math.abs(l - bg) / span;                 // 0 = background … 1 = most different
    if (!(v > 0.07)) continue;
    /* thin out large flat areas (a white screen, a sheet of paper): keep their edges and detail
       dense, and let their insides fall back to light characters */
    const g = Math.max(x > 0 ? Math.abs(l - L[i - 1]) : 0, x < cols - 1 ? Math.abs(l - L[i + 1]) : 0,
                       y > 0 ? Math.abs(l - L[i - cols]) : 0, y < rows - 1 ? Math.abs(l - L[i + cols]) : 0);
    v *= 0.18 + 0.82 * Math.min(1, g / 0.12);
    if (v < 0.07) continue;
    v = Math.min(1, Math.pow(v, 0.8));
    ctx.globalAlpha = 0.25 + 0.65 * v;
    ctx.fillText(RAMP[Math.min(n, Math.round(v * n))], offX + x * CELL_W, offY + y * CELL_H);
  }
  ctx.globalAlpha = 1;
}
