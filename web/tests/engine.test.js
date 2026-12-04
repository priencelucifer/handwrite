// Engine tests: parity with ../python/model.py (fixtures.json from tools/make-fixtures.py), kernels, determinism, sanity, speed.
// Run from the project folder: node --test web/tests
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const WEB = path.join(__dirname, "..");
const E = require(path.join(WEB, "engine.js"));
require(path.join(WEB, "weights.js"));
require(path.join(WEB, "styles.js"));
const FIX = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures.json"), "utf8"));

const blob = E.b64ToBytes(globalThis.HW_WEIGHTS_B64);
const model = E.loadModel(blob); // SIMD wherever WebAssembly SIMD validates
const plain = E.loadModel(blob, { simd: false });
const presets = globalThis.HW_PRESETS.map(E.decodePreset);
const hands = new Map();
const hand = i => { if (!hands.has(i)) hands.set(i, new E.Hand(model, presets[i])); return hands.get(i); };

function maxDiff(a, b) {
  assert.equal(a.length, b.length, "length mismatch");
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
}

function teacherForced(m, run) {
  const idx = E.encode(run.text), st = m.zeroState(), g = [], phi = [];
  for (let t = 0; t < run.g.length; t++) {
    const r = m.step(run.inputs.slice(3 * t, 3 * t + 3), st, idx);
    g.push(Float32Array.from(r.g));
    phi.push(r.phi);
  }
  return { g, phi };
}

const extent = s => {
  const xs = s.map(p => p[0]), ys = s.map(p => p[1]);
  return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
};

test("engine.js and styles.js load as classic scripts in a worker-like global", () => {
  const ctx = vm.createContext({ WebAssembly, atob });
  ctx.self = ctx;
  vm.runInContext(fs.readFileSync(path.join(WEB, "engine.js"), "utf8"), ctx);
  vm.runInContext(fs.readFileSync(path.join(WEB, "styles.js"), "utf8"), ctx);
  assert.equal(ctx.HWEngine.ALPHABET, E.ALPHABET);
  assert.equal(ctx.HW_PRESETS.length, 13);
});

test("cleanText matches clean_text", () => {
  for (const c of FIX.clean) {
    const r = E.cleanText(c.text);
    assert.equal(r.clean, c.clean, JSON.stringify(c.text));
    assert.deepEqual([...r.dropped].sort(), c.dropped, JSON.stringify(c.text));
  }
});

test("cleanText keeps the characters asked for exactly as typed (drawn symbols, markup)", () => {
  assert.deepEqual(E.cleanText("MAX <Zoo>\t_a_").clean, "MAx zoo a");
  assert.deepEqual(E.cleanText("MAX <Zoo>\t_a_", "XZ<>_").clean, "MAX <Zoo> _a_");
  assert.deepEqual(E.cleanText("Quiz").clean, "quiz");
  assert.deepEqual(E.cleanText("Quiz", "Q").clean, "Quiz");
  assert.deepEqual([...E.cleanText("a{b}", "{").dropped], ["}"]);
});

test("align and denoise match model.py", () => {
  const a = FIX.arrays; // fixtures keep 8 significant digits
  assert.ok(maxDiff(E.align(Float64Array.from(a.align_in)), a.align_out) < 1e-6);
  assert.ok(maxDiff(E.denoise(Float64Array.from(a.denoise_in)), a.denoise_out) < 1e-6);
});

test("teacher-forced MDN params and attention match model.py (both kernels)", t => {
  for (const m of [model, plain]) {
    for (const run of FIX.teacher) {
      const r = teacherForced(m, run);
      let dg = 0, dphi = 0;
      for (let s = 0; s < run.g.length; s++) {
        dg = Math.max(dg, maxDiff(r.g[s], run.g[s]));
        dphi = Math.max(dphi, maxDiff(r.phi[s], run.phi[s]));
      }
      t.diagnostic(`${m.simd ? "simd" : "js"} "${run.text.trim()}": max |dg| ${dg.toExponential(1)}, max |dphi| ${dphi.toExponential(1)}`);
      assert.ok(dg < 1e-3 && dphi < 1e-3);
    }
  }
});

