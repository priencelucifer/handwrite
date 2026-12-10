// "Sync between devices": web/sync.js on two (or three) pretend browsers, talking to the real /api/sync
// (functions/api/sync.js) over an in-memory SQLite standing in for Cloudflare D1. Run: node --test web/tests
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");
const ROOT = path.join(__dirname, "..", "..");
const S = require(path.join(ROOT, "web", "sync.js"));
const endpoint = () => import("file://" + path.join(ROOT, "functions", "api", "sync.js").replace(/\\/g, "/"));

/** The bits of D1 the endpoint uses, on node:sqlite. */
function d1() {
  const db = new DatabaseSync(":memory:");
  return { prepare: sql => { let args = []; const st = {
    bind: (...a) => { args = a; return st; },
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
    first: async () => db.prepare(sql).get(...args) ?? null,
  }; return st; }, raw: db };
}
const storage = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; };
async function world() {
  const { onRequest } = await endpoint();
  const env = { DB: d1() }, log = [];
  const api = async (method, id, body) => {
    log.push(method);
    const res = await onRequest({ env, request: new Request("https://handplot.org/api/sync?id=" + id, { method, headers: { origin: "https://handplot.org" }, body: body && JSON.stringify(body) }) });
    return { status: res.status, body: await res.json() };
  };
  let clock = 1000;
  const device = () => { const store = storage(); return { store, sync: S.make(store, api, () => ++clock) }; };
  return { env, api, device, log, onRequest };
}

test("codes: random, 26 characters in groups of 4, and forgiving when typed", () => {
  const a = S.newCode(), b = S.newCode();
  assert.match(a, /^([0-9A-HJKMNP-TV-Z]{4}-){6}[0-9A-HJKMNP-TV-Z]{2}$/);
  assert.notEqual(a, b);
  assert.equal(S.cleanCode(a.toLowerCase().replace(/-/g, " ")), a);
  assert.equal(S.cleanCode("O".repeat(26)), ("0".repeat(24) + "00").match(/.{1,4}/g).join("-"));
  assert.equal(S.cleanCode("too short"), "");
  assert.equal(S.cleanCode("U".repeat(26)), "");
});

test("the server only ever sees ciphertext under a hash of the code", async () => {
  const w = await world(), A = w.device();
  A.store.setItem("hw.text", JSON.stringify("my secret letter"));
  const code = await A.sync.start();
  const rows = w.env.DB.raw.prepare("SELECT * FROM sync").all();
  assert.equal(rows.length, 1);
  assert.doesNotMatch(JSON.stringify(rows), /secret|hw\.text/);
  assert.ok(!rows[0].id.includes(code.replace(/-/g, "")));
  const { key } = await S.keysOf(code);
  assert.equal(JSON.parse((await S.open(key, rows[0].data))["hw.text"].v), "my secret letter");
});

test("a second device joins with the code and gets the first one's settings; changes then go both ways", async () => {
  const w = await world(), A = w.device(), B = w.device();
  A.store.setItem("hw.settings", '{"printer":"a1"}'); A.store.setItem("hw.text", '"hello"');
  B.store.setItem("hw.settings", '{"printer":"default"}'); B.store.setItem("hw.pens", '{"own":true}');
  const code = await A.sync.start();
  const got = await B.sync.join(code.toLowerCase());
  assert.ok(got.applied > 0);
  assert.equal(B.store.getItem("hw.settings"), '{"printer":"a1"}');   // the chain's copy wins on joining
  assert.equal(B.store.getItem("hw.text"), '"hello"');
  assert.equal(B.store.getItem("hw.pens"), '{"own":true}');           // what only B had stays, and goes up
  await A.sync.pull();
  assert.equal(A.store.getItem("hw.pens"), '{"own":true}');

  B.store.setItem("hw.text", '"from B"'); await B.sync.push();
  A.store.setItem("hw.settings", '{"printer":"x1"}'); await A.sync.push();   // A hadn't pulled: 409, merge, send again
  await A.sync.pull(); await B.sync.pull();
  for (const D of [A, B]) {
    assert.equal(D.store.getItem("hw.text"), '"from B"');
    assert.equal(D.store.getItem("hw.settings"), '{"printer":"x1"}');
  }
  assert.ok(w.log.length < 20, w.log.join(" "));
});

