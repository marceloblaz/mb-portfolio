// alstroemeria.js — a rotating 3D alstroemeria drawn entirely with letters.
// Zero dependencies, WebGL2. Works on any static host (GitHub Pages included).
//
//   import { mountAlstroemeria } from "./alstroemeria.js";
//   const flower = mountAlstroemeria(document.querySelector("#flower"), { palette: 0 });
//   flower.update({ text: "Your words…" });   // change any option later
//   flower.destroy();                         // stop and clean up
//
// One text runs through the whole plant: blossoms, then leaves, then down the stems.
// Needs the "Courier Prime" font loaded on the page (or pass fontFamily).

const DEFAULT_TEXT = "And why take ye thought for raiment? Consider the lilies of the field, how they grow; they toil not, neither do they spin: And yet I say unto you, That even Solomon in all his glory was not arrayed like one of these. Wherefore, if God so clothe the grass of the field, which to day is, and to morrow is cast into the oven, shall he not much more clothe you, O ye of little faith? \u00b7 ";

export const PALETTES = [
  { name: "Flower colours on black", bg: [11, 11, 12], mode: 0 },
  { name: "Flower colours on paper", bg: [243, 241, 234], mode: 1 },
  { name: "White on black", bg: [11, 11, 12], mode: 2, ink: [243, 241, 234] },
  { name: "Ink on paper", bg: [243, 241, 234], mode: 3, ink: [20, 20, 20] },
];

export const DEFAULTS = {
  text: DEFAULT_TEXT,
  size: 9, mobileSize: 6.5, mobileBreakpoint: 600, lead: 1.15, speed: 5, light: -35, persp: 0.5, palette: 0,
  spin: true, spinSpeed: 0.25, follow: true, occlusion: true, interactive: true,
  fontFamily: '"Courier Prime", "Courier New", monospace',
  textureUrl: new URL("../images/alstroemeria-texture.png", import.meta.url).href,
};

/* ---------------- geometry (model units: plant ~10 tall, y up) ---------------- */
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lin = (...t) => t.reduce((s, [v, k]) => add(s, mul(v, k)), [0, 0, 0]);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
function frame(d, hint = [0, 0, 1]) { const a = nrm(d); let b = cross(hint, a); if (Math.hypot(...b) < 1e-3) b = cross([1, 0, 0], a); b = nrm(b); return [a, b, cross(a, b)]; }

const RED = [214, 46, 38], DEEP = [168, 28, 30], YEL = [247, 196, 70], ORA = [240, 128, 40], MAR = [96, 18, 34], BASE = [196, 150, 112], GREEN = [104, 150, 66], DGREEN = [70, 112, 48];
// kinds: 0 surface · 2 stamen (unlit) · 3 anther (bullet) · 4 stem tube — all but 3 read from the one text stream
const STRIDE = 15; // pos3 nor3 tan3 col3 idx kind ring

