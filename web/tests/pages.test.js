// The website's pages stay in step with the printer data: every supported printer is listed, by name, where search
// engines can read it (printers.html), and the home page's count is right. Run: node --test web/tests
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs"), path = require("path");
const WEB = path.join(__dirname, ".."), G = require(path.join(WEB, "gcode.js"));
const read = f => fs.readFileSync(path.join(WEB, f), "utf8");
const names = G.PRINTER_GROUPS.filter(([v]) => v !== "Other").flatMap(([, n]) => n);
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

test("printers.html lists every supported printer as plain HTML, and nothing else", () => {
  const html = read("printers.html"), listed = [...html.matchAll(/<li><h3>(.*?)<\/h3>/g)].map(m => m[1]);
  assert.deepEqual(listed, names.map(esc), "re-run: node web/tools/printer-page.js");
  assert.match(html, new RegExp(`<h1>Handwriting on ${names.length} 3D printers</h1>`));
  assert.match(html, /<link rel="canonical" href="https:\/\/handplot\.org\/printers">/);
});

test("the home page links the list and gives the right count; the sitemap has the page", () => {
  const index = read("index.html");
  assert.match(index, new RegExp(`<h2>Works with ${names.length} printers</h2>`), "re-run: node web/tools/printer-page.js");
  assert.ok(index.includes('href="/printers"') && index.includes('href="#printers"'));
  assert.ok(read("sitemap.xml").includes("<loc>https://handplot.org/printers</loc>"));
});

test("app.html loads each script by its current version, so browsers can't keep running an old copy", () => {
  const { stamped, PAGE } = require(path.join(WEB, "tools", "stamp.js")), html = fs.readFileSync(PAGE, "utf8");
  assert.equal((html.match(/<script src="[\w-]+\.js\?v=\w{8}">/g) || []).length, 8);
  assert.ok(html === stamped(html), "a script changed: run node web/tools/stamp.js");
});

// Every tag opened is closed, in order. A missing </div> once nested each setting card in the guide inside the one
// before, so they got narrower and narrower down to a word a line.
const VOID = new Set("area base br col embed hr img input link meta source track wbr".split(" "));
function tagProblems(html) {
  const out = [], stack = [], blank = m => m.replace(/[^\n]/g, " ");
  const src = html.replace(/<!--[\s\S]*?-->/g, blank).replace(/<(script|style|textarea)\b[^>]*>[\s\S]*?<\/\1>/gi, blank);
  const line = i => src.slice(0, i).split("\n").length;
  for (const m of src.matchAll(/<(\/?)([a-zA-Z][\w-]*)\b[^>]*?(\/?)>/g)) {
    const tag = m[2].toLowerCase();
    if (VOID.has(tag) || m[3]) continue;
    if (!m[1]) { stack.push([tag, line(m.index)]); continue; }
    const at = stack.map(t => t[0]).lastIndexOf(tag);
    if (at < 0) { out.push(`line ${line(m.index)}: </${tag}> closes nothing`); continue; }
    for (const [o, l] of stack.splice(at).slice(1)) out.push(`line ${l}: <${o}> is never closed (</${tag}> on line ${line(m.index)} comes first)`);
  }
  return out.concat(stack.map(([o, l]) => `line ${l}: <${o}> is never closed`));
}

test("every page closes each tag it opens, in order", () => {
  const pages = fs.readdirSync(WEB).filter(f => f.endsWith(".html"));
  assert.ok(pages.length >= 4);
  for (const f of pages) assert.deepEqual(tagProblems(read(f)), [], f);
  // the check itself: the guide as it was with the missing </div>
  const broken = read("index.html").replace(/(<h3>Mistakes<\/h3>.*?<span class="def">[^<]*<\/span><\/div>)<\/div>/, "$1");
  assert.notEqual(broken, read("index.html"));
  assert.match(tagProblems(broken).join("\n"), /<div> is never closed \(<\/section> on line \d+ comes first\)/);
  assert.deepEqual(tagProblems("<ul><li>a<li>b</ul>"), ["line 1: <li> is never closed (</ul> on line 1 comes first)", "line 1: <li> is never closed (</ul> on line 1 comes first)"]);
  assert.deepEqual(tagProblems("<p>a</p></div>"), ["line 1: </div> closes nothing"]);
});

// moved.js in a fake browser: the old address passes on only this browser's own saved keys, never a #moved= from the link
function runMoved({ host, hash = "", referrer = "", stored = {} }) {
  const vm = require("vm"), store = new Map(Object.entries(stored));
  let to = null;
  const location = { hostname: host, pathname: "/app", search: "", hash, replace: u => { to = u; } };
  vm.runInNewContext(read("moved.js"), { location, document: { referrer, documentElement: { style: {} } }, history: { replaceState() {} },
    localStorage: { getItem: k => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) } });
  return { to, store };
}

test("moved.js: a link can't plant settings through an old address", () => {
  const planted = "#moved=" + encodeURIComponent(JSON.stringify({ "hw.settings": '{"printer":{"model":"Custom"}}' }));
  // nothing saved at the old address: the link's #moved= is dropped on the way, a normal #anchor is kept
  assert.equal(runMoved({ host: "www.handplot.org", hash: planted }).to, "https://handplot.org/app");
  assert.equal(runMoved({ host: "www.handplot.org", hash: "#printers" }).to, "https://handplot.org/app#printers");
  // this browser's own saved keys still move
  const own = runMoved({ host: "www.handplot.org", hash: planted, stored: { "hw.toured": "true" } }).to;
  assert.equal(own, "https://handplot.org/app#moved=" + encodeURIComponent(JSON.stringify({ "hw.toured": "true" })));
  // at handplot.org: only from an old address, only the keys it sends, never over what is already there
  const home = h => runMoved({ host: "handplot.org", hash: "#moved=" + encodeURIComponent(JSON.stringify(h)), referrer: "https://www.handplot.org/" }).store;
  assert.equal(home({ "hw.toured": "true" }).get("hw.toured"), "true");
  assert.equal(home({ "hw.other": "x" }).has("hw.other"), false);
  assert.equal(runMoved({ host: "handplot.org", hash: "#moved=" + encodeURIComponent('{"hw.toured":"true"}'), referrer: "https://evil.example/" }).store.size, 0);
});

test("downloads.html: every file it offers is there, and is the current pen holder file (re-run tools/downloads-page.js after changing one)", () => {
  const html = read("downloads.html"), crypto = require("crypto");
  const links = [...html.matchAll(/(?:href|src)="\/(downloads\/[^"]+)"/g)].map(m => m[1]);
  assert.ok(links.length >= 19);
  for (const l of links) assert.ok(fs.existsSync(path.join(WEB, l)), l);
  const hash = f => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const sources = new Set(walk(path.join(WEB, "..", "pen-holder", "spring-version")).map(hash));
  for (const d of ["pen-holders", "pictures"]) for (const f of fs.readdirSync(path.join(WEB, "downloads", d)))
    assert.ok(sources.has(hash(path.join(WEB, "downloads", d, f))), `downloads/${d}/${f} differs from its file in pen-holder/spring-version`);
});