test("nothing is sent while nothing changes", async () => {
  const w = await world(), A = w.device();
  await A.sync.start();
  const n = w.log.length;
  assert.equal(await A.sync.push(), null);
  assert.equal(w.log.length, n);
});

test("a mistyped code doesn't make a new chain, and deleting stops every device", async () => {
  const w = await world(), A = w.device(), B = w.device();
  await assert.rejects(B.sync.join(S.newCode()), /Nothing is synced/);
  await assert.rejects(B.sync.join("nope"), /isn't a sync code/);
  assert.equal(B.sync.code(), "");
  A.store.setItem("hw.text", '"x"');
  const code = await A.sync.start(); await B.sync.join(code);
  await A.sync.remove();
  assert.equal(A.sync.code(), "");
  assert.deepEqual(await B.sync.pull(), { gone: true });
  assert.equal(B.sync.code(), "");
  assert.equal(B.store.getItem("hw.text"), '"x"');   // B keeps its own copy
});

test("the endpoint refuses bad ids, data, versions, origins and methods", async () => {
  const { onRequest } = await endpoint(), env = { DB: d1() }, id = "a".repeat(64);
  const call = (q, init = {}, e = env) => onRequest({ env: e, request: new Request("https://handplot.org/api/sync" + q, init) }).then(r => r.status);
  assert.equal(await call("?id=xyz"), 400);
  assert.equal(await call("?id=" + id, { headers: { origin: "https://evil.example" } }), 403);
  assert.equal(await call("?id=" + id, {}, {}), 503);
  assert.equal(await call("?id=" + id), 404);
  assert.equal(await call("?id=" + id, { method: "POST" }), 405);
  const put = body => call("?id=" + id, { method: "PUT", body: JSON.stringify(body) });
  assert.equal(await put({ data: "<script>", version: 0 }), 400);
  assert.equal(await put({ data: "A".repeat(1_000_001), version: 0 }), 400);
  assert.equal(await put({ data: "QUJD", version: -1 }), 400);
  assert.equal(await put({ data: "QUJD", version: 0 }), 200);
  assert.equal(await put({ data: "QUJD", version: 0 }), 409);   // someone already made it
  assert.equal(await put({ data: "QUJD", version: 5 }), 409);   // stale
  assert.equal(await put({ data: "QUJD", version: 1 }), 200);
});

/** Reads a QR code back using the standard's own tables (not the encoder's code): format, mask, zigzag, blocks,
 * Reed-Solomon syndromes and the byte-mode text. Throws if anything doesn't check out. */
function readQr(m) {
  const size = m.length, ver = (size - 17) / 4;
  const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]][ver];
  const DATA = [0, 16, 28, 44, 64, 86, 108, 124, 154, 182, 216][ver], ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26][ver], NB = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5][ver];
  const FORMAT_M = ["101010000010010", "101000100100101", "101111001111100", "101101101001011", "100010111111001", "100000011001110", "100111110010111", "100101010100000"];
  const fn = (x, y) => (x < 9 && y < 9) || (x >= size - 8 && y < 9) || (x < 9 && y >= size - 8) || x === 6 || y === 6
    || (ver >= 7 && ((x >= size - 11 && y < 6) || (y >= size - 11 && x < 6)))
    || ALIGN.some(ax => ALIGN.some(ay => !((ax === 6 && ay === 6) || (ax === 6 && ay === ALIGN.at(-1)) || (ax === ALIGN.at(-1) && ay === 6)) && Math.abs(x - ax) <= 2 && Math.abs(y - ay) <= 2));
  // format: bits 14..0 around the top-left finder (row 8 left to right, then column 8 upwards), then the copy
  const f1 = [[0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [7, 8], [8, 8], [8, 7], [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0]].map(([x, y]) => m[y][x] ? 1 : 0).join("");
  const f2 = [...Array(7)].map((_, i) => m[size - 1 - i][8] ? 1 : 0).concat([...Array(8)].map((_, i) => m[8][size - 8 + i] ? 1 : 0)).join("");
  const mask = FORMAT_M.indexOf(f1);
  assert.ok(mask >= 0, "format " + f1); assert.equal(f2, f1, "format copy");
  assert.ok(m[size - 8][8], "dark module");
  const MASK = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, x => x % 3 === 0, (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
    (x, y) => (x * y) % 2 + (x * y) % 3 === 0, (x, y) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2 === 0][mask];
  const bits = [];
  for (let col = size - 1, up = true; col > 0; col -= 2, up = !up) {
    if (col === 6) col--;
    for (let k = 0; k < size; k++) { const y = up ? size - 1 - k : k; for (const x of [col, col - 1]) if (!fn(x, y)) bits.push(m[y][x] !== MASK(x, y) ? 1 : 0); }
  }
  const words = []; for (let i = 0; i + 8 <= bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  const total = DATA + ECC * NB; assert.ok(words.length >= total);
  const short = NB - DATA % NB, sl = Math.floor(DATA / NB), blocks = [...Array(NB)].map(() => []);
  let k = 0;
  for (let i = 0; i <= sl; i++) for (let b = 0; b < NB; b++) if (i < sl || b >= short) blocks[b].push(words[k++]);
  for (let i = 0; i < ECC; i++) for (let b = 0; b < NB; b++) blocks[b].push(words[k++]);
  const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = (x << 1) ^ (x & 0x80 ? 0x11D : 0); }
  const gmul = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
  for (const blk of blocks) for (let i = 0; i < ECC; i++) assert.equal(blk.reduce((s, c) => gmul(s, EXP[i]) ^ c, 0), 0, "Reed-Solomon syndrome");
  const data = blocks.flatMap(b => b.slice(0, b.length - ECC)).map(w => w.toString(2).padStart(8, "0")).join("");
  assert.equal(data.slice(0, 4), "0100", "byte mode");
  const cb = ver < 10 ? 8 : 16, len = parseInt(data.slice(4, 4 + cb), 2);
  return Buffer.from([...Array(len)].map((_, i) => parseInt(data.slice(4 + cb + i * 8, 12 + cb + i * 8), 2))).toString("utf8");
}

