// Writes web/downloads.html, the pen holder downloads, and copies the files it offers from pen-holder/spring-version into
// web/downloads/pen-holders (the site serves web/ only). Run after changing a pen holder: node web/tools/downloads-page.js
const fs = require("fs"), path = require("path");
const { page, esc, SITE, WEB } = require("./page-shell.js");
const SRC = path.join(WEB, "..", "pen-holder", "spring-version");
const OUT = path.join(WEB, "downloads", "pen-holders"), PICS = path.join(WEB, "downloads", "pictures"), MODELS = path.join(WEB, "downloads", "models");
const REPO = "https://github.com/priencelucifer/handwrite/blob/main/pen-holder/spring-version/";

// served name: [file in pen-holder/spring-version, what it is]
const FILES = {
  "kobra-2-neo-two-part-PETG-ready-to-print.3mf": ["kobra-2-neo/kobra-two-part-PETG-ready-to-print.3mf", "Ready to print on the Bambu Lab A1, PETG"],
  "kobra-2-neo-two-part-mount-PETG.stl": ["kobra-2-neo/kobra-two-part-mount-PETG.stl", "Mount it slides onto, PETG"],
  "kobra-2-neo-two-part-mount-PETG.step": ["kobra-2-neo/kobra-two-part-mount-PETG.step", "Mount it slides onto, PETG"],
  "kobra-2-neo-two-part-PLA-ready-to-print.3mf": ["kobra-2-neo/kobra-two-part-PLA-ready-to-print.3mf", "Ready to print on the Bambu Lab A1, PLA"],
  "kobra-2-neo-two-part-mount-PLA.stl": ["kobra-2-neo/kobra-two-part-mount-PLA.stl", "Mount it slides onto, PLA"],
  "kobra-2-neo-two-part-mount-PLA.step": ["kobra-2-neo/kobra-two-part-mount-PLA.step", "Mount it slides onto, PLA"],
  "a1-two-part-PETG-ready-to-print.3mf": ["a1-two-part/a1-two-part-PETG-ready-to-print.3mf", "Ready to print on the Bambu Lab A1, PETG"],
  "a1-two-part-holder-PETG.stl": ["a1-two-part/a1-two-part-holder-PETG.stl", "Pen holder that slides on, PETG"],
  "a1-two-part-holder-PETG.step": ["a1-two-part/a1-two-part-holder-PETG.step", "Pen holder that slides on, PETG"],
  "a1-two-part-backplate-PETG.stl": ["a1-two-part/a1-two-part-backplate-PETG.stl", "Backplate it slides onto, PETG"],
  "a1-two-part-backplate-PETG.step": ["a1-two-part/a1-two-part-backplate-PETG.step", "Backplate it slides onto, PETG"],
  "a1-two-part-PLA-ready-to-print.3mf": ["a1-two-part/a1-two-part-PLA-ready-to-print.3mf", "Ready to print on the Bambu Lab A1, PLA"],
  "a1-two-part-holder-PLA.stl": ["a1-two-part/a1-two-part-holder-PLA.stl", "Pen holder that slides on, PLA"],
  "a1-two-part-holder-PLA.step": ["a1-two-part/a1-two-part-holder-PLA.step", "Pen holder that slides on, PLA"],
  "a1-two-part-backplate-PLA.stl": ["a1-two-part/a1-two-part-backplate-PLA.stl", "Backplate it slides onto, PLA"],
  "a1-two-part-backplate-PLA.step": ["a1-two-part/a1-two-part-backplate-PLA.step", "Backplate it slides onto, PLA"],
  "knob-long.stl": ["a1-two-part/knob-long.stl", "Knob that clamps the pen"],
  "knob-long.step": ["a1-two-part/knob-long.step", "Knob that clamps the pen"],
};
const PICTURES = { // served name: [file, alt text]
  "a1-two-part.png": ["a1-two-part/a1-two-part-fitted.png", "The two-part holder slid up onto its backplate, seen from the front"],
  "kobra-two-part.png": ["kobra-2-neo/kobra-two-part-fitted.png", "The two-part holder slid up onto its mount on the Kobra 2 Neo's print head"],
};
const KIND = { ".stl": ["STL", "to print"], ".step": ["STEP", "to change in Fusion, FreeCAD, Onshape, SolidWorks or any CAD"], ".3mf": ["3MF", "Bambu Studio project, every setting made"] };

