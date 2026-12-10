/* Sync between devices, with no account: like Brave Sync, one device makes a sync code and others join with it.
 * Everything is encrypted here with a key made from the code (AES-GCM) before it goes to /api/sync
 * (functions/api/sync.js), which stores it under a hash of the code, so the server can't read it. Each saved item
 * (settings, text, pens, ...) carries the time it last changed on any device; the newest of each one wins. */
(function (root) {
  "use strict";
  const KEYS = ["hw.settings", "hw.pens", "hw.text", "hw.seed", "hw.edits", "hw.drawing", "hw.toured"];
  const META = "hw.sync";   // {code, version, t: {key: ms changed}, seen: {key: hash of the value last looked at}}
  const ABC = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";   // Crockford base32: no I, L, O, U to misread

  /** A new random sync code: 128 bits as 26 letters and digits, shown in groups of 4. */
  function newCode(c = crypto) {
    const b = c.getRandomValues(new Uint8Array(17));
    let bits = "", out = "";
    for (const x of b) bits += x.toString(2).padStart(8, "0");
    for (let i = 0; i < 26; i++) out += ABC[parseInt(bits.slice(i * 5, i * 5 + 5), 2)];
    return pretty(out);
  }
  const pretty = s => s.match(/.{1,4}/g).join("-");
  /** The code as typed (any case, spaces or dashes, O for 0, I or L for 1) -> its canonical form, or "" if it isn't one. */
  function cleanCode(s) {
    const c = String(s || "").toUpperCase().replace(/O/g, "0").replace(/[IL]/g, "1").replace(/[^0-9A-Z]/g, "");
    return c.length === 26 && [...c].every(ch => ABC.includes(ch)) ? pretty(c) : "";
  }
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36) + ":" + s.length; };
  const b64 = u => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), ch => ch.charCodeAt(0));

  /** id (what the server files it under) and key (what encrypts it) from the code. 128 random bits: no slow KDF needed. */
  async function keysOf(code, c = crypto) {
    const sha = async s => new Uint8Array(await c.subtle.digest("SHA-256", new TextEncoder().encode("handplot-sync|" + code.replace(/-/g, "") + "|" + s)));
    const id = [...await sha("id")].map(x => x.toString(16).padStart(2, "0")).join("");
    const key = await c.subtle.importKey("raw", await sha("key"), "AES-GCM", false, ["encrypt", "decrypt"]);
    return { id, key };
  }
  async function seal(key, obj, c = crypto) {
    const iv = c.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await c.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(JSON.stringify(obj))));
    const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
    return b64(out);
  }
  async function open(key, data, c = crypto) {
    const u = unb64(data);
    return JSON.parse(new TextDecoder().decode(await c.subtle.decrypt({ name: "AES-GCM", iv: u.subarray(0, 12) }, key, u.subarray(12))));
  }

  /** A QR code (byte mode, error correction M, versions 1-10) for text -> rows of booleans, true = dark. */
  function qr(text) {
    const data = [...new TextEncoder().encode(text)];
    const ECC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26], BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];   // per version, level M
    const rawBits = v => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
    const dataBytes = v => Math.floor(rawBits(v) / 8) - ECC[v] * BLOCKS[v];
    let ver = 1;
    while (4 + (ver < 10 ? 8 : 16) + 8 * data.length > dataBytes(ver) * 8) if (++ver > 10) throw new Error("Too long for a QR code");
    const bits = [], put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
    put(4, 4); put(data.length, ver < 10 ? 8 : 16); data.forEach(b => put(b, 8));
    const cap = dataBytes(ver) * 8;
    put(0, Math.min(4, cap - bits.length)); put(0, (8 - bits.length % 8) % 8);
    for (let p = 0xEC; bits.length < cap; p ^= 0xEC ^ 0x11) put(p, 8);
    const words = []; for (let i = 0; i < bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(""), 2));

    // Reed-Solomon error correction over GF(256), split into blocks and interleaved
    const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; };
    const deg = ECC[ver], div = Array(deg).fill(0); div[deg - 1] = 1;
    for (let i = 0, root = 1; i < deg; i++, root = mul(root, 2)) for (let j = 0; j < deg; j++) { div[j] = mul(div[j], root); if (j + 1 < deg) div[j] ^= div[j + 1]; }
    const rs = d => { const r = Array(deg).fill(0); for (const b of d) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => { r[i] ^= mul(c, f); }); } return r; };
    const nb = BLOCKS[ver], total = Math.floor(rawBits(ver) / 8), short = nb - total % nb, shortLen = Math.floor(total / nb), blocks = [];
    for (let i = 0, k = 0; i < nb; i++) {
      const d = words.slice(k, k += shortLen - deg + (i < short ? 0 : 1)), e = rs(d);
      if (i < short) d.push(0);
      blocks.push(d.concat(e));
    }
    const all = [];
    for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== shortLen - deg || j >= short) all.push(b[i]); });

    // the grid: finders, timing, alignment, format and version areas, then the data in a zigzag
    const size = ver * 4 + 17, mod = [...Array(size)].map(() => Array(size).fill(false)), fixed = mod.map(r => r.slice());
    const set = (x, y, dark) => { mod[y][x] = dark; fixed[y][x] = true; };
    for (let i = 0; i < size; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]])
      for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx, y = cy + dy, d = Math.max(Math.abs(dx), Math.abs(dy));
        if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4);
      }
    const al = [];
    if (ver > 1) { const n = Math.floor(ver / 7) + 2, step = Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2; al.push(6); for (let p = size - 7; al.length < n; p -= step) al.splice(1, 0, p); }
    al.forEach((ax, i) => al.forEach((ay, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }));
    const format = mask => {
      let r = mask; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
      const b = ((mask << 10) | r) ^ 0x5412, bit = i => ((b >>> i) & 1) === 1;   // level M = 0b00
      for (let i = 0; i <= 5; i++) set(8, i, bit(i));
      set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
      for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
      for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
      set(8, size - 8, true);
    };
    format(0);
    if (ver >= 7) {
      let r = ver; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1F25);
      const b = (ver << 12) | r;
      for (let i = 0; i < 18; i++) { const d = ((b >>> i) & 1) === 1, a = size - 11 + i % 3, c = Math.floor(i / 3); set(a, c, d); set(c, a, d); }
    }
    for (let right = size - 1, i = 0; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let v = 0; v < size; v++) for (let j = 0; j < 2; j++) {
        const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - v : v;
        if (!fixed[y][x] && i < all.length * 8) { mod[y][x] = ((all[i >>> 3] >>> (7 - (i & 7))) & 1) === 1; i++; }
      }
    }
    const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2,
      (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
    const apply = m => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x] && MASKS[m](x, y) === 0) mod[y][x] = !mod[y][x]; };
    // shortcut: the mask is picked on runs, 2x2 blocks and dark balance only (not the finder-lookalike rule); any mask scans
    const penalty = () => {
      let p = 0, dark = 0;
      for (let a = 0; a < size; a++) for (const line of [mod[a], mod.map(r => r[a])]) {
        let run = 1;
        for (let i = 1; i <= size; i++) { if (i < size && line[i] === line[i - 1]) run++; else { if (run >= 5) p += run - 2; run = 1; } }
      }
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        if (mod[y][x]) dark++;
        if (x < size - 1 && y < size - 1 && mod[y][x] === mod[y][x + 1] && mod[y][x] === mod[y + 1][x] && mod[y][x] === mod[y + 1][x + 1]) p += 3;
      }
      return p + Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;
    };
    let best = 0, low = Infinity;
    for (let m = 0; m < 8; m++) { apply(m); format(m); const p = penalty(); if (p < low) { low = p; best = m; } apply(m); }
    apply(best); format(best);
    return mod;
  }
  /** The QR code as an SVG (with the 4-module quiet zone scanners need). */
  function qrSvg(text) {
    const m = qr(text), n = m.length + 8;
    let d = "";
    m.forEach((row, y) => row.forEach((on, x) => { if (on) d += `M${x + 4} ${y + 4}h1v1h-1z`; }));
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  }

  /** The sync engine for one browser: store = localStorage, api(method, id, body) -> {status, body}. */
  function make(store, api, now = () => Date.now()) {
    const readMeta = () => { try { const m = JSON.parse(store.getItem(META)); return m && typeof m.code === "string" ? m : null; } catch { return null; } };
    const writeMeta = m => store.setItem(META, JSON.stringify(m));
    let keys = null, queue = Promise.resolve();
    const once = f => (queue = queue.then(f, f));   // one pull or push at a time
    const getKeys = async m => (keys && keys.code === m.code ? keys : (keys = { code: m.code, ...(await keysOf(m.code)) }));

    /** Notes which items changed here since last looked at. true if any did. */
    function scan(m = readMeta()) {
      if (!m) return false;
      let changed = false;
      for (const k of KEYS) {
        const v = store.getItem(k), h = v === null ? "" : hash(v);
        if ((m.seen[k] || "") !== h) { m.seen[k] = h; m.t[k] = now(); changed = true; }
      }
      if (changed) writeMeta(m);
      return changed;
    }
    /** Takes what's newer from the other devices. Returns {applied: items changed here, ahead: this device has newer}. */
    function merge(m, doc) {
      let applied = 0, ahead = false;
      for (const k of KEYS) {
        const r = doc && doc[k], mine = m.t[k] || 0;
        if (r && typeof r.t === "number" && r.t > mine && (r.v === null || typeof r.v === "string")) {
          if (r.v === null) store.removeItem(k); else store.setItem(k, r.v);
          m.t[k] = r.t; m.seen[k] = r.v === null ? "" : hash(r.v); applied++;
        } else if (mine && (!r || mine > r.t)) ahead = true;
      }
      writeMeta(m);
      return { applied, ahead };
    }
    async function send(m) {
      const { id, key } = await getKeys(m);
      for (let tries = 0; tries < 4; tries++) {
        const doc = {};
        for (const k of KEYS) if (m.t[k]) doc[k] = { v: store.getItem(k), t: m.t[k] };
        const r = await api("PUT", id, { data: await seal(key, doc), version: m.version });
        if (r.status === 200) { m.version = r.body.version; writeMeta(m); return { applied: 0 }; }
        if (r.status === 404 && m.version > 0) return gone();
        if (r.status !== 409) throw new Error(r.body && r.body.error || "Sync failed (" + r.status + ")");
        m.version = r.body.version;   // another device saved first: take its newer items and try again
        const got = merge(m, await open(key, r.body.data));
        if (got.applied) return got;  // (the page reloads to show them; the next push sends ours)
      }
      throw new Error("Sync is busy: try again");
    }
    function gone() { store.removeItem(META); return { gone: true }; }

    return {
      code: () => (readMeta() || {}).code || "",
      /** Pull: get the other devices' changes. {applied} > 0 means stored items changed (reload to show them). */
      pull: () => once(async () => {
        const m = readMeta(); if (!m) return {};
        scan(m);
        const { id, key } = await getKeys(m);
        const r = await api("GET", id);
        if (r.status === 404) return m.version > 0 ? gone() : send(m);   // deleted on another device / never sent yet
        if (r.status !== 200) throw new Error(r.body && r.body.error || "Sync failed (" + r.status + ")");
        m.version = r.body.version;
        const got = merge(m, await open(key, r.body.data));
        if (got.ahead) await send(m);
        return got;
      }),
      /** Push this device's changes, if any. */
      push: () => once(async () => { const m = readMeta(); if (m && scan(m)) return send(m); return null; }),
      /** Turn sync on with a new code: this device's items go up. */
      start: () => once(async () => {
        const m = { code: newCode(), version: 0, t: {}, seen: {} };
        scan(m); writeMeta(m);
        await send(m);
        return m.code;
      }),
      /** Join with another device's code: its items replace this one's; items it doesn't have go up. */
      join: typed => once(async () => {
        const code = cleanCode(typed);
        if (!code) throw new Error("That isn't a sync code: it has 26 letters and digits");
        const m = { code, version: 0, t: {}, seen: {} };
        for (const k of KEYS) { const v = store.getItem(k); m.seen[k] = v === null ? "" : hash(v); }
        const { id, key } = await getKeys(m);
        const r = await api("GET", id);
        if (r.status === 404) throw new Error("Nothing is synced with that code: check it, or turn on sync on the other device first");
        if (r.status !== 200) throw new Error(r.body && r.body.error || "Sync failed (" + r.status + ")");
        let doc;
        try { doc = await open(key, r.body.data); } catch { throw new Error("The synced data can't be read"); }
        m.version = r.body.version;
        for (const k of KEYS) if (store.getItem(k) !== null && !(doc && doc[k])) m.t[k] = now();   // ours, it hasn't got
        writeMeta(m);
        const got = merge(m, doc);
        if (got.ahead) await send(m);
        return got;
      }),
      /** Stop syncing here (this device keeps its copy). */
      stop: () => once(async () => { store.removeItem(META); }),
      /** Delete the synced copy from the server: every device stops syncing. */
      remove: () => once(async () => {
        const m = readMeta(); if (!m) return;
        const { id } = await getKeys(m);
        const r = await api("DELETE", id);
        if (r.status !== 200) throw new Error(r.body && r.body.error || "Delete failed (" + r.status + ")");
        store.removeItem(META);
      }),
    };
  }

  const api = { KEYS, META, newCode, cleanCode, keysOf, seal, open, make, qr, qrSvg };
  if (typeof module !== "undefined" && module.exports) { module.exports = api; return; }
  root.HWSync = api;

  // ---------- the "Sync between devices" card in the app ----------
  const $ = id => document.getElementById(id);
  const card = $("syncCard");
  if (!card) return;
  if (location.protocol === "file:") { card.hidden = true; return; }   // the offline copy has no server
  const sync = make(localStorage, async (method, id, body) => {
    const text = body ? JSON.stringify(body) : undefined;   // keepalive (finish even if the tab closes) only takes up to 64 KB
    const res = await fetch("/api/sync?id=" + id, { method, headers: body ? { "content-type": "application/json" } : {}, body: text, keepalive: !!text && text.length < 60000 && document.hidden });
    let out = null; try { out = await res.json(); } catch { /* empty */ }
    return { status: res.status, body: out };
  });
  const say = (t, bad) => { $("syncState").textContent = t; $("syncState").classList.toggle("bad", !!bad); };
  const time = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  function show() {
    const code = sync.code();
    $("syncOff").hidden = !!code; $("syncOn").hidden = !code;
    if (code) { $("syncCode").value = code; $("syncQr").innerHTML = qrSvg(location.origin + "/app#sync=" + code); }   // (the code is only base32 and dashes)
  }
  /** After a pull or join: show other devices' changes by loading the page again (the app reads storage on load). */
  function after(got, verb) {
    if (!got) return;   // nothing changed here
    if (got && got.gone) { show(); return say("The synced copy is gone: deleted on another device, or no device opened it for 6 months. This device keeps its own copy; turn on sync again for a new code.", true); }
    if (got && got.applied) { location.reload(); return; }
    show(); say(verb + " " + time());
  }
  const fail = e => { show(); say(e.message || String(e), true); };
  const pull = () => sync.code() && sync.pull().then(g => after(g, "Up to date at"), fail);
  let timer = 0;
  const push = () => sync.code() && sync.push().then(g => after(g, "Synced at"), fail);

  $("syncStart").onclick = () => { say("Turning on…"); sync.start().then(() => { show(); say("On. Synced at " + time()); }, fail); };
  $("syncJoin").onclick = () => { say("Joining…"); sync.join($("syncJoinCode").value).then(g => after(g, "Joined. Synced at"), fail); };
  $("syncJoinCode").onkeydown = e => { if (e.key === "Enter") $("syncJoin").click(); };
  $("syncCopy").onclick = () => navigator.clipboard.writeText(sync.code()).then(() => say("Code copied"), () => $("syncCode").select());
  $("syncLink").onclick = () => navigator.clipboard.writeText(location.origin + "/app#sync=" + sync.code()).then(() => say("Link copied: open it on the other device"), () => say("Copy the code instead", true));
  $("syncStop").onclick = () => { sync.stop().then(() => { show(); say("Off on this device. It keeps its own copy."); }); };
  $("syncDelete").onclick = () => {
    if (!confirm("Delete the synced copy? Every device stops syncing and keeps only its own copy. This can't be undone.")) return;
    sync.remove().then(() => { show(); say("Synced copy deleted. Sync is off."); }, fail);
  };
  const m = /^#sync=([\w-]+)$/.exec(location.hash);   // a link from "Copy link": fill in the code, join on a click
  if (m) {
    history.replaceState(null, "", location.pathname + location.search);
    if (!sync.code()) { $("syncJoinCode").value = m[1]; card.scrollIntoView({ block: "center" }); say("Press Join to sync this device"); }
  }
  show();
  if (sync.code()) { say("Checking…"); pull(); }
  // send this device's changes a few seconds after they're made; take the other devices' when the tab comes back
  setInterval(() => { if (sync.code() && !timer) timer = setTimeout(() => { timer = 0; push(); }, 4000); }, 5000);
  document.addEventListener("visibilitychange", () => { if (document.hidden) push(); else pull(); });
})(this);