test("state after priming on styles 9 and 0 matches model.py", t => {
  for (const p of FIX.primed) {
    const h = hand(+p.style), g = Float32Array.from(model.mdn(h.state.h3));
    const dg = maxDiff(g, p.g), dh = maxDiff(h.state.h3, p.h3), dk = maxDiff(h.state.kappa, p.kappa);
    t.diagnostic(`style ${p.style} after ${p.steps} steps: max |dg| ${dg.toExponential(1)} (reference f32 vs f64: ${p.g_f32_vs_f64.toExponential(1)}), ` +
      `|dh3| ${dh.toExponential(1)}, |dkappa| ${dk.toExponential(1)}`);
    // Teacher-forced priming is not chaotic: float32 rounding alone moves the reference's own g by g_f32_vs_f64
    // (~1e-5) over the whole primer. Different f32 summation order (BLAS vs our kernel) is noise of the same
    // kind, so 10x that spread, floored at 1e-4, separates rounding from a real porting bug (those show up at >1e-2).
    assert.ok(dg < Math.max(1e-4, 10 * p.g_f32_vs_f64), `g ${dg}`);
    assert.ok(dh < Math.max(1e-4, 10 * p.h3_f32_vs_f64), `h3 ${dh}`);
    assert.ok(dk < 1e-3, `kappa ${dk}`); // kappa sums ~775 increments and reaches ~30, so it carries absolute f32 error
    assert.ok(Math.abs(h.xh - p.xh) < 1e-4 && Math.abs(h.startY - p.start_y) < 1e-4);
  }
});

test("x-height and start of every preset match model.py", () => {
  presets.forEach((p, i) => {
    const ref = FIX.styles[p.name];
    assert.ok(Math.abs(hand(i).xh - ref.xh) < 1e-4 && Math.abs(hand(i).startY - ref.start_y) < 1e-4, `preset ${p.name}`);
  });
});

test("SIMD and pure-JS kernels give identical results", { skip: !model.simd && "WebAssembly SIMD unavailable" }, () => {
  const run = FIX.teacher[0], a = teacherForced(model, run), b = teacherForced(plain, run);
  assert.deepEqual(a.g, b.g);
  assert.deepEqual(a.phi, b.phi);
  const slow = new E.Hand(plain, presets[9]);
  assert.deepEqual(slow.word("quick", 3), hand(9).word("quick", 3));
});

test("words written together (batched steps, mixed styles, joining mid-run) come out exactly as written alone", () => {
  const W = ["hello", "quick", "", "minimum", "Tuesday,", "the", "plotter", "a", "handwriting."];
  const h = i => hand(i % 2 ? 0 : 9), alone = W.map((w, i) => h(i).word(w, 100 + i, 0.75));
  assert.deepEqual(E.runWords(model, W.map((w, i) => h(i).wordSteps(w, 100 + i, 0.75))), alone);
  const runner = E.wordRunner(model), got = [], add = i => runner.add(h(i).wordSteps(W[i], 100 + i, 0.75), ink => { got[i] = ink; });
  for (let i = 0; i < 4; i++) add(i);
  for (let k = 0; k < 30; k++) runner.step(); // like a worker that gets its next words while writing
  for (let i = 4; i < W.length; i++) add(i);
  while (runner.step());
  assert.deepEqual(got, alone);
  const failed = [];
  runner.add((function* () { yield* h(0).wordSteps("ok", 1); throw new Error("boom"); })(), () => {}, e => failed.push(e.message));
  runner.add(h(0).wordSteps("fine", 2), ink => failed.push(ink.length > 0));
  while (runner.step());
  assert.deepEqual(failed.sort(), ["boom", true].sort(), "one word failing doesn't stop the others");
});

