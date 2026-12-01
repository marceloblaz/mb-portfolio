# mb-portfolio

Source for marcelobrasileiro.com. Static site, no build step: serve the folder (`python3 -m http.server`) and open http://localhost:8000. Opening `index.html` straight from disk won't run the flower, because browsers block JavaScript modules on `file://`.

## Homepage

Built from the Figma frame "V3b — Mono Dark".

- `index.html` — markup (header, hero, work cards, How I work, footer)
- `css/site.css` — styles
- `js/main.js` — mounts the hero flower
- `js/covers.js` — on devices with a mouse or trackpad, redraws the project cover videos in typewriter letters; hovering a card reveals the video in colour. Phones and tablets show the plain videos
- `js/alstroemeria.js` + `images/alstroemeria-texture.png` — the 3D alstroemeria drawn in letters (WebGL2). Options such as `text`, `size`, `spinSpeed` and `palette` can be passed to `mountAlstroemeria` in `js/main.js`.

## Case studies

The three case studies linked from the homepage share its header, footer, colour schemes and `css/site.css`:

- `designing-for-complexity-galleys-enterprise-menu-planner.html` (Galley)
- `creating-and-coding-a-figma-plugin-used-by-5k-designers.html` (Line Length)
- `redefining-the-RV-experience-with-at-ablet-first-interface.html` (Lightship)

Their article sits in `<article class="prose">`: text runs in a left-aligned reading column, and `.project-image` / `.project-video` blocks span the full width. `js/case.js` adds the picker and a lightbox for the article's pictures and videos. `js/schemes.js` holds the colour scheme picker shared by every page.

Two older case pages (`bringing-structure-to-flavor-…` and `building-a-service-alone-…`) aren't linked from the homepage and still use the previous styles: `styles.scss` → `styles.css` (run `./watch.sh` to compile), `gambarino.css`, `switzer.css` and `fonts/`. Their media lives in `images/project-details/`.