test("the join QR code reads back as the link, at every size it makes", () => {
  const link = "https://handplot.org/app#sync=" + S.newCode();
  assert.equal(readQr(S.qr(link)), link);
  for (const n of [1, 10, 14, 20, 26, 40, 60, 62, 84, 100, 122, 150, 180, 213]) {
    const t = "x".repeat(n - 1) + "Z";
    assert.equal(readQr(S.qr(t)), t, n + " bytes");
  }
  assert.throws(() => S.qr("x".repeat(300)), /Too long/);
  assert.match(S.qrSvg(link), /^<svg [^>]*viewBox="0 0 41 41"/);
});

test("a synced copy no device has opened for 6 months is deleted; opening the app keeps it", async () => {
  const { onRequest } = await endpoint(), env = { DB: d1() }, DAY = 86_400_000;
  const call = (id, init = {}) => onRequest({ env, request: new Request("https://handplot.org/api/sync?id=" + id, init) }).then(r => r.status);
  const put = (id, version) => call(id, { method: "PUT", body: JSON.stringify({ data: "QUJD", version }) });
  const [used, idle, fresh] = ["a", "b", "c"].map(c => c.repeat(64));
  for (const id of [used, idle]) assert.equal(await put(id, 0), 200);
  env.DB.raw.prepare("UPDATE sync SET updated = ?").run(Date.now() - 179 * DAY);   // both nearly 6 months old
  assert.equal(await call(used), 200);   // a device opens the app: marked as used
  env.DB.raw.prepare("UPDATE sync SET updated = updated - ? ").run(2 * DAY);         // two more days pass
  assert.equal(await put(fresh, 0), 200);   // any save tidies up
  assert.equal(await call(used), 200);
  assert.equal(await call(idle), 404);
});