function buildPlant(su, sv, texAt) {
  const out = []; let mainIdx = 0;
  const emit = (p, n, t, c, kind, idx, ring = 0) => out.push(p[0], p[1], p[2], n[0], n[1], n[2], t[0], t[1], t[2], c[0] / 255, c[1] / 255, c[2] / 255, idx, kind, ring);

  // a sheet read like a page: rows along u, letters across v; oriented to read left→right, top→bottom from the front
  function sheet(f0, len, wid, colFn0) {
    const fl = f0(0.5, 0.5)[0] < f0(0.5, -0.5)[0];
    const f = fl ? (u, v) => f0(u, -v) : f0, colFn = fl ? (u, v, p) => colFn0(u, -v, p) : colFn0;
    const upward = f0(0.9, 0)[1] > f0(0.1, 0)[1];
    const nu = Math.max(2, Math.ceil(len / su)), e = 1e-3;
    for (let rr = 0; rr < nu; rr++) {
      const r = upward ? nu - 1 - rr : rr, u = (r + 0.5) / nu, w = wid(u), nv = Math.max(1, Math.round(2 * w / sv));
      for (let j = 0; j < nv; j++) {
        const v = nv === 1 ? 0 : -1 + 2 * (j + 0.5) / nv, p = f(u, v);
        const pu = sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), pv = sub(f(u, Math.min(1, v + e)), f(u, Math.max(-1, v - e)));
        let n = cross(pu, pv); if (Math.hypot(...n) < 1e-12) n = [0, 0, 1];
        emit(p, nrm(n), nrm(pv), colFn(u, v, p), 0, mainIdx++);
      }
      mainIdx++; // space at line end
    }
  }
  // tube walked top→down so text reads downward; each ring holds one letter, shown on the side facing the viewer
  function tube(ctrl, r, col) {
    const pts = [], cr = (p0, p1, p2, p3, t) => { const t2 = t * t, t3 = t2 * t; return [0, 1, 2].map((i) => 0.5 * ((2 * p1[i]) + (-p0[i] + p2[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2 + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3)); };
    const C = [ctrl[0], ...ctrl, ctrl[ctrl.length - 1]];
    for (let k = 1; k < C.length - 2; k++) for (let q = 0; q < 24; q++) pts.push(cr(C[k - 1], C[k], C[k + 1], C[k + 2], q / 24));
    pts.push(ctrl[ctrl.length - 1]);
    const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(...sub(pts[i], pts[i - 1])));
    const total = L[L.length - 1];
    let idx = pts.length - 2;
    for (let d = total - su / 2; d > 0; d -= su) {
      while (idx > 0 && L[idx] > d) idx--;
      const k = (d - L[idx]) / (L[idx + 1] - L[idx] || 1), p = add(pts[idx], mul(sub(pts[idx + 1], pts[idx]), k));
      const T = nrm(sub(pts[idx + 1], pts[idx])); const [, N, B] = frame(T);
      const rr = r, m = Math.max(4, Math.round(2 * Math.PI * rr / sv)), ci = mainIdx++;
      for (let j = 0; j < m; j++) { const th = j / m * Math.PI * 2, n = add(mul(N, Math.cos(th)), mul(B, Math.sin(th))); emit(add(p, mul(n, rr)), n, mul(T, -1), col, 4, ci, m); }
    }
    mainIdx++; // space between stems
  }
  function tepalCurve(L, phi0, phi1) {
    const n = 64, T = [[0, 0, phi0]]; let h = 0, r = 0;
    for (let i = 1; i <= n; i++) { const u = i / n, ph = phi0 + phi1 * Math.pow(u, 1.6); h += Math.cos(ph) * L / n; r += Math.sin(ph) * L / n; T.push([h, r, ph]); }
    return (u) => { const x = u * n, i = Math.min(n - 1, Math.floor(x)), k = x - i, A = T[i], B = T[i + 1]; return [A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k]; };
  }
  function blossom(B, dir, spinOff) {
    const [a, b, c] = frame(dir, [0, 1, 0]); const up = nrm(sub([0, 1, 0], mul(a, dot([0, 1, 0], a))));
    const specs = [];
    for (let k = 0; k < 3; k++) {
      specs.push({ al: spinOff + k * 2.0944, L: 2.25, W: 0.82, p0: 0.34, p1: 1.2, cup: 0.28, inner: false });
      specs.push({ al: spinOff + 1.0472 + k * 2.0944, L: 2.0, W: 0.55, p0: 0.2, p1: 0.8, cup: 0.35, inner: true });
    }
    for (const t of specs) {
      const cvf = tepalCurve(t.L, t.p0, t.p1), rh = add(mul(b, Math.cos(t.al)), mul(c, Math.sin(t.al))), et = add(mul(b, -Math.sin(t.al)), mul(c, Math.cos(t.al)));
      const upper = dot(rh, up) > 0.2;
      const wid = (u) => t.W * Math.pow(Math.sin(Math.PI * Math.pow(u, 1.25)), 0.55) * smooth(0, 0.25, u + 0.08) + 0.02;
      const f = (u, v) => { const [h, r, ph] = cvf(u), w = wid(u), cd = t.cup * w * v * v, ruf = 0.03 * Math.sin(u * 22 + t.al * 3) * v * v * v * v; return lin([B, 1], [a, h + Math.sin(ph) * (cd + ruf)], [rh, 0.07 + r - Math.cos(ph) * (cd + ruf)], [et, v * w]); };
      const col = (u, v) => {
        let k = mix(BASE, t.inner ? ORA : RED, smooth(0, 0.22, u));
        if (t.inner) {
          k = mix(k, upper ? YEL : ORA, smooth(0.12, 0.3, u) * (1 - smooth(0.45, 0.75, u))); k = mix(k, RED, smooth(0.5, 0.8, u));
          if (upper && u > 0.14 && u < 0.62 && Math.abs(v) < 0.75) { const st = 0.5 + 0.5 * Math.sin(v * 17 + u * 5); k = mix(k, MAR, 0.85 * smooth(0.55, 0.85, st) * smooth(0.14, 0.24, u) * (1 - smooth(0.48, 0.62, u))); }
        } else k = mix(k, DEEP, 0.25 * Math.abs(v));
        return k;
      };
      sheet(f, t.L, wid, col);
    }
    for (let k = 0; k < 6; k++) {
      const al = spinOff + k * 1.0472, rh = add(mul(b, Math.cos(al)), mul(c, Math.sin(al))), len = 1.6 + 0.15 * (k % 2);
      const at = (s) => lin([B, 1], [a, s * len], [rh, 0.03 + 0.12 * s * s], [up, 0.35 * s * s]);
      for (let d = 0.25; d < len; d += sv * 1.2) { const s = d / len, p = at(s), tg = nrm(sub(at(Math.min(1, s + 0.01)), p)); emit(p, a, tg, [235, 205, 150], 2, mainIdx++); }
      emit(at(1), a, up, [120, 70, 40], 3, 0);
    }
  }
  function leaf(o) {
    const d = sub(o.T, o.P0), L0 = Math.hypot(d[0], d[1]), dir = [d[0], d[1], (o.zt || 0) * L0], L = Math.hypot(...dir);
    const [a, b0, n0] = frame(dir, [0, 0, 1]), ex = Math.log(0.5) / Math.log(o.widest || 0.42);
    const prof = (u) => Math.pow(Math.sin(Math.PI * Math.pow(Math.min(u, 0.999), ex)), 0.72) * (0.06 + 0.94 * smooth(0.02, 0.16, u));
    const wid = (u) => o.W * prof(u) * (1 + Math.abs(o.asym || 0)) + 0.02;
    const rot = (u) => { const r = (o.roll || 0) + (o.twist || 0) * (1 - smooth(0, 0.22, u)), cr = Math.cos(r), sr = Math.sin(r); return [add(mul(b0, cr), mul(n0, sr)), add(mul(n0, cr), mul(b0, -sr))]; };
    const f = (u, v) => {
      const [b, n] = rot(u), side = v > 0 ? 1 + (o.asym || 0) : 1 - (o.asym || 0), w = o.W * prof(u) * side + 0.012, av = Math.abs(v);
      const keel = (o.fold || 0) * w * (av * av / (av + 0.15)) * 1.15, cup = (o.cup || 0) * w * v * v, wave = 0.025 * Math.sin(u * 13 + v * 2) * v * v * v * v;
      return lin([o.P0, 1], [a, L * u], [n0, (o.arch || 0) * L * Math.sin(Math.PI * u)], [b0, (o.sweep || 0) * L * Math.sin(Math.PI * u)], [[0, -1, 0], (o.droop || 0) * L * u * u], [b, v * w], [n, keel + cup + wave]);
    };
    const col = (u, v, p) => { const ph = texAt(p), g = o.dark ? DGREEN : GREEN; let k = ph ? mix(g, ph, 0.75) : g; if (o.burn) k = mix(k, [150, 110, 50], o.burn * smooth(0.85, 1, u + 0.25 * v * v)); if (Math.abs(v) < 0.06) k = mix(k, [190, 215, 150], 0.35); return k; };
    sheet(f, L * 1.05, wid, col);
  }

  const node = [0, 3.54, 0], node2 = [-0.17, 4.0, 0.05];
  blossom([-0.97, 6.0, 0.3], [-0.55, 0.72, 0.65], 0.3);
  blossom([0.51, 6.4, 0], [0.25, 0.85, 0.55], -0.2);
  leaf({ P0: [-0.22, 4.3, 0.12], T: [1.26, 6.09, 0.25], zt: 0.25, W: 0.75, widest: 0.42, asym: -0.1, twist: 1.4, roll: 0.35, fold: 0.55, cup: 0.2, arch: -0.05, sweep: -0.06 });
  leaf({ P0: [-0.4, 4.5, -0.05], T: [-1.97, 5.94, -0.25], zt: -0.15, W: 0.6, widest: 0.45, asym: 0.1, twist: -1.1, roll: -0.2, fold: 0.25, arch: 0.05, dark: 1 });
  leaf({ P0: [0.4, 5.45, -0.1], T: [1.83, 6.34, -0.3], zt: -0.15, W: 0.55, widest: 0.42, asym: 0.2, twist: 1.1, roll: 0.2, fold: 0.25, sweep: 0.08, dark: 1 });
  leaf({ P0: [0.3, 5.7, -0.12], T: [0.11, 6.74, -0.3], zt: -0.2, W: 0.3, widest: 0.45, twist: -0.9, fold: 0.3, dark: 1 });
  leaf({ P0: [-0.35, 3.62, 0.06], T: [-3.5, 2.06, 0.25], zt: 0.1, W: 1.25, widest: 0.45, asym: 0.12, twist: 1.3, roll: 0.1, arch: 0.06, sweep: 0.06, droop: 0.05, cup: 0.12, burn: 0.5 });
  leaf({ P0: [-0.2, 3.5, 0.05], T: [2.12, 3.26, 0.12], zt: 0.15, W: 0.72, widest: 0.5, asym: 0.25, twist: -1.2, roll: -0.25, fold: 0.35, arch: 0.05, sweep: 0.12, droop: 0.08, burn: 0.25 });
  tube([node2, [-0.38, 4.9, -0.05], [-0.4, 6.0, -0.1], [-0.42, 6.62, -0.1], [-0.6, 7.0, -0.05]], 0.045, GREEN);
  tube([node, node2, [-0.4, 4.46, 0.12], [-0.69, 5.26, 0.22], [-0.97, 6.0, 0.3]], 0.055, GREEN);
  tube([node, [0.23, 4.29, 0], [0.46, 5.71, 0], [0.51, 6.4, 0]], 0.055, GREEN);
  tube([[0.06, -0.4, 0], [0.05, 1.5, 0.02], [0.02, 3.0, 0], node], 0.08, GREEN);

  const data = new Float32Array(out), N = data.length / STRIDE;
  let mn = [1e9, 1e9], mx = [-1e9, -1e9];
  for (let i = 0; i < N; i++) for (let k = 0; k < 2; k++) { mn[k] = Math.min(mn[k], data[i * STRIDE + k]); mx[k] = Math.max(mx[k], data[i * STRIDE + k]); }
  const ctr = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, 0];
  let extR = 0; for (let i = 0; i < N; i++) extR = Math.max(extR, Math.hypot(data[i * STRIDE] - ctr[0], data[i * STRIDE + 2]));
  return { data, N, ctr, extY: mx[1] - mn[1], extR };
}

