// The frame every generated page shares: head, the site's styles, header, menu and footer, all taken from index.html
// so the pages stay one product. Used by printer-page.js and downloads-page.js.
const fs = require("fs"), path = require("path");
const WEB = path.join(__dirname, "..");
const SITE = "https://handplot.org/";
const { stamped } = require("./stamp.js");
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// slug: the page's address (printers -> /printers); its menu tile is marked as the current page
function page({ slug, title, desc, ld, note, heading, css, main, script }) {
  const index = fs.readFileSync(path.join(WEB, "index.html"), "utf8");
  // the site's shared design tokens and base styles, taken from the guide so the pages stay one product
  const shared = index.slice(index.indexOf("  /* ---------- 1. shared tokens"), index.indexOf("  /* ---------- 3. guide"));
  const icon = /<link rel="icon"[^>]*>/.exec(index)[0];
  // the same menu as the guide (its styles, markup and script), with the guide's section links pointing back to it and this page marked as the current one
  const menuCss = index.slice(index.indexOf("  /* menu: "), index.indexOf("  /* menu end */"));
  const menuStart = index.indexOf('<div class="menu-back"');
  const menuHtml = index.slice(menuStart, index.indexOf("</nav>", menuStart) + 6)
    .replace(/href="#/g, 'href="/#').replace('class="drawer guide-nav"', 'class="drawer"')
    .replace(`class="drawer-tile" href="/${slug}"`, `class="drawer-tile" href="/${slug}" aria-current="page"`);
  const jsStart = index.indexOf("// menu: the hamburger opens"), menuJs = index.slice(jsStart, index.indexOf("\n})();", jsStart) + 6);
  if (!menuCss.includes(".drawer {") || !menuHtml.includes('aria-current="page"') || !menuJs.includes('getElementById("menuBtn")'))
    throw new Error("index.html's menu changed: update page-shell.js");
  return stamped(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script src="moved.js"></script>
<!-- ${note} -->
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${slug}">
<meta name="author" content="Ricky Kashyap">
<meta name="theme-color" content="#3b5bdb">
${icon}
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="robots" content="max-image-preview:large">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Handplot">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${SITE}${slug}">
<meta property="og:image" content="${SITE}guide-app.png">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
<style>
${shared}
  /* ---------- 3. ${heading} ---------- */
  html { scroll-padding-top: 80px; }
  body { margin: 0; background: var(--bg); color: var(--text); font: 400 16px/1.6 var(--font-sans); -webkit-font-smoothing: antialiased; }
  a { color: var(--accent); }
  .wrap { width: min(1120px, 100% - 32px); margin: 0 auto; }
  header.top { position: sticky; top: 0; z-index: 10; background: color-mix(in srgb, var(--bg) 88%, transparent); backdrop-filter: blur(10px); border-bottom: 1px solid var(--line); }
  .bar { display: flex; align-items: center; gap: 16px; height: 64px; }
  .brand { display: inline-flex; align-items: center; gap: 10px; color: var(--text); text-decoration: none; font: 400 22px var(--font-display); }
  .brand svg { color: var(--accent); }
  .top-cta { margin-left: auto; }
${menuCss}  .intro { padding: 56px 0 24px; }
  .kicker { margin: 0 0 10px; font: 650 12px/1 var(--font-sans); letter-spacing: .16em; text-transform: uppercase; color: var(--text-3); }
  h1 { margin: 0 0 16px; font: 400 clamp(34px, 5vw, 56px)/1.08 var(--font-display-xl); letter-spacing: -.01em; }
  .lead { max-width: 68ch; margin: 0 0 14px; font-size: 18px; color: var(--text-2); }
  .note { max-width: 72ch; margin: 18px 0 0; padding: 14px 18px; border-left: 2px solid var(--brass); background: color-mix(in srgb, var(--surface) 60%, transparent); }
${css}
  .cta { margin: 48px 0 0; padding: 36px 0; border-top: 1px solid var(--line); }
  footer { padding: 64px 0 36px; background: var(--bg-band); border-top: 1px solid var(--line); }
  .foot-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 6px 24px; margin-bottom: 20px; }
  .foot-title { margin: 0; font: 400 28px/1.2 var(--font-display); letter-spacing: -.01em; color: var(--text); }
  .foot-sub { margin: 0; font-size: 14px; color: var(--text-3); }
  .credit-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr)); gap: 12px; margin: 0; padding: 0; list-style: none; }
  .credit-cards a { display: block; height: 100%; padding: 16px 18px; background: var(--surface); border: 1px solid var(--line); border-radius: var(--r-md);
    color: var(--text); text-decoration: none; transition: border-color var(--d1), transform var(--d2) var(--e-out), box-shadow var(--d2); }
  .credit-cards a:hover { border-color: var(--line-strong); transform: translateY(-2px); box-shadow: var(--sh-2); }
  .credit-cards .k { display: block; font: 650 11px/1.3 var(--font-sans); letter-spacing: .14em; text-transform: uppercase; color: var(--text-3); }
  .credit-cards .n { display: block; margin-top: 10px; font: 400 19px/1.25 var(--font-display); overflow-wrap: anywhere; }
  .credit-cards .r { display: block; margin-top: 4px; font: 12.5px/1.45 var(--font-mono); color: var(--text-3); }
  .foot-bottom { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px 24px; margin-top: 40px; padding-top: 24px; border-top: 1px solid var(--line); }
  .foot-made { margin: 0; font-size: 15px; color: var(--text-2); }
  .foot-made b { color: var(--text); font-weight: 600; }
  .foot-links { display: flex; flex-wrap: wrap; gap: 8px; margin: 0; padding: 0; list-style: none; }
  .foot-links a { display: inline-flex; align-items: center; justify-content: center; height: 40px; padding: 0 16px; border: 1px solid var(--line-strong); border-radius: var(--r-pill);
    background: var(--surface); color: var(--text); font-size: 14px; text-decoration: none; white-space: nowrap; transition: border-color var(--d1), color var(--d1); }
  .foot-links a:hover { border-color: var(--accent); color: var(--accent); }
  @media (max-width: 600px) {
    footer { padding-top: 48px; }
    .credit-cards { gap: 10px; }
    .credit-cards a { padding: 13px 16px; }
    .credit-cards .n { margin-top: 6px; font-size: 18px; }
    .foot-bottom { margin-top: 32px; }
    .foot-links { display: grid; grid-template-columns: 1fr 1fr; width: 100%; } /* two even rows, no button left alone */
    .foot-links li:last-child:nth-child(odd) { grid-column: 1 / -1; }
    .foot-links a { width: 100%; }
  }
