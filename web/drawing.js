/* Handplot drawings: an SVG's lines and coloured areas as pen strokes, one pen per colour. The pure geometry is here
 * (tested in node: web/tests/drawing.test.js); reading the SVG (the browser draws it) is in app.js. Every stroke still
 * goes through gcode.js's planPasses and toGcode, which check it like handwriting. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.HWDrawing = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const MAX_PENS = 8;     // more colours than this are merged into the nearest: each pen is a pause to swap it
  const SAME = 60;        // colours closer than this (redmean distance, 0-765) are one pen
  const MIN_RUN = 0.5;    // mm: a fill line shorter than this is left out (an anti-aliased edge, not an area)

  /** "rgb(12, 34, 56)", "rgba(1, 2, 3, 0.5)", "#abc", "#aabbcc" -> [r, g, b, a 0-1]; null for none, url(...) and the like. */
  function parseColor(s) {
    s = String(s || "").trim().toLowerCase();
    let m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+)(%?))?\s*\)$/.exec(s);
    if (m) return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : m[5] ? m[4] / 100 : +m[4]].map((v, i) => (i < 3 ? Math.min(255, Math.round(v)) : Math.min(1, v)));
    m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(s);
    if (!m) return null;
    const h = m[1].length === 3 ? [...m[1]].map(c => c + c).join("") : m[1];
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)).concat(1);
  }
  /** Perceived colour difference ("redmean"), cheap and good enough to tell pens apart. */
  function distance(a, b) {
    const r = (a[0] + b[0]) / 2, dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2];
    return Math.sqrt((2 + r / 256) * dr * dr + 4 * dg * dg + (2 + (255 - r) / 256) * db * db);
  }
  const lightness = c => (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255;
  /** White and near-white are the paper: no pen draws them. */
  const isPaper = c => lightness(c) > 0.94 && Math.max(...c.slice(0, 3)) - Math.min(...c.slice(0, 3)) < 40;
  const hex = c => "#" + c.slice(0, 3).map(v => v.toString(16).padStart(2, "0")).join("");
  const NAMES = [["black", [0, 0, 0]], ["dark grey", [70, 70, 70]], ["grey", [140, 140, 140]], ["light grey", [200, 200, 200]],
    ["red", [215, 30, 35]], ["dark red", [130, 20, 25]], ["pink", [240, 120, 170]], ["orange", [245, 140, 30]],
    ["yellow", [245, 215, 40]], ["light green", [130, 210, 90]], ["green", [40, 150, 60]], ["dark green", [20, 85, 40]],
    ["light blue", [110, 180, 235]], ["blue", [35, 80, 200]], ["dark blue", [20, 30, 100]], ["purple", [125, 60, 170]],
    ["brown", [125, 75, 35]], ["beige", [215, 190, 145]], ["teal", [20, 140, 140]]];
  const nameOf = c => NAMES.reduce((b, n) => (distance(n[1], c) < distance(b[1], c) ? n : b))[0];

  /** The pens for a drawing: colours [[r, g, b], weight] (the shapes' own colours with a big weight first, then what
   *  the picture shows), merged where they look alike, at most MAX_PENS, the paper left out. Lightest pen first and
   *  the darkest last, so outlines go over the colours. Returns [{rgb, hex, name}]: pen n is entry n - 1. */
  function palette(colors) {
    const groups = []; // {rgb: weighted mean, w}
    for (const [c, w] of [...colors].sort((a, b) => b[1] - a[1])) {
      const near = groups.find(g => distance(g.rgb, c) < SAME);
      if (near) { near.rgb = near.rgb.map((v, i) => (v * near.w + c[i] * w) / (near.w + w)); near.w += w; }
      else groups.push({ rgb: c.slice(0, 3), w });
    }
    while (groups.length > 1 && groups.filter(g => !isPaper(g.rgb)).length > MAX_PENS) { // merge the closest two
      let best = null;
      for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++) {
        const d = distance(groups[i].rgb, groups[j].rgb);
        if (!best || d < best[0]) best = [d, i, j];
      }
      const [, i, j] = best, a = groups[i], b = groups[j];
      a.rgb = a.rgb.map((v, k) => (v * a.w + b.rgb[k] * b.w) / (a.w + b.w)); a.w += b.w;
      groups.splice(j, 1);
    }
    return groups.map(g => g.rgb.map(Math.round)).filter(c => !isPaper(c))
      .sort((a, b) => lightness(b) - lightness(a)).map(rgb => ({ rgb, hex: hex(rgb), name: nameOf(rgb) }));
  }
  /** The user's own pens, colours "#rrggbb": [{rgb, hex, name, src: index in hexes}], lightest first like palette(). */
  function own(hexes) {
    return hexes.map((h, src) => { const rgb = parseColor(h).slice(0, 3); return { rgb, hex: hex(rgb), name: nameOf(rgb), src }; })
      .sort((a, b) => lightness(b.rgb) - lightness(a.rgb));
  }
  /** Pen number (1..) whose colour is nearest c, or 0 for the paper (c is white, or nearer white than any pen). */
  function penFor(pens, c) {
    let best = 0, bd = isPaper(c) ? 0 : distance(c, [255, 255, 255]);
    pens.forEach((p, i) => { const d = distance(p.rgb, c); if (d < bd) { bd = d; best = i + 1; } });
    return best;
  }

  /** A path's d split into its subpaths, each as it starts: [{rel, x, y, tail}], where (x, y) is its moveto (relative to
   *  where the last subpath ended when rel) and tail the rest of its commands, written to follow an absolute moveto
   *  (numbers right after a moveto are linetos: "m 1 2 3 4" -> tail " l 3 4"). */
  function splitPath(d) {
    const num = /[\s,]*([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)/y, out = [];
    for (const m of String(d).matchAll(/([Mm])([^Mm]*)/g)) {
      const body = m[2], xy = [];
      num.lastIndex = 0;
      for (let k = 0; k < 2; k++) { const n = num.exec(body); if (!n) break; xy.push(+n[1]); }
      if (xy.length < 2) continue; // a broken moveto: what follows it can't be placed
      let tail = body.slice(num.lastIndex);
      if (/^[\s,]*[-+.\d]/.test(tail)) tail = (m[1] === "m" ? " l" : " L") + tail.replace(/^[\s,]*/, " ");
      out.push({ rel: m[1] === "m", x: xy[0], y: xy[1], tail });
    }
    if (out.length) out[0].rel = false; // a path's first moveto is absolute even when written as m
    return out;
  }

  /** Fewer points, same line within tol (Ramer-Douglas-Peucker). */
  function simplify(pts, tol) {
    if (pts.length < 3) return pts.slice();
    const keep = new Uint8Array(pts.length), stack = [[0, pts.length - 1]];
    keep[0] = keep[pts.length - 1] = 1;
    while (stack.length) {
      const [a, b] = stack.pop(), [ax, ay] = pts[a], [bx, by] = pts[b], L = Math.hypot(bx - ax, by - ay);
      let far = -1, fd = tol;
      for (let i = a + 1; i < b; i++) {
        const [x, y] = pts[i], dd = L ? Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / L : Math.hypot(x - ax, y - ay);
        if (dd > fd) { fd = dd; far = i; }
      }
      if (far > 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
    }
    return pts.filter((_, i) => keep[i]);
  }

  /** Coloured areas as back-and-forth lines spacing mm apart. rows[k]: pen number (0 = none) per pixel along the line at
   *  y = (k + 0.5) * spacing mm, px pixels per mm. Neighbouring lines of one pen join into one stroke where they overlap
   *  and their ends are close (a zigzag), so the pen lifts far less. Returns Map pen -> strokes [[x, y], ...] in mm. */
  function hatch(rows, px, spacing) {
    const byPen = new Map(); // pen -> chains: {pts, y: last line, end: x where it stopped}
    rows.forEach((row, k) => {
      const y = (k + 0.5) * spacing, all = [], short = r => (r[2] - r[1]) / px < MIN_RUN;
      for (let i = 0; i < row.length;) {
        const pen = row[i];
        let j = i;
        while (j < row.length && row[j] === pen) j++;
        // a run too short to draw joins its neighbour, not the paper: where a gradient passes from one pen to the
        // next its pixels are dithered, pen a and pen b by turns, and dropping them all left a line of paper
        const last = all[all.length - 1];
        if (last && (last[0] === pen || short([pen, i, j]))) last[2] = j;
        else if (last && short(last)) Object.assign(last, [pen, last[1], j]);
        else all.push([pen, i, j]);
        i = j;
      }
      const runs = all.filter(r => r[0] && !short(r)).map(([pen, i, j]) => [pen, i / px, j / px]);
      for (const [pen, a, b] of runs) {
        if (!byPen.has(pen)) byPen.set(pen, []);
        const chains = byPen.get(pen);
        // the chain that stopped on the line above, over this run, nearest to one of its ends
        let best = null, bd = 3 * spacing;
        for (const c of chains) {
          if (c.y !== k - 1 || !(Math.max(a, c.lo) < Math.min(b, c.hi))) continue;
          const d = Math.min(Math.abs(c.end - a), Math.abs(c.end - b));
          if (d <= bd) { bd = d; best = c; }
        }
        const [s, e] = best && Math.abs(best.end - b) < Math.abs(best.end - a) ? [b, a] : [a, b];
        if (best) { best.pts.push([s, y], [e, y]); Object.assign(best, { y: k, end: e, lo: a, hi: b }); }
        else chains.push({ pts: [[s, y], [e, y]], y: k, end: e, lo: a, hi: b });
      }
    });
    return new Map([...byPen].map(([pen, chains]) => [pen, chains.map(c => c.pts)]));
  }

  /** The parts of a line inside the rectangle [x0, y0, x1, y1] (what an SVG shows of it): a list of lines. */
  function clip(pts, [x0, y0, x1, y1]) {
    const out = [];
    let cur = null;
    const inside = ([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
    if (pts.length === 1) return inside(pts[0]) ? [pts.slice()] : [];
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], dx = bx - ax, dy = by - ay;
      let t0 = 0, t1 = 1, ok = true; // Liang-Barsky
      for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]]) {
        if (p === 0) { if (q < 0) ok = false; continue; }
        const r = q / p;
        if (p < 0) { if (r > t1) ok = false; else t0 = Math.max(t0, r); } else { if (r < t0) ok = false; else t1 = Math.min(t1, r); }
      }
      if (!ok || t0 > t1) { cur = null; continue; }
      const a = [ax + dx * t0, ay + dy * t0], b = [ax + dx * t1, ay + dy * t1];
      if (!cur || t0 > 0) { cur = [a]; out.push(cur); }
      cur.push(b);
      if (t1 < 1) cur = null;
    }
    return out;
  }

  /** Strokes in a short drawing order: each next the one starting (or, turned round, ending) nearest where the pen is. */
  function order(strokes) {
    const left = strokes.slice(), out = [];
    let at = [0, 0];
    while (left.length) {
      let bi = 0, bd = Infinity, flip = false;
      for (let i = 0; i < left.length; i++) {
        const s = left[i], d0 = Math.hypot(s[0][0] - at[0], s[0][1] - at[1]), d1 = Math.hypot(s[s.length - 1][0] - at[0], s[s.length - 1][1] - at[1]);
        if (d0 < bd) { bd = d0; bi = i; flip = false; }
        if (d1 < bd) { bd = d1; bi = i; flip = true; }
      }
      const s = left.splice(bi, 1)[0], t = flip ? s.slice().reverse() : s;
      out.push(t); at = t[t.length - 1];
    }
    return out;
  }

  /** Scale and centre a box [x, y, w, h] (the drawing's own units) into area [l, t, r, b] (mm on the page):
   *  {k: mm per unit, at: ([x, y]) -> [mm, mm]}. */
  function fit([x, y, w, h], [l, t, r, b]) {
    const k = Math.min((r - l) / w, (b - t) / h), ox = l + ((r - l) - w * k) / 2, oy = t + ((b - t) - h * k) / 2;
    return { k, at: ([u, v]) => [ox + (u - x) * k, oy + (v - y) * k] };
  }

  return { MAX_PENS, parseColor, distance, isPaper, palette, own, penFor, splitPath, simplify, clip, hatch, order, fit, hex, nameOf };
});
