// /api/sync?id=<64 hex>: storage for "Sync between devices" (web/sync.js). The browser encrypts everything with a key
// made from the sync code before sending it, and the id is a hash of that code, so this only ever holds data it can't
// read and can't tell whose it is. GET the data, PUT {data, version} (only if version is still the stored one, so two
// devices can't overwrite each other: the loser gets 409 with the current data, merges and tries again), DELETE it.
// Copies unused for 6 months are deleted.
// Needs a D1 database binding named DB on the Pages project (Settings → Bindings). Free tier: 100,000 writes a day.
const ORIGINS = /^https:\/\/(www\.)?handplot\.org$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;   // and the site's own address (previews)
const MAX_DATA = 1_000_000;   // characters of encrypted data (D1 rows can be up to 2 MB)
const DAY = 86_400_000, KEEP = 180 * DAY;   // a synced copy no device has opened for 6 months is deleted

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const made = new WeakSet();   // databases whose table is known to exist

export async function onRequest({ request, env }) {
  const origin = request.headers.get("origin");
  if (origin && !ORIGINS.test(origin) && origin !== new URL(request.url).origin) return json({ error: "Not allowed." }, 403);
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!/^[0-9a-f]{64}$/.test(id)) return json({ error: "Bad sync id." }, 400);
  if (!env.DB) return json({ error: "Sync isn't set up on the server yet." }, 503);
  const db = env.DB;
  if (!made.has(db)) { await db.prepare("CREATE TABLE IF NOT EXISTS sync (id TEXT PRIMARY KEY, data TEXT NOT NULL, version INTEGER NOT NULL, updated INTEGER NOT NULL)").run(); made.add(db); }
  const current = () => db.prepare("SELECT data, version FROM sync WHERE id = ?").bind(id).first();

  const now = Date.now();
  if (request.method === "GET") {   // opening the app counts as using it (marked at most once a day)
    await db.prepare("UPDATE sync SET updated = ? WHERE id = ? AND updated < ?").bind(now, id, now - DAY).run();
    const row = await current();
    return row ? json(row) : json({ error: "Nothing synced with this code." }, 404);
  }
  if (request.method === "DELETE") {
    await db.prepare("DELETE FROM sync WHERE id = ?").bind(id).run();
    return json({ ok: true });
  }
  if (request.method !== "PUT") return json({ error: "Use GET, PUT or DELETE." }, 405);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Send JSON." }, 400); }
  const { data, version } = body || {};
  if (typeof data !== "string" || !data || data.length > MAX_DATA || !/^[A-Za-z0-9+/=]+$/.test(data)) return json({ error: "Bad data." }, 400);
  if (!Number.isInteger(version) || version < 0) return json({ error: "Bad version." }, 400);
  await db.prepare("DELETE FROM sync WHERE updated < ?").bind(now - KEEP).run();   // (no cron on Pages: tidy up on saves)
  const res = version === 0
    ? await db.prepare("INSERT INTO sync (id, data, version, updated) VALUES (?, ?, 1, ?) ON CONFLICT(id) DO NOTHING").bind(id, data, now).run()
    : await db.prepare("UPDATE sync SET data = ?, version = version + 1, updated = ? WHERE id = ? AND version = ?").bind(data, now, id, version).run();
  if (res.meta.changes === 1) return json({ version: version + 1 });
  const row = await current();   // someone else saved first (or it was deleted): send what's there now
  return row ? json(row, 409) : json({ error: "Nothing synced with this code." }, 404);
}