/* ---------------- shaders ---------------- */
const VS = `#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec2 aCorner;
layout(location=1) in vec3 iPos; layout(location=2) in vec3 iNor; layout(location=3) in vec3 iTan;
layout(location=4) in vec3 iCol; layout(location=5) in vec3 iMeta;
uniform mat3 uRot; uniform vec3 uCtr; uniform float uScale, uF0, uZr, uAdv, uCellH; uniform vec2 uView; uniform vec3 uLight;
uniform highp usampler2D uText; uniform int uLenMain, uOff, uBullet, uCols, uMode; uniform bool uFollow; uniform vec3 uInk;
out vec2 vUV; flat out vec2 vCell; out vec3 vColor;
int glyphAt(int i){ return int(texelFetch(uText, ivec2(i % 1024, i / 1024), 0).r); }
void main(){
  int kind = int(iMeta.y + 0.5), idx = int(iMeta.x + 0.5), g;
  g = kind == 3 ? uBullet : glyphAt((idx + uOff) % uLenMain);
  vec3 P = uRot * (vec3(iPos.x - uCtr.x, -(iPos.y - uCtr.y), iPos.z) * uScale);
  vec3 N = uRot * vec3(iNor.x, -iNor.y, iNor.z);
  vec3 T = uRot * vec3(iTan.x, -iTan.y, iTan.z);
  if (g == 0 || (iMeta.z > 0.5 && N.z < cos(3.14159265 / iMeta.z) - 0.02)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float f = uF0 / (uF0 - P.z);
  vec2 c = uView * 0.5 + P.xy * f;
  vec2 d = T.xy * f; float len = length(d);
  vec2 dir = len > 1e-4 ? d / len : vec2(1.0, 0.0); float sx = clamp(len, 0.3, 1.0);
  if (!uFollow) { dir = vec2(1.0, 0.0); sx = 1.0; }
  vec2 perp = vec2(-dir.y, dir.x);
  vec2 s = c + (dir * aCorner.x * uAdv * 0.5 * sx + perp * aCorner.y * uCellH * 0.5) * f * 0.97;
  gl_Position = vec4(s.x / uView.x * 2.0 - 1.0, 1.0 - s.y / uView.y * 2.0, clamp(-P.z / uZr, -0.99, 0.99), 1.0);
  vUV = aCorner * 0.5 + 0.5;
  vCell = vec2(float(g % uCols), float(g / uCols));
  float ndl = dot(N, uLight);
  float lit = (kind == 2 || kind == 3) ? 0.9 : (0.25 + 0.85 * abs(ndl)) * ((N.z * ndl < 0.0) ? 0.75 : 1.0);
  vec3 col = iCol; float m = max(max(col.r, col.g), max(col.b, 0.004));
  if (uMode == 0) col *= min(2.6, 0.843 / m) * min(1.25, 0.15 + lit);
  else if (uMode == 1) col *= min(1.0, 0.588 / m) * (1.15 - 0.45 * min(1.0, lit));
  else if (uMode == 2) col = uInk * min(1.15, 0.35 + lit * 0.8);
  else col = uInk;
  vColor = clamp(col, 0.0, 1.0);
}`;
const FS = `#version 300 es
precision highp float;
in vec2 vUV; flat in vec2 vCell; in vec3 vColor;
uniform sampler2D uAtlas; uniform vec2 uGrid; uniform float uGlyphFrac; uniform vec3 uPaper; uniform bool uOcc;
out vec4 o;
void main(){
  float gy = (vUV.y - 0.5) / uGlyphFrac + 0.5, a = 0.0;
  if (gy >= 0.0 && gy <= 1.0) a = texture(uAtlas, (vCell + vec2(vUV.x, gy)) / uGrid).a;
  float t = smoothstep(0.2, 0.7, a);
  if (uOcc) o = vec4(mix(uPaper, vColor, t), 1.0);   // each letter sits on a paper tile, so nearer surfaces hide farther ones
  else { if (t < 0.02) discard; o = vec4(vColor * t, t); }
}`;

