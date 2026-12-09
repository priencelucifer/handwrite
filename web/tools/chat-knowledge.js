// Builds chat/knowledge.js: what the "Ask about Handplot" helper (functions/api/ask.js) answers from. The site's pages,
// the current pen holders' READMEs and tools/chat-facts.md, cut into short pieces, each with a title and a link.
// Run after changing any of them: node web/tools/chat-knowledge.js (web/tests/chat.test.js fails while it's stale).
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..", ".."), WEB = path.join(ROOT, "web");
const OUT = path.join(ROOT, "chat", "knowledge.js");
const SITE = "https://handplot.org", REPO = "https://github.com/priencelucifer/handwrite/blob/main/";
const MAX = 1400;                                   // characters a piece: a few pieces fit one question's context

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " ", rarr: "→", larr: "←", times: "×", minus: "−", mdash: "—", ndash: "–", deg: "°", middot: "·", hellip: "…", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”" };
const text = h => h.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " ")
  .replace(/&(#?\w+);/g, (m, e) => ENT[e] ?? (e[0] === "#" ? String.fromCodePoint(+e.slice(1)) : m)).replace(/\s+/g, " ").trim();

// long text: cut at sentence ends into pieces of at most MAX
function cut(t) {
  const out = []; let cur = "";
  for (const s of t.split(/(?<=[.!?:])\s+(?=[A-Z0-9“"(])/)) {
    if (cur && cur.length + s.length > MAX) { out.push(cur); cur = ""; }
    cur = cur ? cur + " " + s : s;
  }
  return cur ? out.concat(cur) : out;
}

// a page: one piece per h2/h3/summary heading, linked to the nearest id above it
function page(file, url) {
  let h = fs.readFileSync(path.join(WEB, file), "utf8");
  h = h.replace(/<(script|style|svg|nav|header|template)\b[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ");
  h = h.slice(Math.max(0, h.search(/<body\b/i)));
  const parts = h.split(/(?=<(?:h1|h2|h3|summary)\b)/i), out = [];
  let h2 = "", pos = 0;
  for (const p of parts) {
    const m = /^<(h1|h2|h3|summary)\b[^>]*>([\s\S]*?)<\/\1>/i.exec(p);
    const before = h.slice(0, pos + (m ? m[0].length : 0)); pos += p.length;
    const ids = [...before.matchAll(/<(?:section|h1|h2|h3|details|article|div)\b[^>]*\bid="([^"]+)"/g)];
    const anchor = ids.length ? "#" + ids[ids.length - 1][1] : "";
    const head = m ? text(m[2]) : "";
    if (m && /^h[12]$/i.test(m[1])) h2 = head;
    const title = !m ? "" : /^h[12]$/i.test(m[1]) ? head : `${h2}: ${head}`;
    const body = text(m ? p.slice(m[0].length) : p);
    if (body.length < 20 && !m) continue;
    for (const t of cut(body)) out.push({ title: title || file, url: url + anchor, text: `${head ? head + ". " : ""}${t}` });
  }
  return out;
}

// a markdown file: one piece per heading (#, ## or ###), linked to it on GitHub (or to `url` for files not on GitHub)
const slug = s => s.toLowerCase().replace(/[^\w\- ]/g, "").replace(/ /g, "-");
function markdown(rel, label, url) {
  const md = fs.readFileSync(path.join(ROOT, rel), "utf8").replace(/<[^>]+>/g, " ").replace(/!\[[^\]]*\]\([^)]*\)/g, "");
  const out = []; let head = "", buf = [];
  const flush = () => {
    const t = buf.join(" ").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*`|]/g, " ").replace(/\s+/g, " ").trim();
    if (t.length >= 20) for (const c of cut(t)) out.push({ title: head && head !== label ? `${label}: ${head}` : label, url: url || REPO + rel + (head ? "#" + slug(head) : ""), text: `${head ? head + ". " : ""}${c}` });
    buf = [];
  };
  for (const line of md.split(/\r?\n/)) {
    const m = /^#{1,3}\s+(.*)/.exec(line);
    if (m) { flush(); head = m[1].trim(); } else buf.push(line);
  }
  flush();
  return out;
}

function build() {
  return [
    ...markdown("web/tools/chat-facts.md", "About Handplot", SITE + "/"),
    ...page("index.html", SITE + "/"),
    ...page("app.html", SITE + "/app"),
    ...page("downloads.html", SITE + "/downloads"),
    ...page("printers.html", SITE + "/printers"),
    ...markdown("pen-holder/spring-version/a1-two-part/README.md", "A1 two-part pen holder"),
    ...markdown("pen-holder/spring-version/kobra-2-neo/README.md", "Kobra 2 Neo pen holder"),
    ...markdown("README.md", "Handplot on GitHub"),
  ].map(p => ({ ...p, title: p.title.slice(0, 120) }));
}

const source = () => `// Made by web/tools/chat-knowledge.js from the site's pages and the pen holder READMEs. Don't edit: re-run it.\nexport default ${JSON.stringify(build(), null, 0).replace(/},{/g, "},\n{")};\n`;
if (require.main === module) {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const s = source(); fs.writeFileSync(OUT, s);
  console.log(`wrote chat/knowledge.js: ${build().length} pieces, ${(s.length / 1024).toFixed(0)} KB`);
}
module.exports = { source, OUT };