test("word() is deterministic per (word, seed, bias)", () => {
  const h = hand(9);
  assert.deepEqual(h.word("hello", 42), h.word("hello", 42));
  assert.deepEqual(h.word("hello", 42, 0.5), h.word("hello", 42, 0.5));
  assert.notDeepEqual(h.word("hello", 42), h.word("hello", 43));
  assert.notDeepEqual(h.word("hello", 42), h.word("hello", 42, 0.5));
});

test("accents: the plain word written once more, with the mark over (or for ç under) its letter", () => {
  assert.equal(E.cleanText("Ça été", E.ACCENTED).clean, "Ça été");
  assert.equal(E.cleanText("ça été").clean, "ca ete", "without asking for them, accents still go (as model.py does)");
  const top = st => Math.max(...st.map(p => p[1])), low = st => Math.min(...st.map(p => p[1]));
  const midX = st => st.reduce((a, p) => a + p[0], 0) / st.length, width = ink => Math.max(...ink.flat().map(p => p[0]));
  for (const s of [9, 3, 0]) for (let seed = 1; seed <= 4; seed++) {
    const h = hand(s), plain = h.word("cafe", seed), acc = h.word("café", seed), where = `preset ${s} seed ${seed}`;
    assert.deepEqual(acc.slice(0, plain.length), plain, `${where}: same letters`);
    assert.equal(acc.length, plain.length + 1, `${where}: one stroke more`);
    const mark = acc.at(-1);
    assert.ok(low(mark) > 0.9 && top(mark) < 2.2, `${where}: acute sits above the x-height`);
    assert.ok(midX(mark) > 0.5 * width(plain), `${where}: over the end of the word, not its start`);
    const c = h.word("ça", seed).at(-1);
    assert.ok(top(c) < 0.3 && low(c) < -0.15 && midX(c) < 0.6 * width(h.word("ca", seed)), `${where}: cedilla hangs under the c`);
    const dot = h.word("lit", seed), hat = h.word("lît", seed);
    assert.equal(hat.length, dot.length, `${where}: î loses its dot for the circumflex`);
    assert.deepEqual(h.word("été", seed), h.word("été", seed), `${where}: deterministic`);
    assert.ok(h.word("été", seed).flat().every(p => Number.isFinite(p[0]) && Number.isFinite(p[1]) && p[0] >= 0), `${where}: sane points`);
  }
});

test("i and j dots: every one there, over the word, not off past its end (styles 2 and 11 put them there or left them out)", () => {
  const speck = st => { const xs = st.map(p => p[0]), ys = st.map(p => p[1]);
    return st.length <= 30 && Math.min(...ys) >= 0.95 && Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) <= 0.4; };
  for (const s of [2, 11, 9]) for (let seed = 1; seed <= 3; seed++) for (const w of ["jour", "bien", "Gilles", "winter"]) {
    const ink = hand(s).word(w, seed, 1.75), where = `preset ${s} seed ${seed} ${w}`;
    const dots = ink.filter(speck), end = Math.max(...ink.filter(st => !speck(st)).flat().map(p => p[0]));
    assert.ok(dots.length >= 1, `${where}: dotted`);
    assert.ok(dots.every(st => st.every(p => p[0] < end)), `${where}: no dot past the word's end`);
  }
});