/* ---------------- mount ---------------- */
export function mountAlstroemeria(container, options = {}) {
  const S = { ...DEFAULTS, ...options };
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y";
  if (getComputedStyle(container).position === "static") container.style.position = "relative";
  container.appendChild(canvas);
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, premultipliedAlpha: false });
  if (!gl) { canvas.remove(); const p = document.createElement("p"); p.textContent = "This animation needs WebGL2, which this browser does not offer."; container.appendChild(p); return { update() {}, destroy() { p.remove(); }, exportSVG() { return ""; } }; }

  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const U = {}; for (const n of ["uRot", "uCtr", "uScale", "uF0", "uZr", "uAdv", "uCellH", "uView", "uLight", "uText", "uLenMain", "uOff", "uBullet", "uCols", "uMode", "uFollow", "uInk", "uAtlas", "uGrid", "uGlyphFrac", "uPaper", "uOcc"]) U[n] = gl.getUniformLocation(prog, n);

  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const inst = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, inst);
  [[1, 0], [2, 3], [3, 6], [4, 9], [5, 12]].forEach(([loc, off]) => { gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, STRIDE * 4, off * 4); gl.vertexAttribDivisor(loc, 1); });

  const atlasTex = gl.createTexture(), textTex = gl.createTexture();
  let plant = null, sized = null, tex = null, TW = 0, TH = 0, charMap = new Map(), atlas = null;
  let W = 1, H = 1, dpr = 1, scale = 60, yaw = 0, pitch = 0, offset = 0, raf = 0, lastT = 0, drag = null, visible = true, onScreen = true, destroyed = false;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");

  const texAt = (p) => { if (!tex) return null; const x = Math.floor((p[0] * 175 + 790) * 0.408), y = Math.floor((2000 - p[1] * 175) * 0.408); if (x < 0 || y < 0 || x >= TW || y >= TH) return null; const i = (y * TW + x) * 4; return tex[i + 3] > 127 ? [tex[i], tex[i + 1], tex[i + 2]] : null; };
  const clean = (t) => { t = (t || "").replace(/\s+/g, " "); return t.trim() ? t + (t.endsWith(" ") ? "" : " ") : "  "; };

  // glyph atlas: one monospace cell per distinct character, rendered at 64px
  function buildAtlas() {
    const chars = [" ", "•"]; for (const ch of clean(S.text)) if (!chars.includes(ch)) chars.push(ch);
    charMap = new Map(chars.map((c, i) => [c, i]));
    const fs = 64, c = document.createElement("canvas"), x = c.getContext("2d"); x.font = `400 ${fs}px ${S.fontFamily}`;
    const cw = Math.ceil(x.measureText("M").width), ch = Math.ceil(fs * 1.25), cols = 16, rows = Math.ceil(chars.length / cols);
    c.width = cw * cols; c.height = ch * rows;
    x.font = `400 ${fs}px ${S.fontFamily}`; x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
    chars.forEach((k, i) => { if (i) x.fillText(k, (i % cols + 0.5) * cw, (Math.floor(i / cols) + 0.5) * ch); });
    gl.bindTexture(gl.TEXTURE_2D, atlasTex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    atlas = { cols, rows, aspect: cw / ch };
    buildText();
  }
  // the poem lives in a small integer texture, so the flow animation is just a uniform offset
  function buildText() {
    const m = [...clean(S.text)].map((c) => charMap.get(c) ?? 0);
    const rm = Math.ceil(m.length / 1024), buf = new Uint8Array(1024 * rm);
    buf.set(m, 0);
    gl.bindTexture(gl.TEXTURE_2D, textTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8UI, 1024, rm, 0, gl.RED_INTEGER, gl.UNSIGNED_BYTE, buf);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    S._len = m.length;
  }
  // smaller type on narrow containers keeps the silhouette detailed on phones
  const fsz = () => ((W > 1 ? W : container.clientWidth) < S.mobileBreakpoint ? S.mobileSize : S.size);
  function advance() { return fsz() * (atlas ? atlas.aspect * 1.25 : 0.6); }
  function buildGeometry() {
    W = Math.max(1, container.clientWidth); H = Math.max(1, container.clientHeight);
    if (!sized) sized = buildPlant(0.25, 0.25, texAt);
    scale = Math.min(H * 0.86 / sized.extY, W * 0.94 / (sized.extR * 2));
    plant = buildPlant(fsz() * S.lead / scale, advance() * 1.02 / scale, texAt);
    gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, plant.data, gl.STATIC_DRAW);
    render();
  }
  function rotation() {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    return [cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy]; // column-major
  }
  function render() {
    if (!plant || !atlas || destroyed) return;
    dpr = Math.min(devicePixelRatio || 1, 2);
    const cw = Math.round(W * dpr), ch = Math.round(H * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    gl.viewport(0, 0, cw, ch);
    const pal = PALETTES[S.palette] || PALETTES[0], bg = pal.bg.map((v) => v / 255), ink = (pal.ink || [255, 255, 255]).map((v) => v / 255);
    gl.clearColor(bg[0], bg[1], bg[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (S.occlusion) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND); }
    else { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    const ext = Math.max(plant.extY, plant.extR * 2), f0 = ext * scale * (4.6 - 3.6 * S.persp), la = S.light * Math.PI / 180;
    const L = nrm([Math.sin(la) * 0.8, 0.55, Math.cos(la) * 0.8 + 0.25]);
    const cellH = fsz() * Math.max(S.lead, 1.0);
    gl.uniformMatrix3fv(U.uRot, false, rotation()); gl.uniform3fv(U.uCtr, plant.ctr);
    gl.uniform1f(U.uScale, scale); gl.uniform1f(U.uF0, f0); gl.uniform1f(U.uZr, ext * scale * 1.2);
    gl.uniform1f(U.uAdv, advance()); gl.uniform1f(U.uCellH, cellH); gl.uniform2f(U.uView, W, H);
    gl.uniform3f(U.uLight, L[0], -L[1], L[2]);
    gl.uniform1i(U.uLenMain, S._len);
    gl.uniform1i(U.uOff, Math.floor(offset)); gl.uniform1i(U.uBullet, 1); gl.uniform1i(U.uCols, atlas.cols); gl.uniform1i(U.uMode, pal.mode);
    gl.uniform1i(U.uFollow, S.follow ? 1 : 0); gl.uniform3fv(U.uInk, ink);
    gl.uniform2f(U.uGrid, atlas.cols, atlas.rows); gl.uniform1f(U.uGlyphFrac, (fsz() * 1.25) / cellH);
    gl.uniform3fv(U.uPaper, bg); gl.uniform1i(U.uOcc, S.occlusion ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, atlasTex); gl.uniform1i(U.uAtlas, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, textTex); gl.uniform1i(U.uText, 1);
    gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, plant.N);
  }
  const animating = () => !reduce.matches && visible && onScreen && (S.spin && !drag || S.speed > 0);
  function loop(t) {
    const dt = Math.min(t - lastT, 60); lastT = t;
    if (!reduce.matches) { if (S.spin && !drag) yaw += dt * 0.001 * S.spinSpeed; if (S.speed > 0) offset += S.speed * dt / 1000; }
    render();
    raf = (animating() || drag) ? requestAnimationFrame(loop) : 0;
  }
  const kick = () => { if (!raf && !destroyed) { lastT = performance.now(); raf = requestAnimationFrame(loop); } };

  // interaction
  // mouse/pen orbit freely; touch only turns the flower sideways so vertical swipes keep scrolling the page
  const down = (e) => { if (!S.interactive) return; if (e.pointerType !== "touch") canvas.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, yaw, pitch, touch: e.pointerType === "touch" }; canvas.style.cursor = "grabbing"; kick(); };
  const move = (e) => { if (!drag) return; yaw = drag.yaw + (e.clientX - drag.x) * (drag.touch ? 0.008 : 0.006); if (!drag.touch) pitch = Math.max(-1.3, Math.min(1.3, drag.pitch - (e.clientY - drag.y) * 0.006)); };
  const up = () => { if (!drag) return; drag = null; canvas.style.cursor = S.interactive ? "grab" : ""; kick(); };
  const dbl = () => { if (!S.interactive) return; yaw = 0; pitch = 0; render(); kick(); };
  canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up); canvas.addEventListener("lostpointercapture", up); canvas.addEventListener("dblclick", dbl);
  canvas.style.cursor = S.interactive ? "grab" : "";

  // pause when off-screen or in a background tab
  const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) kick(); });
  io.observe(container);
  const vis = () => { visible = document.visibilityState === "visible"; if (visible) kick(); };
  document.addEventListener("visibilitychange", vis);
  let rT = 0; const ro = new ResizeObserver(() => { clearTimeout(rT); rT = setTimeout(() => { if (atlas) buildGeometry(); }, 60); });
  ro.observe(container);
  canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());

  // start: font → atlas, texture → geometry
  const fontReady = document.fonts ? document.fonts.load(`64px ${S.fontFamily}`).catch(() => {}) : Promise.resolve();
  const texReady = new Promise((res) => {
    if (!S.textureUrl) return res();
    const img = new Image(); img.crossOrigin = "anonymous";
    img.onload = () => { try { const c = document.createElement("canvas"); c.width = TW = img.width; c.height = TH = img.height; const x = c.getContext("2d"); x.drawImage(img, 0, 0); tex = x.getImageData(0, 0, TW, TH).data; } catch (e) { tex = null; } res(); };
    img.onerror = () => res(); img.src = S.textureUrl;
  });
  Promise.all([fontReady, texReady]).then(() => { if (destroyed) return; buildAtlas(); buildGeometry(); kick(); S.onReady && S.onReady(); });

  // SVG of the current view (letters as text), computed on the CPU with the same maths as the shader
  function exportSVG() {
    if (!plant) return "";
    const pal = PALETTES[S.palette] || PALETTES[0], R = rotation(), ext = Math.max(plant.extY, plant.extR * 2), f0 = ext * scale * (4.6 - 3.6 * S.persp);
    const t = [...clean(S.text)], off = Math.floor(offset), D = plant.data, items = [];
    const rot = (x, y, z) => [R[0] * x + R[3] * y + R[6] * z, R[1] * x + R[4] * y + R[7] * z, R[2] * x + R[5] * y + R[8] * z];
    const la = S.light * Math.PI / 180, L = nrm([Math.sin(la) * 0.8, 0.55, Math.cos(la) * 0.8 + 0.25]);
    for (let i = 0; i < plant.N; i++) {
      const q = i * STRIDE, kind = D[q + 13], idx = D[q + 12], ring = D[q + 14];
      const chv = kind === 3 ? "•" : t[(idx + off) % t.length];
      if (chv === " ") continue;
      const N = rot(D[q + 3], -D[q + 4], D[q + 5]); if (ring > 0 && N[2] < Math.cos(Math.PI / ring) - 0.02) continue;
      const P = rot((D[q] - plant.ctr[0]) * scale, -(D[q + 1] - plant.ctr[1]) * scale, D[q + 2] * scale), T = rot(D[q + 6], -D[q + 7], D[q + 8]);
      const f = f0 / (f0 - P[2]); let dx = T[0] * f, dy = T[1] * f; const len = Math.hypot(dx, dy) || 1; let sx = Math.max(0.3, Math.min(1, len)); dx /= len; dy /= len;
      if (!S.follow) { dx = 1; dy = 0; sx = 1; }
      const ndl = N[0] * L[0] - N[1] * L[1] + N[2] * L[2], lit = (kind === 2 || kind === 3) ? 0.9 : (0.25 + 0.85 * Math.abs(ndl)) * (N[2] * ndl < 0 ? 0.75 : 1);
      let c = [D[q + 9], D[q + 10], D[q + 11]]; const m = Math.max(...c, 0.004), ink = (pal.ink || [255, 255, 255]).map((v) => v / 255);
      if (pal.mode === 0) c = c.map((v) => v * Math.min(2.6, 0.843 / m) * Math.min(1.25, 0.15 + lit)); else if (pal.mode === 1) c = c.map((v) => v * Math.min(1, 0.588 / m) * (1.15 - 0.45 * Math.min(1, lit))); else if (pal.mode === 2) c = ink.map((v) => v * Math.min(1.15, 0.35 + lit * 0.8)); else c = ink;
      const hex = "#" + c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, "0")).join("");
      items.push([P[2], `<text transform="matrix(${(dx * sx * f).toFixed(3)} ${(dy * sx * f).toFixed(3)} ${(-dy * f).toFixed(3)} ${(dx * f).toFixed(3)} ${(W / 2 + P[0] * f).toFixed(1)} ${(H / 2 + P[1] * f).toFixed(1)})" fill="${hex}">${chv.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text>`]);
    }
    items.sort((a, b) => a[0] - b[0]);
    const bgc = `rgb(${pal.bg.join(",")})`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.round(W)} ${Math.round(H)}" width="${Math.round(W)}" height="${Math.round(H)}"><rect width="100%" height="100%" fill="${bgc}"/><g font-family="Courier Prime, Courier New, monospace" font-size="${fsz()}" text-anchor="middle" dominant-baseline="central"${S.occlusion ? ` stroke="${bgc}" stroke-width="${(fsz() * 0.35).toFixed(1)}" paint-order="stroke"` : ""}>${items.map((x) => x[1]).join("")}</g></svg>`;
  }

  return {
    update(o) {
      const prev = { ...S }; Object.assign(S, o);
      if (!atlas) return;
      if (o.text !== undefined && o.text !== prev.text) buildAtlas();
      if (["size", "lead", "mobileSize", "mobileBreakpoint"].some((k) => o[k] !== undefined && o[k] !== prev[k])) buildGeometry();
      if (o.interactive !== undefined) canvas.style.cursor = S.interactive ? "grab" : "";
      render(); kick();
    },
    resetView() { yaw = 0; pitch = 0; offset = 0; render(); kick(); },
    exportSVG,
    get letters() { return plant ? plant.N : 0; },
    destroy() {
      destroyed = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); document.removeEventListener("visibilitychange", vis);
      gl.getExtension("WEBGL_lose_context")?.loseContext(); canvas.remove();
    },
  };
}
