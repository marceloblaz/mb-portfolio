# mb-portfolio

Source for marcelobrasileiro.com. Static site, no build step: serve the folder (`python3 -m http.server`) and open http://localhost:8000. Opening `index.html` straight from disk won't run the flower, because browsers block JavaScript modules on `file://`.

## Homepage

Built from the Figma frame "V3b — Mono Dark".

- `index.html` — markup (header, hero, work cards, How I work, footer)
- `css/site.css` — styles
- `js/main.js` — mounts the hero flower
- `js/alstroemeria.js` + `images/alstroemeria-texture.png` — the 3D alstroemeria drawn in letters (WebGL2). Options such as `text`, `size`, `spinSpeed` and `palette` can be passed to `mountAlstroemeria` in `js/main.js`.

## Case studies

The case study pages (`*.html` besides `index.html`) still use the previous styles: `styles.scss` → `styles.css` (run `./watch.sh` to compile), `gambarino.css`, `switzer.css`, `fonts/` and `images/project-details/`.
