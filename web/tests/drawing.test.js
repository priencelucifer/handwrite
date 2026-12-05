// Drawings (SVG) with a pen per colour: the geometry in drawing.js, and every file with several pens checked by the
// independent simulator on every kind of printer. Run: node --test web/tests/drawing.test.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const G = require("../gcode.js"), D = require("../drawing.js");
const { simulate } = require("./sim.js");

const mulberry = seed => { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

test("colours: parsed, merged into pens where alike, white left as paper, lightest pen first", () => {
  assert.deepEqual(D.parseColor("rgb(12, 34, 56)"), [12, 34, 56, 1]);
  assert.deepEqual(D.parseColor("rgba(1, 2, 3, 0.5)"), [1, 2, 3, 0.5]);
  assert.deepEqual(D.parseColor("#f00"), [255, 0, 0, 1]);
  assert.equal(D.parseColor("none"), null);
  assert.equal(D.parseColor('url("#grad")'), null);
  const pens = D.palette([[[200, 30, 30], 1e9], [[205, 35, 28], 50], [[0, 0, 0], 1e9], [[255, 255, 255], 1e9], [[250, 250, 248], 10], [[30, 90, 200], 1e9]]);
  assert.deepEqual(pens.map(p => p.name), ["blue", "red", "black"], "two reds are one pen; white is the paper; lightest first, black last");
  assert.equal(D.penFor(pens, [254, 254, 254]), 0, "white: no pen");
  assert.equal(D.penFor(pens, [190, 40, 40]), 2);
  assert.equal(D.penFor(pens, [10, 10, 10]), 3);
  // the user's own pens: kept as given (none merged or left out), lightest first, each knowing its place in the list
  const mine = D.own(["#000000", "#f5d728", "#d71e23", "#d71e23"]);
  assert.deepEqual(mine.map(p => [p.name, p.src]), [["yellow", 1], ["red", 2], ["red", 3], ["black", 0]]);
  assert.equal(D.penFor(mine, [250, 200, 60]), 1, "orange: drawn with the nearest pen, yellow");
  assert.equal(D.penFor(mine, [255, 255, 255]), 0, "white is still the paper");
  // more colours than pens: merged down to MAX_PENS
  const many = Array.from({ length: 30 }, (_, i) => [[(i * 53) % 256, (i * 97) % 256, (i * 31) % 200], 100]);
  assert.ok(D.palette(many).length <= D.MAX_PENS);
});

test("paths: split into subpaths, a relative moveto kept relative, implicit linetos kept", () => {
  assert.deepEqual(D.splitPath("M10 20 L30 40 Z m5-5 1 2 3 4 M 1e1,2.5.5"), [
    { rel: false, x: 10, y: 20, tail: " L30 40 Z " },
    { rel: true, x: 5, y: -5, tail: " l 1 2 3 4 " },
    { rel: false, x: 10, y: 2.5, tail: " L .5" }]);
  assert.equal(D.splitPath("m 3 4 l 1 1")[0].rel, false, "a path's first moveto is absolute");
  assert.deepEqual(D.splitPath("L 1 2"), [], "no moveto: nothing to place");
});

test("fill lines: back and forth inside each colour, joined into zigzags, none outside", () => {
  // a 20 x 10 mm red rectangle with a 6 x 4 mm blue square in it, 10 px per mm, lines 1 mm apart
  const px = 10, sp = 1, rows = [];
  for (let k = 0; k < 10; k++) {
    const y = (k + 0.5) * sp, row = new Uint8Array(200).fill(1);
    if (y > 3 && y < 7) row.fill(2, 70, 130);
    rows.push(row);
  }
  const h = D.hatch(rows, px, sp);
  assert.deepEqual([...h.keys()].sort(), [1, 2]);
  assert.equal(h.get(2).length, 1, "the blue square is one zigzag");
  assert.equal(h.get(2)[0].length, 8, "4 lines, 2 points each");
  for (const s of h.get(2)) for (const [x, y] of s) assert.ok(x >= 7 && x <= 13 && y > 3 && y < 7);
  // red goes round the blue: the lines beside it, never across it
  for (const s of h.get(1)) for (let i = 0; i + 1 < s.length; i += 2) {
    const [[a, y], [b]] = [s[i], s[i + 1]];
    if (y > 3 && y < 7) assert.ok(Math.max(a, b) <= 7 + 1e-9 || Math.min(a, b) >= 13 - 1e-9, `red line across the blue at y ${y}`);
  }
  assert.ok(h.get(1).length <= 3, "red: few strokes, not one per line");
  // where a gradient passes from one pen to the next, its pixels take the two pens by turns: still inked, edge to edge
  const dith = D.hatch([Uint8Array.from({ length: 200 }, (_, i) => 1 + ((i * 7 + (i >> 2)) % 2))], px, sp);
  const xs = [...dith.values()].flat().flat().map(([x]) => x);
  assert.ok(Math.min(...xs) === 0 && Math.max(...xs) === 20, `a dithered line is drawn across (${Math.min(...xs)}..${Math.max(...xs)})`);
});

test("clip: only the parts of a line inside the drawing's box", () => {
  assert.deepEqual(D.clip([[-5, 5], [5, 5], [15, 5], [15, 20], [5, 8]], [0, 0, 10, 10]), [[[0, 5], [5, 5], [10, 5]], [[15 - 10 * (10 / 12), 10], [5, 8]]]);
  assert.deepEqual(D.clip([[20, 20], [30, 30]], [0, 0, 10, 10]), []);
  assert.deepEqual(D.clip([[1, 1]], [0, 0, 10, 10]), [[[1, 1]]]);
});

test("simplify, order and fit", () => {
  const line = Array.from({ length: 50 }, (_, i) => [i, 0.001 * Math.sin(i)]);
  assert.equal(D.simplify(line, 0.05).length, 2);
  const o = D.order([[[10, 0], [11, 0]], [[0, 0], [1, 0]], [[5, 0], [2, 0]]]);
  assert.deepEqual(o.map(s => s[0]), [[0, 0], [2, 0], [10, 0]], "nearest next, turned round when that is shorter");
  const f = D.fit([0, 0, 100, 50], [10, 20, 110, 220]);
  assert.equal(f.k, 1);
  assert.deepEqual(f.at([0, 0]), [10, 95]);
});

/** A random drawing in the writing area: strokes for some of the pens 1..MAX_PEN. */
function drawing(cfg, r) {
  const [l, t, rr, b] = G.writingArea({ ...cfg, paper: { ...cfg.paper, slide: false } });
  if (!(rr - l > 5 && b - t > 5)) return null;
  const used = [...new Set(Array.from({ length: 1 + Math.floor(r() * 5) }, () => 1 + Math.floor(r() * G.MAX_PEN)))];
  const strokes = Array.from({ length: 5 + Math.floor(r() * 40) }, () => {
    const n = 1 + Math.floor(r() * 6), s = Array.from({ length: n }, () => [l + r() * (rr - l), t + r() * (b - t)]);
    s.pen = used[Math.floor(r() * used.length)];
    return s;
  });
  const drawn = used.filter(p => strokes.some(s => s.pen === p)).sort((a, b) => a - b);
  return { lines: drawn.map(p => strokes.filter(s => s.pen === p)), used: drawn };
}

test("drawings with several pens: each pen's strokes together, a pen change before each next pen, safe on every printer", () => {
  const r = mulberry(777), models = Object.keys(G.PRINTERS), tally = { ok: 0, refused: 0, resumed: 0, pens: 0 };
  const pick = a => a[Math.floor(r() * a.length)], U = (a, b) => a + r() * (b - a);
  for (let c = 0; c < 1500; c++) {
    const s = structuredClone(G.DEFAULT_SETTINGS);
    s.printer.model = pick(models);
    if (s.printer.model === "Custom") Object.assign(s.printer, { bed_x: U(80, 350), bed_y: U(80, 350), bed_z: U(60, 300) });
    s.paper.size = pick(Object.keys(G.PAPERS).filter(p => p !== "Custom"));
    s.paper.orientation = pick(["portrait", "landscape"]);
    Object.assign(s.printer, { offset_x: U(-40, 40), offset_y: U(-40, 40), z_draw: U(2, 40), dry_run: r() < 0.3, wait_resume: r() < 0.5, level: r() < 0.5, sounds: r() < 0.7 });
    s.printer.z_lift = s.printer.z_draw + U(1, 12);
    if (r() < 0.4) s.printer.press_bottom = U(0, 2);
    let cfg;
    try { cfg = G.resolve(s); Object.assign(s.paper, G.placePaper(cfg)); cfg = G.resolve(s); } catch (e) { if (e instanceof G.WriteError) { tally.refused++; continue; } throw e; }
    const d = drawing(cfg, r);
    if (!d) { tally.refused++; continue; }
    let gcode;
    try {
      gcode = G.toGcode(G.planPasses(d.lines, cfg), cfg, ["t"], { penNames: Object.fromEntries(d.used.map(p => [p, `colour ${p}\nG28`])) });
    } catch (e) { if (e instanceof G.WriteError) { tally.refused++; continue; } throw e; }
    try { simulate(gcode, { ...s, printer: cfg.printer, paper: cfg.paper }); }
    catch (e) { throw new Error(`case ${c} UNSAFE: ${e.message}\n${JSON.stringify(s)}`); }
    const g = gcode.split("\n"), changes = g.filter(l => l.startsWith("; PEN CHANGE")).length;
    assert.equal(changes, d.used.length - 1, `case ${c}: a change before each next pen`);
    assert.equal(g.filter(l => /^G28( W)?$/.test(l)).length, 1, `case ${c}: a pen's name can't add a command`);
    // the pens in order: every "put pen n in" names the next used pen
    assert.deepEqual(g.filter(l => l.startsWith("; put pen ")).map(l => +/^; put pen (\d+)/.exec(l)[1]), d.used.slice(1));
    const own = cfg.printer.wait_resume && /^(M0|M25|M226|M601|PAUSE|M400 U1)$/.test(cfg.printer.pause);
    const pauses = g.filter(l => /^(M0|M25|M226|M601|PAUSE|M400 U1)$/.test(l)).length;
    // a pen change waits a set time instead only when the pen before drew dots alone (then the simulator allows no pause)
    const timed = g.filter((l, k) => l.startsWith("; PEN CHANGE") && !g.slice(k, g.indexOf(g.slice(k).find(x => x.startsWith("; put pen")), k)).some(x => /^(M0|M25|M226|M601|PAUSE|M400 U1)$/.test(x))).length;
    assert.ok(pauses === (own ? 1 + changes - timed : 0) && (!own || timed <= 1), `case ${c}: the printer's own pause for the paper and each pen change, only when asked for`);
    tally.ok++; tally.pens += d.used.length; if (own && changes) tally.resumed++;
  }
  console.log(`drawings: ${tally.ok} files simulated safely (${tally.pens} pens, ${tally.resumed} pausing until resumed), ${tally.refused} refused`);
  assert.ok(tally.ok > 400 && tally.resumed > 50, JSON.stringify(tally));
});

test("several pens are refused with sliding the paper, across pages in one file, and for a pen out of range", () => {
  const cfg = G.resolve(G.DEFAULT_SETTINGS), [l, t] = G.writingArea(cfg);
  const st = (pen, dy = 0) => Object.assign([[l + 1, t + 1 + dy], [l + 5, t + 2 + dy]], { pen });
  assert.throws(() => G.planPasses([[st(9)]], cfg), /no pen from 1 to 8/);
  assert.throws(() => G.planPasses([[st(1.5)]], cfg), /no pen/);
  const passes = G.planPasses([[st(1), st(3)]], cfg);
  assert.throws(() => G.toGcode(passes, cfg, ["t"], { pages: [G.planPasses([[st(1)]], cfg)] }), /second pen/);
});