const PRINTERS = [["a1", "Bambu Lab A1"], ["kobra-2-neo", "Anycubic Kobra 2 Neo"]];
const FILAMENTS = [["petg", "PETG"], ["pla", "PLA"]];
// the screw-on holder (heat-set inserts and M3 screws) and the Kobra one piece are no longer offered: they stay in the repo
function combo(printer, fil) {
  const F = fil.toUpperCase(), a1 = printer === "a1";
  return {
    title: `${a1 ? "Bambu Lab A1" : "Anycubic Kobra 2 Neo"}, two part, ${F}`,
    picture: a1 ? "a1-two-part.png" : "kobra-two-part.png",
    model: [`a1-two-part-holder-${F}.stl`, a1 ? `a1-two-part-backplate-${F}.stl` : `kobra-2-neo-two-part-mount-${F}.stl`],
    files: a1 ? [`a1-two-part-${F}-ready-to-print.3mf`, `a1-two-part-holder-${F}.stl`, `a1-two-part-holder-${F}.step`, `a1-two-part-backplate-${F}.stl`,
      `a1-two-part-backplate-${F}.step`, "knob-long.stl", "knob-long.step"]
      : [`kobra-2-neo-two-part-${F}-ready-to-print.3mf`, `a1-two-part-holder-${F}.stl`, `a1-two-part-holder-${F}.step`, `kobra-2-neo-two-part-mount-${F}.stl`,
      `kobra-2-neo-two-part-mount-${F}.step`, "knob-long.stl", "knob-long.step"],
    need: ["Nothing to buy: no inserts or screws, and the knob that clamps the pen is printed too", "A hex key or drill bit, 1.5 to 3 mm, to set the pressure"],
    steps: `<li>Easiest: open the ready-to-print 3MF in Bambu Studio and print it on the A1, holder, ${a1 ? "backplate" : "mount"} and knob together. Or slice the STLs: holder front face down,
            ${a1 ? "backplate grooved face down" : "mount front face down"}, no supports, knob with 5 walls. Print the holder and ${a1 ? "backplate" : "mount"} in ${F}: the springs and the latch are sized for it.</li>
          <li><b>No supports, and brim off on the holder.</b> Its pen block is 0.35 mm from the frame, and a brim or supports would weld it solid. (The 3MF already has them off.)</li>
          <li>${a1 ? "Clip the backplate onto the print head like any A1 backplate." : "Slide the mount onto the print head from the front until it stops."} Slide the holder up onto it from below, its two tongues in the ${a1 ? "backplate" : "mount"}'s two grooves: it clicks, then push on until it stops.
            To take it off, pull it straight down. Steady it with your other hand when you pull a cap off a pen.</li>
          <li>Screw the knob into the front of the pen block, holding the block, not the pen. Slide pens in from the top.</li>
          <li>At pause 2, slide a hex key into the 1 mm gap above the pillar beside the pen block, clamp the pen touching the paper, then pull the key out.
            The key sets the pressure: ${fil === "pla" ? "1.5 mm about 50 g, 2 mm about 65 g, 2.5 mm about 85 g, 3 mm about 100 g" : "1.5 mm about 40 g, 2 mm about 50 g, 2.5 mm about 65 g, 3 mm about 80 g"}.</li>
          <li>In Handplot's <b>Printer settings</b>: <b>Pause 2: attach the pen</b> 120 s, and <b>Pen lift</b> = the hex key's size + 2 mm (4 mm, the app's default, for a 2 mm key). Less and the springs keep the pen on the paper: it drags between strokes.${a1 ? "" : `
            The holder hangs about 20 mm below the print head's cover, so pick a writing height that keeps it clear of the paper.`}</li>
          <li>${a1 ? "Its pen offset, X −8.5 · Y −32 mm, is the app's default. If you opened the app before, type it into <b>Printer settings → Pen offset</b>, or" : "The pen sits in a different place from the A1's, so"} run the <a href="/#calibrate">pen offset test</a> once.</li>`,
    readme: a1 ? REPO + "a1-two-part/README.md" : REPO + "kobra-2-neo/README.md#two-part-no-inserts-or-screws",
  };
}

const kb = n => n >= 1e6 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
const pngSize = f => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

// copy the files, then refuse to write a page that offers a file it doesn't have
fs.rmSync(path.join(WEB, "downloads"), { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(PICS, { recursive: true }); fs.mkdirSync(MODELS, { recursive: true });
for (const [name, [src]] of Object.entries(FILES)) fs.copyFileSync(path.join(SRC, src), path.join(OUT, name));
for (const [name, [src]] of Object.entries(PICTURES)) fs.copyFileSync(path.join(SRC, src), path.join(PICS, name));

const combos = [];
for (const [p, pn] of PRINTERS) for (const [f] of FILAMENTS) combos.push([`${p}-${f}`, combo(p, f), [p, f]]);
const used = new Set(combos.flatMap(([, c]) => c.files || []));
for (const n of Object.keys(FILES)) if (!used.has(n)) throw new Error(`${n} is copied but no choice offers it`);

// the 3D view's model: holder and backplate (or mount) in one binary STL, as they sit on the printer, the part number in each
// triangle's attribute bytes. Both print front face down, so each only shifts (mm, backplate frame: x sideways, y up, z back)
function assemble(parts, out) {
  const tris = parts.map(([n]) => { const b = fs.readFileSync(path.join(OUT, n)), k = b.readUInt32LE(80);
    if (b.length !== 84 + 50 * k) throw new Error(`${n} is not a binary STL`); return [b, k]; });
  const o = Buffer.alloc(84 + 50 * tris.reduce((a, [, k]) => a + k, 0)); let at = 84, total = 0;
  tris.forEach(([b, k], part) => { const d = parts[part][1];
    for (let t = 0; t < k; t++, at += 50, total++) { const i = 84 + 50 * t;
      for (let j = 0; j < 3; j++) o.writeFloatLE(b.readFloatLE(i + 4 * j), at + 4 * j);
      for (let v = 0; v < 9; v++) o.writeFloatLE(b.readFloatLE(i + 12 + 4 * v) + d[v % 3], at + 12 + 4 * v);
      o.writeUInt16LE(part, at + 48); } });
  o.writeUInt32LE(total, 80); fs.writeFileSync(path.join(MODELS, out), o);
}
for (const [id, c] of combos) assemble([[c.model[0], [0.24, -23.5, -33.5]], [c.model[1], [0, 0, -2]]], `${id}.stl`);

const sections = combos.map(([id, c, [p, f]]) => {
  const pic = c.picture && (() => { const [w, h] = pngSize(path.join(PICS, c.picture));
    return `      <figure class="view" data-src="/downloads/models/${id}.stl">
        <img src="/downloads/pictures/${c.picture}" width="${w}" height="${h}" alt="${esc(PICTURES[c.picture][1])}" loading="lazy">
        <canvas hidden tabindex="0" role="img" aria-label="${esc(PICTURES[c.picture][1])}, in 3D: drag or use the arrow keys to turn it, scroll, pinch or + and − to zoom"></canvas>
        <figcaption hidden>Drag to turn it · scroll or pinch to zoom · double-click to reset</figcaption>
      </figure>`; })();
  const files = c.files && c.files.map(n => { const ext = path.extname(n), [k, use] = KIND[ext], size = fs.statSync(path.join(OUT, n)).size;
    return `          <li><a href="/downloads/pen-holders/${n}" download><span class="k">${k}</span><b>${esc(FILES[n][1])}</b><small>${esc(use)} · ${kb(size)}</small></a></li>`; }).join("\n");
  return `    <section class="combo" id="${id}" data-printer="${p}" data-filament="${f}" aria-labelledby="${id}-h">
      <h2 id="${id}-h">${esc(c.title)}</h2>
${c.files ? `${pic}
      <div class="cols">
        <div>
          <h3>Files</h3>
          <ul class="files">
${files}
          </ul>
          <h3>You need</h3>
          <ul class="need">
${c.need.map(n => `            <li>${esc(n)}</li>`).join("\n")}
          </ul>
        </div>
        <div>
          <h3>Make it</h3>
          <ol class="steps">
          ${c.steps}
          </ol>
          <p class="more"><a href="${c.readme}">Full instructions, tests and pictures on GitHub →</a></p>
        </div>
      </div>` : `      ${c.body}`}
    </section>`;
}).join("\n");

const select = (id, label, opts) => `      <label>${label}
        <select id="${id}">
${opts.map(([v, t]) => `          <option value="${v}">${esc(t)}</option>`).join("\n")}
        </select>
      </label>`;

const title = "Download a 3D printed pen holder for the Bambu Lab A1 and Anycubic Kobra 2 Neo: STL and STEP | Handplot";
const desc = "A sprung pen holder for writing and drawing with a 3D printer: the pen gives on two printed springs, so it presses evenly. STL, STEP and 3MF files, in PETG or PLA, two part with no inserts or screws.";
const ld = { "@context": "https://schema.org", "@type": "WebPage", name: "Pen holder downloads", url: SITE + "downloads", description: desc,
  isPartOf: { "@type": "WebSite", name: "Handplot", url: SITE },
  breadcrumb: { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Handplot", item: SITE }, { "@type": "ListItem", position: 2, name: "Downloads", item: SITE + "downloads" }] } };

const html = page({ slug: "downloads", title, desc, ld, heading: "downloads",
  note: "Generated by tools/downloads-page.js. Don't edit: re-run the tool.",
  css: `  .pick { display: none; position: sticky; top: 64px; z-index: 5; padding: 14px 0; background: var(--bg); border-bottom: 1px solid var(--line); }
  .js .pick { display: block; }
  @media (max-width: 699px) { .pick { position: static; } } /* three menus stacked would cover a quarter of a phone's screen */
  .pick .wrap { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 10px 16px; }
  .pick label { display: grid; gap: 6px; font-weight: 600; font-size: 14px; }
  .pick select { width: 100%; height: 44px; padding: 0 12px; border: 1px solid var(--field); border-radius: var(--r-sm); background: var(--surface); color: var(--text); font: 16px var(--font-sans); }
  .pick select:focus { outline: 2px solid var(--focus); outline-offset: 1px; }
  .combo { padding: 28px 0 8px; border-top: 1px solid var(--line); margin-top: 28px; }
  .js .combo { border-top: 0; margin-top: 0; }
  .combo h2 { margin: 0 0 16px; font: 400 30px/1.2 var(--font-display); }
  .combo h3 { margin: 22px 0 10px; font: 600 15px/1.35 var(--font-sans); }
  .view { margin: 0; }
  .view canvas { display: block; width: 100%; max-width: 640px; aspect-ratio: 4 / 3; border-radius: var(--r-md); background: #2e3440; cursor: grab; touch-action: none; }
  .view canvas:active { cursor: grabbing; }
  .view canvas:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
  .view canvas[hidden], .view figcaption[hidden] { display: none; }
  .view figcaption { margin: 8px 0 0; font-size: 13px; color: var(--text-3); }
  .combo img { display: block; width: auto; max-width: 100%; height: auto; max-height: 360px; border-radius: var(--r-md); background: #2e3440; }
  .combo p { max-width: 68ch; }
  .cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 8px 40px; }
  .files { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
  .files a { display: grid; grid-template-columns: auto 1fr; column-gap: 12px; padding: 10px 14px; background: var(--surface); border: 1px solid var(--line);
    border-radius: var(--r-md); color: var(--text); text-decoration: none; }
  .files a:hover { border-color: var(--accent); }
  .files .k { grid-row: span 2; align-self: center; min-width: 44px; padding: 4px 0; border-radius: var(--r-sm); background: var(--accent-soft); color: var(--accent);
    font: 600 12px/1.4 var(--font-mono); text-align: center; }
  .files b { font-weight: 600; font-size: 15px; }
  .files small { font: 12.5px/1.5 var(--font-mono); color: var(--text-3); }
  .need, .steps { margin: 0; padding-left: 22px; }
  .need li, .steps li { margin: 0 0 8px; }
  .more { margin: 18px 0 0; }`,
  main: `  <div class="wrap intro">
    <p class="kicker">Downloads</p>
    <h1>Pen holders to print</h1>
    <p class="lead">A sprung pen holder for writing with your 3D printer. The pen sits in a small block hung on two thin printed springs, so it gives
      when it touches the paper and presses with the same gentle force on every letter, while staying upright. Pick your printer and your filament, and get the files: STL to print, STEP to change it in any CAD program.</p>
    <p class="note"><b>Not printed yet by anyone but the computer.</b> Every part was checked in CAD, in a 3D strength simulation and in the slicer,
      but these exact files haven't been printed. Tell us how yours comes out on <a href="https://discord.gg/knwsvtPMGE">Discord</a>.</p>
  </div>
  <form class="pick" id="pick" aria-label="Choose your pen holder" onsubmit="return false"><div class="wrap">
${select("printer", "Printer", PRINTERS)}
${select("filament", "Filament", FILAMENTS)}
  </div></form>
  <div class="wrap" id="choices" aria-live="polite">
${sections}
    <div class="cta"><a class="btn primary lg" href="/app">Open the app</a> <a class="btn lg" href="/#holder">About pen holders</a></div>
  </div>`,
  script: `// 3D view: the assembled STL drawn with WebGL, turned by dragging. The picture stays if WebGL or the model fails
const view = fig => {
  if (!fig || fig.dataset.on) return; fig.dataset.on = 1;
  const cv = fig.querySelector("canvas"), gl = cv.getContext("webgl", { antialias: true });
  if (!gl) return;
  fetch(fig.dataset.src).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(buf => {
    const dv = new DataView(buf), n = dv.getUint32(80, true), pos = new Float32Array(n * 9), nor = new Float32Array(n * 9), prt = new Float32Array(n * 3);
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let t = 0; t < n; t++) {
      const i = 84 + 50 * t, v = [];
      for (let k = 0; k < 9; k++) { const x = dv.getFloat32(i + 12 + 4 * k, true); v.push(x); pos[t * 9 + k] = x; lo[k % 3] = Math.min(lo[k % 3], x); hi[k % 3] = Math.max(hi[k % 3], x); }
      const a = [v[3] - v[0], v[4] - v[1], v[5] - v[2]], b = [v[6] - v[0], v[7] - v[1], v[8] - v[2]];
      const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...c) || 1;
      for (let k = 0; k < 9; k++) nor[t * 9 + k] = c[k % 3] / l;
      prt.fill(dv.getUint16(i + 48, true), t * 3, t * 3 + 3);
    }
    const mid = lo.map((x, k) => (x + hi[k]) / 2), rad = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pg = gl.createProgram();
    gl.attachShader(pg, sh(gl.VERTEX_SHADER, "attribute vec3 p, n; attribute float k; uniform mat3 r; uniform vec3 c; uniform vec2 s; uniform float d; varying vec3 vn; varying float vk;" +
      "void main() { vec3 q = r * (p - c); vn = r * n; vk = k; gl_Position = vec4(q.x * s.x, q.y * s.y, -q.z * d, 1.0); }"));
    gl.attachShader(pg, sh(gl.FRAGMENT_SHADER, "precision mediump float; varying vec3 vn; varying float vk;" +
      "void main() { vec3 n = normalize(vn); float l = 0.3 + 0.55 * abs(dot(n, normalize(vec3(-0.35, 0.45, 1.0)))) + 0.15 * max(n.y, 0.0);" +
      "gl_FragColor = vec4(mix(vec3(0.70, 0.72, 0.75), vec3(0.42, 0.47, 0.55), vk) * l, 1.0); }"));
    gl.linkProgram(pg);
    if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) return;
    gl.useProgram(pg);
    for (const [name, data, size] of [["p", pos, 3], ["n", nor, 3], ["k", prt, 1]]) {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      const a = gl.getAttribLocation(pg, name); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, size, gl.FLOAT, false, 0, 0);
    }
    gl.uniform3fv(gl.getUniformLocation(pg, "c"), mid); gl.uniform1f(gl.getUniformLocation(pg, "d"), 1 / (rad * 1.8));
    gl.enable(gl.DEPTH_TEST); gl.clearColor(0.18, 0.2, 0.25, 1);
    const home = [2.6, 0.35, 1.25]; let [yaw, pitch, zoom] = home, queued = false;
    const draw = () => { queued = false;
      const w = cv.width = Math.round(cv.clientWidth * devicePixelRatio), h = cv.height = Math.round(cv.clientHeight * devicePixelRatio);
      gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), f = zoom / (rad * 1.1);
      gl.uniformMatrix3fv(gl.getUniformLocation(pg, "r"), false, [cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy]);
      gl.uniform2f(gl.getUniformLocation(pg, "s"), f * Math.min(1, h / w), f * Math.min(1, w / h));
      gl.drawArrays(gl.TRIANGLES, 0, n * 3);
    };
    const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
    const turn = (dx, dy) => { yaw += dx; pitch = Math.max(-1.5, Math.min(1.5, pitch + dy)); redraw(); };
    const zoomBy = k => { zoom = Math.max(0.6, Math.min(5, zoom * k)); redraw(); };
    const ptrs = new Map(); let span = 0;
    const gap = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    cv.addEventListener("pointerdown", e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.size === 2) span = gap(); });
    cv.addEventListener("pointermove", e => { const p = ptrs.get(e.pointerId); if (!p) return;
      if (ptrs.size === 1) turn((e.clientX - p.x) * 0.01, (e.clientY - p.y) * 0.01);
      p.x = e.clientX; p.y = e.clientY;
      if (ptrs.size === 2) { const g = gap(); if (span) zoomBy(g / span); span = g; } });
    for (const ev of ["pointerup", "pointercancel"]) cv.addEventListener(ev, e => { ptrs.delete(e.pointerId); span = 0; });
    cv.addEventListener("wheel", e => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
    cv.addEventListener("dblclick", () => { [yaw, pitch, zoom] = home; redraw(); });
    cv.addEventListener("keydown", e => { const k = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, -0.15], ArrowDown: [0, 0.15] }[e.key];
      if (k) turn(...k); else if (e.key === "+" || e.key === "=") zoomBy(1.15); else if (e.key === "-") zoomBy(1 / 1.15); else return; e.preventDefault(); });
    new ResizeObserver(redraw).observe(cv);
    fig.querySelector("img").hidden = true; cv.hidden = false; fig.querySelector("figcaption").hidden = false; redraw();
  }).catch(() => {});
};
// choose a pen holder: shows the one matching the two menus, and keeps the choice in the address (#kobra-2-neo-pla)
(() => {
  const menus = ["printer", "filament"].map(id => document.getElementById(id));
  const combos = [...document.querySelectorAll(".combo")];
  const show = () => {
    const id = menus.map(m => m.value).join("-");
    for (const c of combos) { c.hidden = c.id !== id; if (!c.hidden) view(c.querySelector(".view")); }
    history.replaceState(null, "", "#" + id);
  };
  const want = location.hash.slice(1).replace(/-(no-)?inserts$/, ""); // old links named the inserts choice
  const from = combos.find(c => c.id === want);
  if (from) for (const m of menus) m.value = from.dataset[m.id];
  for (const m of menus) m.addEventListener("change", show);
  show();
})();` });

fs.writeFileSync(path.join(WEB, "downloads.html"), html);
console.log(`wrote downloads.html: ${combos.length} choices, ${Object.keys(FILES).length} files`);
