/* Case study pages: the scheme picker and an image / video lightbox for the article's media. */
import { initSchemes } from "./schemes.js";

initSchemes();

const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const article = document.querySelector(".prose");

/* inline videos hold still for people who prefer less motion */
if (article && RM) for (const v of article.querySelectorAll(".project-video video")) { v.removeAttribute("autoplay"); v.pause(); }

/* lightbox: click a picture or video to see it large; arrows step through, Escape closes */
if (article) {
  const items = [];
  for (const el of article.querySelectorAll(".project-image img, .project-video video")) {
    const src = el.currentSrc || el.src || el.querySelector("source")?.src;
    if (!src) continue;
    el.dataset.lightbox = items.length;
    items.push({ type: el.tagName === "IMG" ? "image" : "video", src, alt: el.alt || "", el });
  }

  if (items.length) {
    const modal = document.createElement("div");
    modal.className = "lightbox";
    modal.hidden = true;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Enlarged media");
    modal.innerHTML = `<button class="lb-close" type="button" aria-label="Close">×</button>
      <button class="lb-step lb-prev" type="button" aria-label="Previous">←</button>
      <figure class="lb-media"><img alt=""><video controls loop muted playsinline hidden></video></figure>
      <button class="lb-step lb-next" type="button" aria-label="Next">→</button>`;
    document.body.appendChild(modal);
    const img = modal.querySelector("img"), vid = modal.querySelector("video");
    let cur = 0, opener = null;
    if (items.length < 2) modal.querySelectorAll(".lb-step").forEach((b) => (b.hidden = true));

    const show = (i) => {
      cur = (i + items.length) % items.length;
      const it = items[cur];
      if (it.type === "image") { vid.pause(); vid.removeAttribute("src"); vid.hidden = true; img.hidden = false; img.src = it.src; img.alt = it.alt; }
      else { img.hidden = true; vid.hidden = false; vid.src = it.src; if (!RM) vid.play().catch(() => {}); }
    };
    const open = (i) => { opener = document.activeElement; show(i); modal.hidden = false; document.body.style.overflow = "hidden"; modal.querySelector(".lb-close").focus(); };
    const close = () => { modal.hidden = true; vid.pause(); vid.removeAttribute("src"); document.body.style.overflow = ""; opener?.focus?.(); };

    modal.querySelector(".lb-close").addEventListener("click", close);
    modal.querySelector(".lb-prev").addEventListener("click", () => show(cur - 1));
    modal.querySelector(".lb-next").addEventListener("click", () => show(cur + 1));
    modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
    document.addEventListener("keydown", (e) => {
      if (modal.hidden) return;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowLeft") { e.preventDefault(); show(cur - 1); }
      else if (e.key === "ArrowRight") { e.preventDefault(); show(cur + 1); }
    });
    for (const it of items) {
      it.el.addEventListener("click", (e) => { e.preventDefault(); open(+it.el.dataset.lightbox); });
      if (it.type === "image") { it.el.tabIndex = 0; it.el.setAttribute("role", "button"); it.el.setAttribute("aria-label", `Enlarge: ${it.alt || "image"}`); }
      it.el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(+it.el.dataset.lightbox); } });
    }
  }
}
