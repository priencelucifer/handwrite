/* Handwriting engine: Graves RNN handwriting synthesis, a port of ../model.py.
 * Classic script, no dependencies: <script src> (global HWEngine), importScripts in a Worker, or require() in Node.
 * Weights: sjvasquez/handwriting-synthesis (IAM-OnDB) as the f16 KGM1 blob from tibordp/kurvengefahr (GPL-2.0).
 *
 * With weights.js and styles.js loaded:
 *   const model = HWEngine.loadModel(HWEngine.b64ToBytes(HW_WEIGHTS_B64));
 *   const hand = new HWEngine.Hand(model, HWEngine.decodePreset(HW_PRESETS[9]));
 *   const strokes = hand.word(HWEngine.cleanText("hello").clean, seed); */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.HWEngine = Object.assign(factory(), { source: String(factory) }); // source: to start Web Workers from file://
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const ALPHABET = "\x00 !\"#'(),-.0123456789:;?ABCDEFGHIJKLMNOPRSTUVWYabcdefghijklmnopqrstuvwxyz";
  const IDX = new Map(Array.from(ALPHABET, (c, i) => [c, i]));
  const MAX_STROKE_LEN = 1200;
  const MAX_BATCH = 4;   // words written at once (stepMany): 4 already gets most of the gain with 6 workers
  const BLOCK_ROWS = 32; // weight rows per block in stepMany: 32 x 1600 floats = 200 KB, stays in cache while every word uses it

  // Word-sampling knobs from kurvengefahr model.rs, in model units of style 9 (its calibration style),
  // scaled to each style's own x-height (see Hand.k).
  const CALIBRATION_XH = 9.85;
  const TRAIL_MAX_STEPS = 48; // keep sampling this long after the word ends, for t-bars and i-dots
  const TRAIL_MARGIN_LEFT = 6.0, TRAIL_MARGIN_RIGHT = 12.0, TRAIL_MARGIN_Y = 7.0;
  const TRAIL_BAR_SPAN = 4.5, TRAIL_BAR_OVERLAP = 2.0, TRAIL_DOT_OVERLAP = 4.0;
  const TRAIL_MIN_Y = 0.3; // in x-heights above baseline: t-bars and i-dots ride high, a next word's start doesn't
  const TRAIL_PUNCT_SIZE = 0.7; // in x-heights: a final '.' or ',' is a small mark just right of the word
  const WORD_ATTEMPTS = 4;
  const MIN_REL_DWELL = 0.45;
  const FOLLOW_ON = "the";     // filler written after each word so the model finishes it naturally (then cut off)
  const FOLLOW_GAP = 0.6;      // x-heights right of the word where a new stroke counts as the filler starting
  const FOLLOW_ATTEMPTS = 6; // resample a word if attention skipped one of its letters

  // Characters the model never saw, mapped to ones it did (from kurvengefahr compose.rs).
  const SUBST = new Map([["Q", "q"], ["X", "x"], ["Z", "z"], ["‘", "'"], ["’", "'"], ["`", "'"],
    ["“", '"'], ["”", '"'], ["–", "-"], ["—", "-"], ["…", "..."],
    ["œ", "oe"], ["Œ", "Oe"], ["æ", "ae"], ["Æ", "Ae"], // ligatures: written as their two letters
    [" ", " "]]);
  for (const [plain, accented] of Object.entries({ a: "áàâäãå", e: "éèêë", i: "íìîï", o: "óòôöõ", u: "úùûü", n: "ñ", c: "ç" }))
    for (const ch of accented) SUBST.set(ch, plain);

  // Accented letters Hand.word can write: the model writes the plain letter and the accent is added as a pen stroke of
  // its own (addMarks). cleanText still turns them into plain letters unless they are asked for in keep (ACCENTED).
  const MARK_OF = { "́": "acute", "̀": "grave", "̂": "circ", "̈": "dots", "̃": "tilde", "̊": "ring", "̧": "cedilla" };
  const ACCENT = new Map(); // "é" -> ["e", "acute"]
  for (let cp = 0xC0; cp <= 0x17F; cp++) {
    const ch = String.fromCharCode(cp), d = ch.normalize("NFD"), base = d.length === 2 && (SUBST.get(d[0]) ?? d[0]);
    if (base && MARK_OF[d[1]] && IDX.has(base)) ACCENT.set(ch, [base, MARK_OF[d[1]]]);
  }
  const ACCENTED = [...ACCENT.keys()].join("");

  /** Map text into the model alphabet. keep: extra characters to let through as they are, such as layout marks the
   *  caller strips before writing ("_*") or symbols it draws itself. Returns {clean, dropped: Set of characters that were removed}. */
  function cleanText(text, keep = "") {
    let clean = "";
    const dropped = new Set();
    for (const ch of text) {
      const c = keep.includes(ch) ? ch : /\s/.test(ch) && ch !== "\n" ? " " : SUBST.get(ch) ?? ch; // tabs etc. still separate words
      if (c === "\n" || (c.length === 1 && keep.includes(c)) || Array.from(c).every(x => IDX.has(x) && x !== "\x00")) clean += c;
      else dropped.add(c);
    }
    return { clean, dropped };
  }

  /** Clean text -> alphabet indices plus the NUL terminator (model.py one_hot, kept as indices). */
  function encode(text) {
    const idx = new Uint8Array(text.length + 1);
    for (let i = 0; i < text.length; i++) {
      const v = IDX.get(text[i]);
      if (v === undefined || v === 0) throw new Error(`character ${JSON.stringify(text[i])} is not in the model alphabet; run cleanText first`);
      idx[i] = v;
    }
    return idx;
  }

  // ---- stroke preprocessing (sjvasquez drawing.py). Coords are flat Float64Arrays of [x, y, eos] rows. ----

  /** Remove global slant/offset with a least-squares line fit y = offset + slope * x. */
  function align(c) {
    const n = c.length / 3;
    let mx = 0, my = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < n; i++) { mx += c[3 * i]; my += c[3 * i + 1]; }
    mx /= n; my /= n;
    for (let i = 0; i < n; i++) { const dx = c[3 * i] - mx; sxx += dx * dx; sxy += dx * (c[3 * i + 1] - my); }
    let slope = sxy / sxx, offset = my - slope * mx;
    if (!(sxx > 0)) { const x0 = c[0]; slope = my * x0 / (1 + x0 * x0); offset = my / (1 + x0 * x0); } // lstsq's min-norm answer when every x is equal
    const t = Math.atan(slope), cos = Math.cos(t), sin = Math.sin(t), out = new Float64Array(c);
    for (let i = 0; i < n; i++) {
      const x = c[3 * i], y = c[3 * i + 1];
      out[3 * i] = x * cos + y * sin - offset;
      out[3 * i + 1] = -x * sin + y * cos - offset;
    }
    return out;
  }

  const SAVGOL_7_3 = [-2, 3, 6, 7, 6, 3, -2].map(v => v / 21); // == scipy savgol_filter(x, 7, 3, mode='nearest')

  /** Savitzky-Golay smoothing per stroke; eos=1 marks each stroke's last point. */
  function denoise(c) {
    const n = c.length / 3, out = new Float64Array(c);
    for (let s = 0; s < n;) {
      let e = s;
      while (e < n - 1 && c[3 * e + 2] !== 1) e++;
      for (let i = s; i <= e; i++) {
        let vx = 0, vy = 0;
        for (let j = 0; j < 7; j++) {
          const p = 3 * Math.min(Math.max(i + j - 3, s), e); // edge padding
          vx += c[p] * SAVGOL_7_3[j];
          vy += c[p + 1] * SAVGOL_7_3[j];
        }
        out[3 * i] = vx;
        out[3 * i + 1] = vy;
      }
      s = e + 1;
    }
    return out;
  }

  function coordsToOffsets(c) {
    const out = new Float64Array(c.length);
    out[2] = 1;
    for (let i = 3; i < c.length; i += 3) {
      out[i] = c[i] - c[i - 3];
      out[i + 1] = c[i + 1] - c[i - 2];
      out[i + 2] = c[i + 2];
    }
    return out;
  }

  /** A new handwriting from an existing primer: slant (degrees, + leans right) and width factor. The model copies
   *  the primer's geometry, so a slanted/wider sample gives a slanted/wider hand. Returns new [dx, dy, eos] rows. */
  function transformPrimer(strokes, slantDeg = 0, width = 1) {
    if (!slantDeg && width === 1) return Float32Array.from(strokes);
    const T = strokes.length / 3, k = Math.tan(slantDeg * Math.PI / 180), out = new Float32Array(strokes.length);
    let x = 0, y = 0, px = 0, py = 0;
    const steps = [];
    for (let t = 0; t < T; t++) {
      x += strokes[3 * t]; y += strokes[3 * t + 1];
      const nx = (x + k * y) * width;
      if (t) steps.push(Math.hypot(nx - px, y - py));
      out[3 * t] = t ? nx - px : 0; out[3 * t + 1] = t ? y - py : 0; out[3 * t + 2] = strokes[3 * t + 2];
      px = nx; py = y;
    }
    steps.sort((a, b) => a - b);
    const med = steps.length ? steps[steps.length >> 1] : 1; // back to median step 1, as the training data was
    for (let t = 0; t < T; t++) { out[3 * t] /= med; out[3 * t + 1] /= med; }
    return out;
  }

  // ---- WebAssembly SIMD kernel: out[0..cols) += x[0..rows) @ K[rows, cols] (row-major, cols % 4 == 0) ----
  const SIMD_KERNEL = (() => {
    const uleb = n => { const b = []; do { let c = n & 127; n >>>= 7; if (n) c |= 128; b.push(c); } while (n); return b; };
    const sleb = n => { const b = []; for (;;) { const c = n & 127; n >>= 7; if ((n === 0 && !(c & 64)) || (n === -1 && (c & 64))) { b.push(c); return b; } b.push(c | 128); } };
    const sec = (id, body) => [id, ...uleb(body.length), ...body];
    const vec = items => [...uleb(items.length), ...items.flat()];
    const str = s => [...uleb(s.length), ...Array.from(s, c => c.charCodeAt(0))];
    const I32 = 0x7f, V128 = 0x7b;
    const lg = n => [0x20, n], ls = n => [0x21, n], i32c = n => [0x41, ...sleb(n)];
    const SIMD = (op, ...imm) => [0xfd, ...uleb(op), ...imm];
    // params: 0 x, 1 k, 2 rows, 3 cols, 4 out (byte addresses) ; locals: 5 i, 6 j, 7 kp, 8 op, 9 xi (v128)
    const code = [
      ...lg(1), ...ls(7),                                  // kp = k
      0x02, 0x40, 0x03, 0x40,                              // block loop (rows)
      ...lg(5), ...lg(2), 0x4f, 0x0d, 1,                   //   if i >= rows break
      ...lg(0), ...lg(5), ...i32c(2), 0x74, 0x6a,          //   x + i*4
      0x2a, 2, 0, ...SIMD(0x13), ...ls(9),                 //   xi = splat(f32.load)
      ...i32c(0), ...ls(6), ...lg(4), ...ls(8),            //   j = 0; op = out
      0x02, 0x40, 0x03, 0x40,                              //   block loop (cols)
      ...lg(6), ...lg(3), 0x4f, 0x0d, 1,                   //     if j >= cols break
      ...lg(8),                                            //     store address
      ...lg(8), ...SIMD(0x00, 4, 0),                       //     v128.load(op)
      ...lg(7), ...SIMD(0x00, 4, 0), ...lg(9), ...SIMD(0xe6), //   f32x4.mul(load(kp), xi)
      ...SIMD(0xe4), ...SIMD(0x0b, 4, 0),                  //     f32x4.add; v128.store
      ...lg(8), ...i32c(16), 0x6a, ...ls(8),
      ...lg(7), ...i32c(16), 0x6a, ...ls(7),
      ...lg(6), ...i32c(4), 0x6a, ...ls(6),
      0x0c, 0, 0x0b, 0x0b,                                 //   br loop; end; end
      ...lg(5), ...i32c(1), 0x6a, ...ls(5),                //   i++
      0x0c, 0, 0x0b, 0x0b,                                 // br loop; end; end
      0x0b];
    const func = [2, 4, I32, 1, V128, ...code];
    return new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0,
      ...sec(1, vec([[0x60, ...vec([[I32], [I32], [I32], [I32], [I32]]), 0]])), // type (i32 x5) -> ()
      ...sec(2, vec([[...str("env"), ...str("memory"), 2, 0, 1]])),          // import memory, min 1 page
      ...sec(3, vec([[0]])),
      ...sec(7, vec([[...str("matvec"), 0, 0]])),
      ...sec(10, vec([[...uleb(func.length), ...func]]))]);
  })();
  const simdSupported = typeof WebAssembly === "object" && WebAssembly.validate(SIMD_KERNEL);

  const prod = new Float32Array(1);
  /** Pure-JS twin of the SIMD kernel on heap F (float indices). Rounding each product to f32 makes it
   *  bit-identical to f32x4 mul+add. It rounds by storing to `prod`, not Math.fround: V8's Maglev tier
   *  does not inline fround, and callers it compiles ran this loop 10x slower. */
  function matvecJS(F, x, k, rows, cols, out) {
    for (let i = 0; i < rows; i++) {
      const xi = F[x + i], p = k + i * cols;
      for (let j = 0; j < cols; j++) { prod[0] = xi * F[p + j]; F[out + j] += prod[0]; }
    }
  }

  const sigmoid = v => 1 / (1 + Math.exp(-v));
  const softplus = v => Math.log1p(Math.exp(-Math.abs(v))) + Math.max(v, 0);

  function f16Table() {
    const t = new Float32Array(65536);
    for (let h = 0; h < 65536; h++) {
      const e = (h >> 10) & 31, m = h & 1023, s = h & 0x8000 ? -1 : 1;
      t[h] = s * (e === 0 ? m * 2 ** -24 : e === 31 ? (m ? NaN : Infinity) : (1 + m / 1024) * 2 ** (e - 15));
    }
    return t;
  }

  class Model {
    /** blob: ArrayBuffer or typed array holding model.f16.bin; useSimd: false forces the pure-JS path. */
    constructor(blob, useSimd = true) {
      const bytes = blob instanceof ArrayBuffer ? new Uint8Array(blob) : new Uint8Array(blob.buffer, blob.byteOffset, blob.byteLength);
      const head = new DataView(bytes.buffer, bytes.byteOffset, Math.min(bytes.length, 24));
      if (bytes.length < 24 || String.fromCharCode(...bytes.subarray(0, 4)) !== "KGM1") throw new Error("bad weight file");
      const [A, H, K, M] = [8, 12, 16, 20].map(o => head.getUint32(o, true));
      if (A !== ALPHABET.length) throw new Error("weight file alphabet does not match");
      const I1 = A + 3 + H, I2 = 3 + H + A + H, G = 4 * H, U = 6 * M + 1;
      // Blob order first (k1 .. gb), then scratch: x = matvec input, att = attention head, g = MDN head, and per batch
      // slot (stepMany): xs = LSTM input, zs = LSTM gates, gs = MDN head. I2 and G are multiples of 4, so slots stay aligned.
      const UP = Math.ceil(U / 4) * 4;
      const sizes = { k1: I1 * G, b1: G, aw: I1 * 3 * K, ab: 3 * K, k2: I2 * G, b2: G, k3: I2 * G, b3: G, gw: H * U, gb: U,
        x: I2, att: 3 * K, g: U, xs: MAX_BATCH * I2, zs: MAX_BATCH * G, gs: MAX_BATCH * UP };
      const o = {};
      let total = 0;
      for (const [name, n] of Object.entries(sizes)) { o[name] = total; total += Math.ceil(n / 4) * 4; } // 16-byte aligned for v128
      const nWeights = Object.keys(sizes).slice(0, 10).reduce((s, name) => s + sizes[name], 0);
      if (bytes.length !== 24 + 2 * nWeights) throw new Error("bad weight file size");

      this.simd = useSimd && simdSupported;
      if (this.simd) {
        const memory = new WebAssembly.Memory({ initial: Math.ceil(total * 4 / 65536) });
        const { matvec } = new WebAssembly.Instance(new WebAssembly.Module(SIMD_KERNEL), { env: { memory } }).exports;
        this.F = new Float32Array(memory.buffer, 0, total);
        this.matvec = (x, k, rows, out) => matvec(x * 4, k * 4, rows, G, out * 4);
      } else {
        this.F = new Float32Array(total);
        this.matvec = (x, k, rows, out) => matvecJS(this.F, x, k, rows, G, out);
      }

      const f16 = new Uint16Array(bytes.slice(24).buffer), table = f16Table();
      let pos = 0;
      for (const name of Object.keys(sizes).slice(0, 10))
        for (let i = 0, d = o[name]; i < sizes[name]; i++) this.F[d + i] = table[f16[pos++]];

      Object.assign(this, { A, H, K, M, o, I1, I2 });
      this.gView = this.F.subarray(o.g, o.g + U);
      this.gViews = Array.from({ length: MAX_BATCH }, (_, b) => this.F.subarray(o.gs + b * UP, o.gs + b * UP + U));
      this.alpha = new Float64Array(K);
      this.beta = new Float64Array(K);
      this.pis = new Float64Array(M);
    }

    zeroState() {
      const { H, K, A } = this, z = n => new Float32Array(n);
      return { h1: z(H), c1: z(H), h2: z(H), c2: z(H), h3: z(H), c3: z(H), kappa: z(K), w: z(A) };
    }

    /** One LSTM layer for every item in the batch; input b sits at slot xs[b]. Each block of weight rows is read once
     *  for all items. Rows still add up in order, so each item gets bit for bit what it would get alone. */
    lstm(rows, k, b, items, hKey, cKey) {
      const { F, H, I2 } = this, o = this.o, G = 4 * H, n = items.length;
      F.fill(0, o.zs, o.zs + n * G);
      for (let r = 0; r < rows; r += BLOCK_ROWS)
        for (let i = 0; i < n; i++) this.matvec(o.xs + i * I2 + r, k + r * G, Math.min(BLOCK_ROWS, rows - r), o.zs + i * G);
      for (let i = 0; i < n; i++) {
        const h = items[i][1][hKey], c = items[i][1][cKey], z = o.zs + i * G;
        for (let j = 0; j < H; j++) {
          const zi = F[z + j] + F[b + j], zg = F[z + H + j] + F[b + H + j];
          const zf = F[z + 2 * H + j] + F[b + 2 * H + j], zo = F[z + 3 * H + j] + F[b + 3 * H + j];
          c[j] = sigmoid(zf + 1) * c[j] + sigmoid(zi) * Math.tanh(zg); // forget_bias 1.0
          h[j] = sigmoid(zo) * Math.tanh(c[j]);
        }
      }
    }

    /** MDN parameters for top-layer output h3. Returns a view that the next mdn()/step() overwrites
     *  (slot = a stepMany batch slot: its own view, overwritten only by the next stepMany). */
    mdn(h3, slot = -1) {
      const { F, H } = this, o = this.o, out = slot < 0 ? this.gView : this.gViews[slot], g = out.byteOffset / 4, n = out.length;
      F.set(h3, o.x);
      F.fill(0, g, g + n);
      matvecJS(F, o.x, o.gw, H, n, g);
      for (let j = 0; j < n; j++) F[g + j] += F[o.gb + j];
      return out;
    }

    /** One timestep. x = [dx, dy, eos]; st is updated in place; idx = encode(text).
     *  Returns {g: MDN params (view, overwritten by the next step), phi: attention weights over idx (Float32Array)}. */
    step(x, st, idx) { return this.stepMany([[x, st, idx]])[0]; }

    /** One timestep for each of up to MAX_BATCH items [x, st, idx] (different texts and states, even different
     *  styles): bit for bit what step() gives each one, but the LSTM weights stream from memory once for all of them.
     *  Several workers each streaming their own 14 MB of weights make memory, not arithmetic, the bottleneck. */
    stepMany(items) {
      const { F, A, H, K, I2, alpha, beta } = this, o = this.o, n = items.length, out = [];
      if (!(n >= 1 && n <= MAX_BATCH)) throw new Error(`batch of ${n} steps`);
      for (let i = 0; i < n; i++) {
        const [x, st] = items[i], X = o.xs + i * I2;
        F.set(st.w, X); F[X + A] = x[0]; F[X + A + 1] = x[1]; F[X + A + 2] = x[2]; F.set(st.h1, X + A + 3);
      }
      this.lstm(this.I1, o.k1, o.b1, items, "h1", "c1");

      for (let i = 0; i < n; i++) {
        const [x, st, idx] = items[i], X = o.xs + i * I2, U = idx.length;
        F.set(st.h1, X + A + 3); // attention reads [w, x, new h1]
        F.fill(0, o.att, o.att + 3 * K);
        matvecJS(F, X, o.aw, this.I1, 3 * K, o.att);
        for (let k = 0; k < K; k++) {
          alpha[k] = softplus(F[o.att + k] + F[o.ab + k]);
          beta[k] = Math.max(softplus(F[o.att + K + k] + F[o.ab + K + k]), 0.01);
          st.kappa[k] += softplus(F[o.att + 2 * K + k] + F[o.ab + 2 * K + k]) / 25;
        }
        const phi = new Float32Array(U);
        for (let u = 0; u < U; u++) {
          let s = 0;
          for (let k = 0; k < K; k++) { const d = st.kappa[k] - u; s += alpha[k] * Math.exp(-(d * d) / beta[k]); }
          phi[u] = s;
        }
        st.w.fill(0);
        for (let u = 0; u < U; u++) st.w[idx[u]] += phi[u];
        F[X] = x[0]; F[X + 1] = x[1]; F[X + 2] = x[2]; F.set(st.h1, X + 3); F.set(st.w, X + 3 + H); F.set(st.h2, X + 3 + H + A);
        out.push({ g: null, phi });
      }
      this.lstm(I2, o.k2, o.b2, items, "h2", "c2");
      for (let i = 0; i < n; i++) { const st = items[i][1], X = o.xs + i * I2; F.set(st.h2, X + 3); F.set(st.h3, X + 3 + H + A); }
      this.lstm(I2, o.k3, o.b3, items, "h3", "c3");
      for (let i = 0; i < n; i++) out[i].g = this.mdn(items[i][1].h3, i);
      return out;
    }

    /** Sample one [dx, dy, pen_up] like sjvasquez rnn_cell, incl. its <1% mixture cut-off. sbias: how much the bias
     *  narrows each step's spread (as bias by default); pbias: how much it favours the likeliest stroke (likewise). Less
     *  of either keeps a neat hand's letters from coming out alike. */
    sample(g, bias, rng, sbias = bias, pbias = bias) {
      const M = this.M, pis = this.pis;
      let max = -Infinity, sum = 0;
      for (let i = 0; i < M; i++) { pis[i] = g[i] * (1 + pbias); if (pis[i] > max) max = pis[i]; }
      for (let i = 0; i < M; i++) { pis[i] = Math.exp(pis[i] - max); sum += pis[i]; }
      for (let i = 0; i < M; i++) { pis[i] /= sum; if (pis[i] < 0.01) pis[i] = 0; }
      const k = rng.choice(pis);
      const s1 = Math.max(Math.exp(g[M + k] - sbias), 1e-4), s2 = Math.max(Math.exp(g[2 * M + k] - sbias), 1e-4);
      const rho = Math.min(Math.max(Math.tanh(g[3 * M + k]), -1 + 1e-8), 1 - 1e-8);
      const z1 = rng.normal(), z2 = rng.normal();
      const e = sigmoid(g[6 * M]);
      return new Float32Array([g[4 * M + k] + s1 * z1, g[5 * M + k] + s2 * (rho * z1 + Math.sqrt(1 - rho * rho) * z2),
        e >= 0.01 && rng.random() < e ? 1 : 0]);
    }
  }

  /** Synchronous; awaiting the result also works. opts.simd = false forces the pure-JS kernel. */
  function loadModel(blob, opts = {}) {
    return new Model(blob, opts.simd !== false);
  }

  /** Deterministic RNG: mulberry32 + Box-Muller. */
  function makeRng(seed) {
    let a = seed | 0, spare = null;
    const random = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
      random,
      normal() {
        if (spare !== null) { const z = spare; spare = null; return z; }
        const r = Math.sqrt(-2 * Math.log(1 - random())), t = 2 * Math.PI * random();
        spare = r * Math.sin(t);
        return r * Math.cos(t);
      },
      /** Index drawn with probability proportional to weights p. */
      choice(p) {
        let total = 0, acc = 0;
        for (let i = 0; i < p.length; i++) total += p[i];
        const u = random() * total;
        for (let i = 0; i < p.length; i++) { acc += p[i]; if (u < acc) return i; }
        for (let i = p.length - 1; i >= 0; i--) if (p[i] > 0) return i;
        throw new Error("choice: no positive weight");
      },
    };
  }

  /** [xmin, xmax, ymin, ymax] of trajectory points from..to (flat [x, y, pen] rows). */
  function bbox(traj, from, to) {
    const b = [Infinity, -Infinity, Infinity, -Infinity];
    for (let i = from; i < to; i++) {
      const x = traj[3 * i], y = traj[3 * i + 1];
      if (x < b[0]) b[0] = x; if (x > b[1]) b[1] = x;
      if (y < b[2]) b[2] = y; if (y > b[3]) b[3] = y;
    }
    return b;
  }

  function percentile(sorted, q) { // numpy's default 'linear' method
    const pos = q / 100 * (sorted.length - 1), lo = Math.floor(pos), hi = Math.min(lo + 1, sorted.length - 1);
    const t = pos - lo, a = sorted[lo], d = sorted[hi] - a;
    return t >= 0.5 ? sorted[hi] - d * (1 - t) : a + d * t;
  }

  /** One handwriting style: the model primed on a sample line, writing word by word. */
  // Accent shapes in x-height units: u right, v up from where the mark sits, each one or two pen strokes in the order a
  // hand writes them (an acute down to the left, a grave down to the right). A cedilla hangs from the baseline.
  // (sized to stay clear marks at a pen's width on small writing: a third of a letter's height, or more)
  const MARK_SHAPES = {
    acute: [[[0.17, 0.42], [-0.14, 0]]],
    grave: [[[-0.16, 0.42], [0.14, 0]]],
    circ: [[[-0.26, 0], [0, 0.34], [0.26, 0]]],
    dots: [[[-0.17, 0.05], [-0.13, 0.03]], [[0.15, 0.05], [0.19, 0.03]]],
    tilde: [Array.from({ length: 9 }, (_, i) => [-0.29 + 0.0725 * i, 0.08 + 0.085 * Math.sin(Math.PI * i / 4)])],
    ring: [Array.from({ length: 11 }, (_, i) => [0.13 * Math.sin(2 * Math.PI * i / 10 + 0.4), 0.15 + 0.13 * Math.cos(2 * Math.PI * i / 10 + 0.4)])],
    cedilla: [[[0, 0.02], [0.03, -0.16], [0.16, -0.22], [0.14, -0.35], [-0.08, -0.4]]],
    dot: [[[-0.02, 0.02], [0.02, 0]]], // an i's or j's, where the model left it out
  };
  const MARK_CLEAR = 0.16; // x-heights an accent keeps from the letters' ink (a t's bar, an l): it goes up until it does
  const TAG_LAG = 3; // model steps the pen trails the attention by: a point belongs to the letter looked at 3 steps before

  /** Where a word's letters stand: from the letter the model was looking at as each point was written (tagged, per
   *  stroke). Measured upright, with the hand's slant taken out. */
  function letterPlaces(ink, tagged, n) {
    let lean = 0, len = 0, x0 = Infinity, x1 = -Infinity;
    for (const st of ink) for (let i = 0; i < st.length; i++) {
      x0 = Math.min(x0, st[i][0]); x1 = Math.max(x1, st[i][0]);
      if (!i) continue;
      const dx = st[i][0] - st[i - 1][0], dy = st[i][1] - st[i - 1][1], l = Math.hypot(dx, dy);
      if (Math.abs(dy) > 2 * Math.abs(dx)) { lean += dx / dy * l; len += l; }
    }
    const slant = len ? Math.min(Math.max(lean / len, -0.3), 0.45) : 0.15; // sideways lean per unit of height
    const pts = [], tags = [];
    ink.forEach((st, s) => st.forEach((p, j) => { pts.push(p); tags.push(tagged[s][j]); }));
    const upright = p => p[0] - slant * p[1];
    return {
      slant, upright,
      // the letter's middle: the median of its points, its first ones left out (mostly the join from the letter before).
      // (Checked against where the model puts its own i and j dots: within a third of a letter 96% of the time.) A cedilla
      // hangs from the middle of the c, between its back and the tip of its top arc (its curve's bottom is often the join
      // to the next letter). A letter the model gave no points to goes by its place in the word.
      mid(i, cedilla = false) {
        if (cedilla) {
          const up = pts.filter((_, j) => tags[j] === i).map(upright);
          if (up.length >= 3) return (Math.min(...up) + Math.max(...up)) / 2;
        }
        const late = pts.filter((_, j) => j >= TAG_LAG && tags[j - TAG_LAG] === i);
        const xs = late.slice(Math.floor(late.length * 0.3)).map(upright).sort((a, b) => a - b);
        return xs.length >= 3 ? xs[xs.length >> 1] : x0 + (x1 - x0) * (i + 0.5) / n;
      },
      top(i) { const ys = pts.filter((_, j) => tags[j] === i).map(p => p[1]); return ys.length ? Math.max(...ys) : null; },
    };
  }

  // a dot-sized mark above the x-height: an i's or j's dot (or an apostrophe, or a short t-bar)
  const isSpeck = st => { const xs = st.map(p => p[0]), ys = st.map(p => p[1]);
    return st.length <= 30 && Math.min(...ys) >= 0.95 && Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) <= 0.4; };
  const DOT_NEAR = 1; // x-heights: a speck this close to an i or j is taken as its dot (or as the mark of a letter near it)

  /** Some hands dot an i or j far off to the right of the word, or not at all. A speck well away from every letter that
   *  has one (i, j, t, f, an apostrophe) is moved over an undotted i or j; returns the ink and the letters still without
   *  a dot, for addMarks to dot. skip: letters that get an accent instead (their dot goes then). */
  function placeDots(ink, tagged, word, skip) {
    const need = [], owners = [];
    for (let i = 0; i < word.length; i++) {
      if ("ijtf'\"".includes(word[i])) owners.push(i);
      if ("ij".includes(word[i]) && !skip.has(i)) need.push(i);
    }
    if (!need.length || !ink.length) return { ink, undotted: [] };
    const L = letterPlaces(ink, tagged, word.length), mids = new Map(owners.map(i => [i, L.mid(i)]));
    const specks = ink.map((st, s) => isSpeck(st) ? { s, x: st.reduce((a, p) => a + L.upright(p), 0) / st.length } : null).filter(Boolean);
    const stray = specks.filter(k => owners.every(i => Math.abs(k.x - mids.get(i)) > DOT_NEAR)).sort((a, b) => a.x - b.x);
    const out = ink.slice(), undotted = [];
    for (const i of need) {
      if (specks.some(k => Math.abs(k.x - mids.get(i)) <= DOT_NEAR)) continue; // dotted, near enough
      const k = stray.shift();
      if (!k) { undotted.push(i); continue; }
      const dx = mids.get(i) - k.x;
      out[k.s] = ink[k.s].map(([x, y]) => [x + dx, y]);
    }
    return { ink: out, undotted };
  }

  /** The model often drops the point of a ! or ? below the line, leaves it far under a bar that stops high, or leaves it
   *  out. Set it on the line under the end of the bar (or the ?'s hook), in line with it. A bar or hook written apart from
   *  the letters first comes to end a little above the line: a ! by its bar reaching further down (its top stays), a ? by
   *  the hook moving whole (a lone one, which French spacing gives, floats at the height of capitals). */
  function seatPoint(ink, word) {
    if (!/[!?]$/.test(word) || !ink.length) return ink;
    const box = st => { const xs = st.map(p => p[0]), ys = st.map(p => p[1]); return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; };
    const boxes = ink.map(box), out = ink.slice();
    let b = -1; // the bar or hook: the last stroke at least half a letter tall
    for (let s = 0; s < ink.length; s++) if (boxes[s][3] - boxes[s][2] >= 0.5) b = s;
    if (b < 0) return ink;
    let bar = ink[b], end = 0;
    for (let i = 1; i < bar.length; i++) if (bar[i][1] < bar[end][1]) end = i;
    // its point: the dot-sized mark low down nearest the bar's end (the model writes it anywhere from under the letters
    // before to well below the line)
    let d = -1;
    boxes.forEach(([x0, x1, y0, y1], s) => {
      if (s === b || Math.max(x1 - x0, y1 - y0) > 0.3 || y1 > 0.6 || x1 < boxes[b][0] - 1) return;
      if (d < 0 || Math.abs((x0 + x1) / 2 - bar[end][0]) < Math.abs((boxes[d][0] + boxes[d][1]) / 2 - bar[end][0])) d = s;
    });
    const letters = ink.filter((_, s) => s !== b && s !== d && boxes[s][0] < boxes[b][0]).flat();
    const apart = !letters.length || boxes[b][0] >= Math.max(...letters.map(p => p[0])) - 0.3, E = 0.4, lo = bar[end][1];
    if (apart && Math.abs(lo - E) > 0.15) {
      const top = boxes[b][3];
      bar = word.endsWith("!") && top - E > 0.6 ? bar.map(([x, y]) => [x, top - (top - y) * (top - E) / (top - lo)]) : bar.map(([x, y]) => [x, y + E - lo]);
      out[b] = bar;
    } else if (lo < 0.2) return ink; // joined to the word and down to the line: its point is part of it
    const had = d >= 0 ? out.splice(d, 1)[0] : null;
    const e = bar[end];
    // the bar's lean over its last stretch (points up to 0.5 above its end), carried on down to the line
    const up = bar.filter(p => p[1] - e[1] < 0.5 && p[1] - e[1] > 0.15);
    const lean = up.length ? Math.min(Math.max(up.reduce((a, p) => a + (p[0] - e[0]) / (p[1] - e[1]), 0) / up.length, -0.3), 0.6) : 0.1;
    const dot = had ?? [[-0.02, 0.02], [0.02, 0.05], [0.03, 0.01]]; // a tap of the pen, where the model gave none
    const cx = dot.reduce((a, p) => a + p[0], 0) / dot.length, dlo = Math.min(...dot.map(p => p[1]));
    const tx = e[0] + lean * (0.04 - e[1]); // centre on the bar's line, bottom on the baseline
    out.push(dot.map(([x, y]) => [x - cx + tx, y - dlo + 0.01]));
    let m = Infinity;
    for (const st of out) for (const p of st) m = Math.min(m, p[0]);
    return m === 0 ? out : out.map(st => st.map(([x, y]) => [x - m, y]));
  }

  /** A word's ink with its accents added: each over the letter it belongs to (where the model was looking while it
   *  wrote that letter), leaning with the hand, a little different each time for the seed. An i under an accent loses
   *  its dot. tagged: the letter index of each point of ink; marks: [{i, kind, cap, base}]; n: letters in the word. */
  function addMarks(ink, tagged, marks, n, seed) {
    if (!ink.length) return ink;
    const rng = makeRng((seed ^ 0x2c1b3c6d) >>> 0), N = () => Math.max(-2, Math.min(2, rng.normal()));
    const L = letterPlaces(ink, tagged, n), slant = L.slant;
    let out = ink.slice();
    const added = [];
    for (const m of marks) {
      const mid = L.mid(m.i, m.kind === "cedilla"), t = L.top(m.i);
      const top = m.cap ? Math.min(Math.max(t ?? 2, 1.4), 2.8) : Math.min(Math.max(t ?? 1, 0.85), 1.3);
      if (m.kind !== "dot" && m.base === "i") { // the dot an accent replaces: a speck above the x-height near this letter
        let best = -1, bestD = 0.55;
        out.forEach((st, s) => {
          if (added.includes(st) || !isSpeck(st)) return;
          const d = Math.abs(st.reduce((a, p) => a + L.upright(p), 0) / st.length - mid);
          if (d < bestD) { bestD = d; best = s; }
        });
        if (best >= 0) out = out.filter((_, s) => s !== best);
      }
      // each one its own: longer or shorter, wider or steeper, a little turned and bowed, higher or lower
      const ku = 1 + 0.15 * N(), kv = 1 + 0.15 * N(), turn = 0.14 * N(), c = Math.cos(turn), sn = Math.sin(turn), bow = 0.035 * N();
      const y0 = m.kind === "cedilla" ? 0 : top + (m.cap ? 0.16 : 0.32) + 0.07 * N(), xm = mid + 0.05 * N();
      const draw = lift => MARK_SHAPES[m.kind].map(shape => {
        const pts = [];
        for (let j = 0; j < shape.length; j++) { // a point every ~0.04, like the model's, so it draws as smoothly
          const [ua, va] = shape[j], [ub, vb] = shape[Math.min(j + 1, shape.length - 1)];
          const steps = j + 1 < shape.length ? Math.max(1, Math.ceil(Math.hypot(ub - ua, vb - va) / 0.04)) : 1;
          for (let t = 0; t < steps; t++) {
            // a single line (acute, grave) bows a little to one side
            const f = j + t / steps, b = shape.length === 2 ? bow * Math.sin(Math.PI * f) : 0, l = Math.hypot(ub - ua, vb - va) || 1;
            const u = (ua + (ub - ua) * t / steps) * ku - b * (vb - va) / l, v = (va + (vb - va) * t / steps) * kv + b * (ub - ua) / l;
            const y = y0 + lift + u * sn + v * c;
            pts.push([xm + u * c - v * sn + slant * y, y]);
          }
        }
        return pts;
      });
      // up in small steps until it touches nothing (or, beside a tall letter it can't clear, wherever it touches least)
      const touches = sts => sts.reduce((n, pts) => n + pts.filter(([x, y]) => out.some(st => !added.includes(st) && st.some(q => Math.hypot(q[0] - x, q[1] - y) < MARK_CLEAR))).length, 0);
      let mark = draw(0), worst = m.kind === "cedilla" ? 0 : touches(mark);
      for (let lift = 0.08; worst && lift <= 0.97; lift += 0.08) { const t = draw(lift), n = touches(t); if (n < worst) { mark = t; worst = n; } }
      for (const pts of mark) { added.push(pts); out.push(pts); }
    }
    let lo = Infinity;
    for (const st of out) for (const p of st) lo = Math.min(lo, p[0]);
    return lo === 0 ? out : out.map(st => st.map(([x, y]) => [x - lo, y]));
  }

  class Hand {
    /** style: {strokes: Float32Array of [dx, dy, eos] rows, chars: the text those strokes say}. */
    constructor(model, style) {
      const strokes = Float32Array.from(style.strokes), T = strokes.length / 3;
      if (!(T >= 1) || T % 1) throw new Error("style strokes must be [dx, dy, eos] rows");
      this.m = model;
      this.primeText = cleanText(style.chars).clean.replace(/\n/g, " ");
      const idx = encode(this.primeText + " ");
      const st = model.zeroState();
      for (let t = 0; t < T; t++) model.step(strokes.subarray(3 * t, 3 * t + 3), st, idx);
      this.state = st; // attention now sits at the primer/space boundary; reused for every word
      this.spread = 1; this.pick = 1; // how much the bias narrows each step's spread, and favours the likeliest stroke (1: as the original; the app lowers both)

      const y = new Float32Array(T); // float32 cumsum, as numpy does it on the float32 strokes
      for (let t = 0, acc = 0; t < T; t++) y[t] = acc = Math.fround(acc + strokes[3 * t + 1]);
      const sorted = Float64Array.from(y).sort(), base = percentile(sorted, 20);
      this.xh = percentile(sorted, 75) - base; // x-height in model units (~7 for IAM writers)
      this.startY = y[T - 1] - base; // word frames start where the primer ended, measured from baseline
      this.k = this.xh / CALIBRATION_XH;
      if (!(this.xh > 0)) throw new Error("style primer has no height");
    }

    /** Write one word (no spaces, cleaned text). Deterministic for (word, seed, bias).
     *  Returns strokes, each an array of [x, y] in x-height units: baseline y=0, x-height y=1, y up, x starting at 0. */
    word(word, seed, bias = 0.75) { return runWords(this.m, [this.wordSteps(word, seed, bias)])[0]; }

    /** word() as a generator that yields each model step it needs ([x, st, idx]) and takes back its result, so
     *  runWords can step several words at once. */
    *wordSteps(word, seed, bias = 0.75) {
      const marks = [];
      word = Array.from(word, (ch, i) => {
        const a = ACCENT.get(ch);
        if (!a) return ch;
        marks.push({ i, kind: a[1], cap: a[0] !== a[0].toLowerCase(), base: a[0] });
        return a[0];
      }).join("");
      const n = word.length;
      if (!n) return [];
      const next = this.followOn !== false;
      const idx = encode(this.primeText + " " + word + " " + (next ? FOLLOW_ON + " " : "")), start = this.primeText.length + 1;
      const rng = makeRng(seed);
      let best = null;
      for (let a = 0; a < (next ? FOLLOW_ATTEMPTS : WORD_ATTEMPTS); a++) {
        const { traj, dwell, finished, tags } = next ? yield* this._sampleNext(idx, start, n, rng, bias)
          : yield* this._sample(idx, start, n, rng, bias, ".,;:".includes(word[n - 1]));
        const d = Float64Array.from(dwell).sort();
        let score = d[0] / Math.max(d[n >> 1], 1e-6);
        if (traj.length) { const b = bbox(traj, 0, traj.length / 3); if (b[1] - b[0] < 0.3 * n * this.xh) score = 0; } // far too narrow: letters were dropped
        if (!finished) score = -1; // ran out of steps before the end of the word: prefer any attempt that finished
        if (!best || score > best.score) best = { score, traj, tags };
        if (score >= MIN_REL_DWELL) break;
      }
      const keepLead = ".:;'\"".includes(word[0]);
      const tagged = [], { ink, undotted } = placeDots(this._finish(best.traj, keepLead, best.tags, tagged), tagged, word, new Set(marks.map(m => m.i)));
      for (const i of undotted) marks.push({ i, kind: "dot", cap: false, base: word[i] });
      return seatPoint(marks.length ? addMarks(ink, tagged, marks, n, seed) : ink, word);
    }

    /** Sample a word followed by a filler word. Having somewhere to go next, the model finishes the word the way
     *  people do, crossing t's and completing x's and digits before moving on; we keep everything up to the first
     *  stroke of the filler (a pen-down that starts clearly right of the word while attention has moved past it). */
    *_sampleNext(idx, start, n, rng, bias) {
      const m = this.m, xh = this.xh, U = idx.length;
      const st = {};
      for (const key in this.state) st[key] = this.state[key].slice();
      let x = m.sample(m.mdn(st.h3), bias, rng, bias * this.spread, bias * this.pick);
      const cap = Math.min(40 * n + 160, MAX_STROKE_LEN);
      const traj = new Float64Array(3 * cap), dwell = new Float32Array(n), tags = new Int16Array(cap);
      let len = 0, cx = 0, cy = this.startY, phi = null, cut = null, right = -Infinity, penUp = true;
      while (len < cap) {
        cx += x[0]; cy += x[1];
        let am = 0;
        if (phi) for (let u = 1; u < U; u++) if (phi[u] > phi[am]) am = u;
        if (penUp && len > 0 && am >= start + n && cx > right + FOLLOW_GAP * xh) { cut = len; break; } // the filler begins
        if (phi && am > start + n + 1) { cut = len; break; } // attention is well into the filler: whatever comes is the filler
        traj[3 * len] = cx; traj[3 * len + 1] = cy; traj[3 * len + 2] = x[2];
        tags[len] = phi ? am - start : -1; // the letter the model was writing
        len++;
        if (cx > right) right = cx;
        penUp = x[2] === 1;
        const r = yield [x, st, idx];
        phi = r.phi;
        x = m.sample(r.g, bias, rng, bias * this.spread, bias * this.pick);
        for (let i = 0; i < n; i++) dwell[i] += phi[start + i];
      }
      if (len) traj[3 * len - 1] = 1; // the kept part ends with the pen up
      return { traj: traj.subarray(0, 3 * len), dwell, finished: cut !== null, tags };
    }

    *_sample(idx, start, n, rng, bias, endsWithPunct) {
      const m = this.m, k = this.k, xh = this.xh, U = idx.length;
      const st = {};
      for (const key in this.state) st[key] = this.state[key].slice();
      let x = m.sample(m.mdn(st.h3), bias, rng, bias * this.spread, bias * this.pick);
      const maxSteps = Math.min(40 * n + 40, MAX_STROKE_LEN) /* +40: short words need room to finish */, cap = maxSteps + TRAIL_MAX_STEPS;
      const traj = new Float64Array(3 * cap), dwell = new Float32Array(n), tags = new Int16Array(cap);
      let len = 0, cx = 0, cy = this.startY, phi = null, cut = null, box = null, trail = 0;
      while (len < cap) {
        cx += x[0]; cy += x[1];
        traj[3 * len] = cx; traj[3 * len + 1] = cy; traj[3 * len + 2] = x[2];
        tags[len] = -1;
        len++;
        let done = false; // attention reached the trailing space
        if (phi) { let am = 0; for (let u = 1; u < U; u++) if (phi[u] > phi[am]) am = u; done = am >= U - 2; tags[len - 1] = am - start; }
        if (cut === null) {
          if (done && x[2]) { cut = len; box = bbox(traj, 0, len); }
          else if (len >= maxSteps) break;
        } else {
          trail++;
          if (!(box[0] - TRAIL_MARGIN_LEFT * k <= cx && cx <= box[1] + TRAIL_MARGIN_RIGHT * k &&
                box[2] - TRAIL_MARGIN_Y * k <= cy && cy <= box[3] + TRAIL_MARGIN_Y * k))
            break; // wandered off: the model started an imagined next word
          if (x[2]) {
            const s = bbox(traj, cut, len);
            const bar = s[1] - s[0] >= TRAIL_BAR_SPAN * k && s[0] <= box[1] - TRAIL_BAR_OVERLAP * k;
            const dot = s[0] <= box[1] - TRAIL_DOT_OVERLAP * k;
            const punct = endsWithPunct && Math.max(s[1] - s[0], s[3] - s[2]) <= TRAIL_PUNCT_SIZE * xh &&
              s[0] <= box[1] + xh && s[3] <= 0.5 * xh;
            if (punct) endsWithPunct = false; // only one
            else if (s[2] < TRAIL_MIN_Y * xh || !(bar || dot)) break;
            cut = len; // adopt the t-bar / i-dot
          }
          if (trail >= TRAIL_MAX_STEPS) break;
        }
        const r = yield [x, st, idx];
        phi = r.phi;
        x = m.sample(r.g, bias, rng, bias * this.spread, bias * this.pick);
        for (let i = 0; i < n; i++) dwell[i] += phi[start + i];
      }
      return { traj: traj.subarray(0, 3 * (cut === null ? len : cut)), dwell, finished: cut !== null, tags };
    }

    /** Model trajectory -> strokes. With tags (the letter each point was written for), tagged gets them back per stroke. */
    _finish(traj, keepLead = false, tags = null, tagged = []) {
      let s = 0;
      const n = traj.length / 3;
      while (n - s > 1 && traj[3 * s + 2]) s++; // landing points after the jump from the primer: would plot as stray dots
      if (n - s === 0) return [];
      const a = Float64Array.from(traj.subarray(3 * s)); // pen flags are exactly 0/1 from sample()
      a[a.length - 1] = 1;
      const d = denoise(a);
      const strokes = [];
      let cur = [], curT = [];
      for (let i = 0; i < d.length; i += 3) {
        const x = d[i] / this.xh, y = d[i + 1] / this.xh;
        if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error("model produced a non-finite point");
        cur.push([x, y]);
        curT.push(tags ? tags[s + i / 3] : -1);
        if (d[i + 2] === 1) { strokes.push(cur); tagged.push(curT); cur = []; curT = []; }
      }
      const span = (st, k) => Math.max(...st.map(p => p[k])) - Math.min(...st.map(p => p[k]));
      while (!keepLead && strokes.length > 1 && Math.max(span(strokes[0], 0), span(strokes[0], 1)) < 0.15) { strokes.shift(); tagged.shift(); } // a speck before the first letter is landing jitter
      let x0 = Infinity;
      for (const st of strokes) for (const p of st) x0 = Math.min(x0, p[0]);
      for (const st of strokes) for (const p of st) p[0] -= x0;
      return strokes;
    }
  }

  // ---- bundle decoding (weights.js / styles.js) ----

  function b64ToBytes(b64) {
    const s = atob(b64), out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  /** Writes Hand.wordSteps generators together (any mix of styles on one model), up to MAX_BATCH at a time: each
   *  step() advances every running word by one model step, in one stepMany. More words can be added between steps.
   *  Each word comes out exactly as word() writes it alone. done(strokes) or fail(error) fires as each one ends. */
  function wordRunner(model) {
    const waiting = [], running = [];
    const resume = (w, value) => {
      let r;
      try { r = w.gen.next(value); } catch (err) { return w.fail(err); }
      if (r.done) w.done(r.value); else { w.req = r.value; running.push(w); }
    };
    return {
      add(gen, done, fail = err => { throw err; }) { waiting.push({ gen, done, fail, req: null }); },
      get size() { return waiting.length + running.length; },
      /** One step of every running word; false once none are left. */
      step() {
        while (running.length < MAX_BATCH && waiting.length) resume(waiting.shift());
        if (!running.length) return false;
        const batch = running.splice(0), out = model.stepMany(batch.map(w => w.req));
        batch.forEach((w, k) => resume(w, out[k]));
        return running.length + waiting.length > 0;
      },
    };
  }
  /** Runs wordSteps generators to the end (wordRunner); returns their strokes in order. */
  function runWords(model, gens, onDone = () => {}) {
    const res = [], runner = wordRunner(model);
    gens.forEach((gen, i) => runner.add(gen, ink => onDone(i, res[i] = ink)));
    while (runner.step());
    return res;
  }

  /** {name, chars, strokesB64} from HW_PRESETS -> {name, chars, strokes: Float32Array}, ready for new Hand(). */
  function decodePreset(p) {
    return { name: p.name, chars: p.chars, strokes: new Float32Array(b64ToBytes(p.strokesB64).buffer) };
  }

  return { ALPHABET, ACCENTED, MAX_STROKE_LEN, cleanText, encode, align, denoise, coordsToOffsets,
    simdSupported, loadModel, Model, makeRng, Hand, wordRunner, runWords, MAX_BATCH, b64ToBytes, decodePreset, transformPrimer };
});
