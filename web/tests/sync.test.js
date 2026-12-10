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