</style>
</head>
<body>
<script>document.documentElement.classList.add("js")</script>
<header class="top">
  <div class="wrap bar">
    <a class="brand" href="/"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>Handplot</a>
    <a class="btn primary small top-cta" href="/app">Open the app</a>
    <button class="menu-btn" id="menuBtn" type="button" aria-label="Menu" aria-expanded="false" aria-controls="menu">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
    </button>
  </div>
</header>
${menuHtml}
<main>
${main}
</main>
<footer>
  <div class="wrap">
    <div class="foot-head">
      <h2 class="foot-title" id="credits">Built on open work</h2>
      <p class="foot-sub">Handplot stands on these projects. Thank you.</p>
    </div>
    <ul class="credit-cards" aria-labelledby="credits">
      <li><a href="https://github.com/sjvasquez/handwriting-synthesis"><span class="k">Handwriting model</span><span class="n">handwriting-synthesis</span><span class="r">by sjvasquez, trained on IAM-OnDB</span></a></li>
      <li><a href="https://github.com/tibordp/kurvengefahr"><span class="k">Inference code</span><span class="n">kurvengefahr</span><span class="r">by tibordp</span></a></li>
      <li><a href="https://github.com/Joep648/BambuPlot"><span class="k">G-code conventions</span><span class="n">BambuPlot</span><span class="r">by Joep648</span></a></li>
      <li><a href="https://github.com/bambulab/BambuStudio"><span class="k">Printer tunes</span><span class="n">Bambu Studio</span><span class="r">by Bambu Lab</span></a></li>
      <li><a href="https://github.com/OrcaSlicer/OrcaSlicer"><span class="k">Printer data</span><span class="n">OrcaSlicer</span><span class="r">by the OrcaSlicer team, AGPL-3.0</span></a></li>
    </ul>
    <div class="foot-bottom">
      <p class="foot-made">Made by <b>Ricky Kashyap</b></p>
      <ul class="foot-links" aria-label="Links">
        <li><a href="https://rickykashyap.top/" rel="me noopener">Portfolio</a></li>
        <li><a href="https://www.linkedin.com/in/ricky-kashyap-7b776723a" rel="me noopener">LinkedIn</a></li>
        <li><a href="https://github.com/priencelucifer" rel="me noopener">GitHub</a></li>
        <li><a href="https://github.com/priencelucifer/handwrite">Source code</a></li>
        <li><a href="https://discord.gg/knwsvtPMGE">Discord</a></li>
      </ul>
    </div>
  </div>
</footer>
<script>
"use strict";
${menuJs}
${script}
</script>
<script src="chat.js"></script>
</body>
</html>
`);
}

module.exports = { page, esc, SITE, WEB };