test("the point of a ! or ?: on the line (not dropped below it), under the end of its bar", () => {
  const ext = st => Math.max(Math.max(...st.map(p => p[0])) - Math.min(...st.map(p => p[0])), Math.max(...st.map(p => p[1])) - Math.min(...st.map(p => p[1])));
  const tall = st => Math.max(...st.map(p => p[1])) - Math.min(...st.map(p => p[1])) >= 0.5;
  let seated = 0;
  for (const s of [0, 2, 5, 9, 11]) for (let seed = 1; seed <= 3; seed++) for (const w of ["there!", "what?", "Oui!", "!!"]) {
    const ink = hand(s).word(w, seed, 1.75), dot = ink.at(-1), where = `preset ${s} seed ${seed} ${w}`;
    const bar = ink.findLast(tall), end = bar.reduce((a, p) => (p[1] < a[1] ? p : a));
    if (end[1] < 0.2 && ext(dot) > 0.3) continue; // a ? or ! joined to the word down to the line: left as written
    seated++;
    assert.ok(ext(dot) <= 0.3, `${where}: ends with its point`);
    const lo = Math.min(...dot.map(p => p[1])), hi = Math.max(...dot.map(p => p[1]));
    assert.ok(lo > -0.05 && hi < 0.4, `${where}: point on the line (${lo.toFixed(2)}..${hi.toFixed(2)})`);
    const x = dot.reduce((a, p) => a + p[0], 0) / dot.length;
    assert.ok(Math.abs(x - end[0]) < 0.45 && end[1] - hi > 0.05, `${where}: under its bar, apart from it`);
  }
  assert.ok(seated >= 50, `${seated} of 60 seated`);
});

test("word() output is sane for all 13 presets and as wide as model.py writes", t => {
  const js = [], py = FIX.words.flatMap(w => w.py_width_per_char).sort((a, b) => a - b);
  FIX.words.forEach(({ style, word }, seed) => {
    const ink = hand(presets.findIndex(p => p.name === style)).word(word, seed), where = `preset ${style} "${word}" seed ${seed}`;
    assert.ok(Array.isArray(ink) && ink.length > 0, `${where}: no strokes`);
    const pts = ink.flat();
    assert.ok(ink.every(s => s.length > 0) && pts.every(q => Number.isFinite(q[0]) && Number.isFinite(q[1])), `${where}: bad points`);
    assert.equal(Math.min(...pts.map(q => q[0])), 0, `${where}: x must start at 0`);
    assert.ok(pts.every(q => q[1] > -4 && q[1] < 5), `${where}: y out of range`);
    assert.ok(ink.length === 1 || extent(ink[0]) >= 0.15, `${where}: leading speck`);
    // Units are Hand's percentile x-height, so letters run wider than a nominal 0.3..1.2: model.py itself writes
    // 0.5..2.8 x-heights per char on these presets (median ~1.3). 0.3 is word()'s own "letters were dropped" floor.
    const w = Math.max(...pts.map(q => q[0])) / word.length;
    js.push(w);
    assert.ok(w >= 0.3 && w <= 3, `${where}: ${w.toFixed(2)} x-heights per char`);
  });
  js.sort((a, b) => a - b);
  const med = a => a[a.length >> 1], q = a => `min ${a[0].toFixed(2)} median ${med(a).toFixed(2)} max ${a.at(-1).toFixed(2)}`;
  t.diagnostic(`width per char over ${js.length} words: js ${q(js)}; model.py ${q(py)}`);
  assert.ok(Math.abs(med(js) / med(py) - 1) < 0.15, "median width drifted from model.py");
});

test("benchmark", t => {
  const stepMs = m => {
    const idx = E.encode("hello world "), st = m.zeroState(), x = new Float32Array([0.5, -0.2, 0]), n = 300;
    for (let i = 0; i < 50; i++) m.step(x, st, idx);
    const t0 = performance.now();
    for (let i = 0; i < n; i++) m.step(x, st, idx);
    return (performance.now() - t0) / n;
  };
  t.diagnostic(`ms per model step: ${model.simd ? `SIMD ${stepMs(model).toFixed(2)}, ` : ""}pure JS ${stepMs(plain).toFixed(2)}`);
  const h = hand(9), words = ["hello", "quick", "minimum", "Tuesday,", "the", "plotter"], t0 = performance.now();
  words.forEach((w, i) => h.word(w, i));
  t.diagnostic(`seconds per word (${model.simd ? "SIMD" : "pure JS"}, ${words.length} words): ${((performance.now() - t0) / 1000 / words.length).toFixed(2)}`);
});
