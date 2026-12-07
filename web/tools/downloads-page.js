// Writes web/downloads.html, the pen holder downloads, and copies the files it offers from pen-holder/spring-version into
// web/downloads/pen-holders (the site serves web/ only). Run after changing a pen holder: node web/tools/downloads-page.js
const fs = require("fs"), path = require("path");
const { page, esc, SITE, WEB } = require("./page-shell.js");
const SRC = path.join(WEB, "..", "pen-holder", "spring-version");
const OUT = path.join(WEB, "downloads", "pen-holders"), PICS = path.join(WEB, "downloads", "pictures");
const REPO = "https://github.com/priencelucifer/handwrite/blob/main/pen-holder/spring-version/";

// served name: [file in pen-holder/spring-version, what it is]
const FILES = {
  "spring-pen-holder-PETG.stl": ["PETG/spring-pen-holder-PETG.stl", "Pen holder, PETG"],
  "spring-pen-holder-PETG.step": ["PETG/spring-pen-holder-PETG.step", "Pen holder, PETG"],
  "spring-pen-holder-PLA.stl": ["PLA/spring-pen-holder-PLA.stl", "Pen holder, PLA"],
  "spring-pen-holder-PLA.step": ["PLA/spring-pen-holder-PLA.step", "Pen holder, PLA"],
  "a1-backplate-for-screws.stl": ["backplate/backplate-for-screws.stl", "Backplate for the A1"],
  "a1-backplate-for-screws.step": ["backplate/backplate-for-screws.step", "Backplate for the A1"],
  "kobra-2-neo-mount.stl": ["kobra-2-neo/kobra-mount.stl", "Mount for the Kobra 2 Neo"],
  "kobra-2-neo-mount.step": ["kobra-2-neo/kobra-mount.step", "Mount for the Kobra 2 Neo"],
  "kobra-2-neo-one-piece-PETG.stl": ["kobra-2-neo/kobra-one-piece-PETG.stl", "Holder and mount in one, PETG"],
  "kobra-2-neo-one-piece-PETG.step": ["kobra-2-neo/kobra-one-piece-PETG.step", "Holder and mount in one, PETG"],
  "kobra-2-neo-one-piece-PETG-ready-to-print.3mf": ["kobra-2-neo/kobra-one-piece-PETG-ready-to-print.3mf", "Ready to print on the Bambu Lab A1, PETG"],
  "kobra-2-neo-one-piece-PLA.stl": ["kobra-2-neo/kobra-one-piece-PLA.stl", "Holder and mount in one, PLA"],
  "kobra-2-neo-one-piece-PLA.step": ["kobra-2-neo/kobra-one-piece-PLA.step", "Holder and mount in one, PLA"],
  "kobra-2-neo-one-piece-PLA-ready-to-print.3mf": ["kobra-2-neo/kobra-one-piece-PLA-ready-to-print.3mf", "Ready to print on the Bambu Lab A1, PLA"],
  "a1-two-part-PETG-ready-to-print.3mf": ["a1-two-part/a1-two-part-PETG-ready-to-print.3mf", "Ready to print on the Bambu Lab A1, PETG"],
  "a1-two-part-holder-PETG.stl": ["a1-two-part/a1-two-part-holder-PETG.stl", "Pen holder that slides on, PETG"],
  "a1-two-part-holder-PETG.step": ["a1-two-part/a1-two-part-holder-PETG.step", "Pen holder that slides on, PETG"],
  "a1-two-part-backplate-PETG.stl": ["a1-two-part/a1-two-part-backplate-PETG.stl", "Backplate it slides onto, PETG"],
  "a1-two-part-backplate-PETG.step": ["a1-two-part/a1-two-part-backplate-PETG.step", "Backplate it slides onto, PETG"],
  "a1-two-part-PLA-ready-to-print.3mf": ["a1-two-part/a1-two-part-PLA-ready-to-print.3mf", "Ready to print on the Bambu Lab A1, PLA"],
  "a1-two-part-holder-PLA.stl": ["a1-two-part/a1-two-part-holder-PLA.stl", "Pen holder that slides on, PLA"],
  "a1-two-part-holder-PLA.step": ["a1-two-part/a1-two-part-holder-PLA.step", "Pen holder that slides on, PLA"],
  "a1-two-part-backplate-PLA.stl": ["a1-two-part/a1-two-part-backplate-PLA.stl", "Backplate it slides onto, PLA"],
  "a1-two-part-backplate-PLA.step": ["a1-two-part/a1-two-part-backplate-PLA.step", "Backplate it slides onto, PLA"],
  "knob-long.stl": ["a1-two-part/knob-long.stl", "Knob that clamps the pen"],
  "knob-long.step": ["a1-two-part/knob-long.step", "Knob that clamps the pen"],
  "thumbscrew-knob.stl": ["kobra-2-neo/thumbscrew.stl", "Knob that clamps the pen"],
  "thumbscrew-knob.step": ["kobra-2-neo/thumbscrew.step", "Knob that clamps the pen"],
};
const PICTURES = { // served name: [file, alt text]
  "a1-screw-on.png": ["backplate/fitted-outside.png", "The pen holder screwed onto its backplate, seen from the front"],
  "kobra-screw-on.png": ["kobra-2-neo/kobra-fitted.png", "The pen holder on its mount, on the Kobra 2 Neo's print head, from three sides"],
  "kobra-one-piece.png": ["kobra-2-neo/kobra-one-piece-fitted.png", "The one-piece holder on the Kobra 2 Neo's print head, from three sides, with the knob in front"],
  "a1-two-part.png": ["a1-two-part/a1-two-part-fitted.png", "The two-part holder slid up onto its backplate, seen from the front"],
};
const KIND = { ".stl": ["STL", "to print"], ".step": ["STEP", "to change in Fusion, FreeCAD, Onshape, SolidWorks or any CAD"], ".3mf": ["3MF", "Bambu Studio project, every setting made"] };

const PRINTERS = [["a1", "Bambu Lab A1"], ["kobra-2-neo", "Anycubic Kobra 2 Neo"]];
const FILAMENTS = [["petg", "PETG"], ["pla", "PLA"]];
const INSERTS = [["inserts", "Yes, I have them"], ["no-inserts", "No: print everything"]];

const SETUP = `<li>In Handplot's <b>Printer settings</b>: <b>Pause 2: attach the pen</b> 120 s, and <b>Pen-up height</b> = your writing height + the hex key's size + 1 mm.</li>
          <li>The pen sits in a different place from Elli's Plotter, so run the <a href="/#calibrate">pen offset test</a> once.</li>`;
const PRESSURE = fil => `<li>At pause 2, slide a hex key into the 1 mm gap above the pillar beside the pen block, clamp the pen touching the paper, then pull the key out.
            The key sets the pressure: ${fil === "pla" ? "1.5 mm about 50 g, 2 mm about 75 g, 2.5 mm about 100 g (no bigger in PLA)" : "1.5 mm about 50 g, 2 mm about 70 g, 2.5 mm about 95 g, 3 mm about 115 g"}.</li>`;
const SCREWS = ["5 × M3 heat-set inserts (the holes are 4.8 mm wide and 6 mm deep)", "2 × M3 × 16 socket-head screws, for the pen clamp",
  "3 × M3 × 12 socket-head screws, to fit the holder", "Hex keys or drill bits: 2.5 mm for the screws, 1.5 to 3 mm to set the pressure"];

function combo(printer, fil, ins) {
  const F = fil.toUpperCase();
  if (printer === "a1" && ins === "no-inserts") return {
    title: `Bambu Lab A1, two part, ${F}`,
    picture: "a1-two-part.png",
    files: [`a1-two-part-${F}-ready-to-print.3mf`, `a1-two-part-holder-${F}.stl`, `a1-two-part-holder-${F}.step`, `a1-two-part-backplate-${F}.stl`,
      `a1-two-part-backplate-${F}.step`, "knob-long.stl", "knob-long.step"],
    need: ["Nothing to buy: no inserts or screws, and the knob that clamps the pen is printed too", "A hex key or drill bit, 1.5 to 3 mm, to set the pressure"],
    steps: `<li>Easiest: open the ready-to-print 3MF in Bambu Studio and print it on the A1, holder, backplate and knob together. Or slice the STLs: holder front face down,
            backplate grooved face down, no supports, knob with 5 walls. Print the holder and backplate in ${F}: the springs and the latch are sized for it.</li>
          <li><b>No supports, and brim off on the holder.</b> Its pen block is 0.35 mm from the frame, and a brim or supports would weld it solid. (The 3MF already has them off.)</li>
          <li>Clip the backplate onto the print head like any A1 backplate. Slide the holder up onto it from below, its two tongues in the backplate's two grooves: it clicks, then push on until it stops.
            To take it off, pull it straight down. Steady it with your other hand when you pull a cap off a pen.</li>
          <li>Screw the knob into the front of the pen block, holding the block, not the pen. Slide pens in from the top.</li>
          <li>At pause 2, slide a hex key into the 1 mm gap above the pillar beside the pen block, clamp the pen touching the paper, then pull the key out.
            The key sets the pressure: ${fil === "pla" ? "1.5 mm about 50 g, 2 mm about 65 g, 2.5 mm about 85 g, 3 mm about 100 g" : "1.5 mm about 40 g, 2 mm about 50 g, 2.5 mm about 65 g, 3 mm about 80 g"}.</li>
          <li>In Handplot's <b>Printer settings</b>: <b>Pause 2: attach the pen</b> 120 s, and <b>Pen-up height</b> = your writing height + the hex key's size + 2 mm.</li>
          <li>The pen sits in a different place from Elli's Plotter, so run the <a href="/#calibrate">pen offset test</a> once.</li>`,
    readme: REPO + "a1-two-part/README.md",
  };
  if (ins === "inserts") {
    const a1 = printer === "a1";
    return {
      title: `${a1 ? "Bambu Lab A1" : "Anycubic Kobra 2 Neo"}, screw-on, ${F}`,
      picture: a1 ? "a1-screw-on.png" : "kobra-screw-on.png",
      files: [`spring-pen-holder-${F}.stl`, `spring-pen-holder-${F}.step`, ...(a1 ? ["a1-backplate-for-screws.stl", "a1-backplate-for-screws.step"] : ["kobra-2-neo-mount.stl", "kobra-2-neo-mount.step"])],
      need: SCREWS,
      steps: `<li>Print the holder front face down and the ${a1 ? "backplate outer face down" : "mount front face down"}, on a normal 0.20 mm profile.
            Print the holder in ${F}: its springs are sized for it.</li>
          <li><b>No supports, no brim.</b> Nothing needs them, and on the holder they'd fill the 1 mm gaps round the pen block and weld it.</li>
          <li>Press the five inserts with a soldering iron. Put a 1.5 mm hex key behind the pen block while you press its two, so the springs don't take the push.</li>
          <li>${a1 ? "Screw the holder onto the backplate from inside, then clip the backplate onto the print head like Elli's." : "Screw the holder onto the mount from behind, then slide the mount onto the print head from the front until it stops."}</li>
          ${PRESSURE(fil)}
          ${SETUP}`,
      readme: a1 ? REPO + "README.md" : REPO + "kobra-2-neo/README.md",
    };
  }
  return {
    title: `Anycubic Kobra 2 Neo, one piece, ${F}`,
    picture: "kobra-one-piece.png",
    files: [`kobra-2-neo-one-piece-${F}-ready-to-print.3mf`, `kobra-2-neo-one-piece-${F}.stl`, `kobra-2-neo-one-piece-${F}.step`, "thumbscrew-knob.stl", "thumbscrew-knob.step"],
    need: ["Nothing to buy: the knob that clamps the pen is printed too", "A hex key or drill bit, 1.5 to 3 mm, to set the pressure"],
    steps: `<li>Easiest: open the ready-to-print 3MF in Bambu Studio and print it on the A1, holder and knob together. Or slice the STLs: holder front face down,
            no supports, knob with 5 walls.</li>
          <li><b>No supports, and brim off on the holder.</b> On the first layer the pen block is 1 mm from the frame, and a brim or supports would weld it solid. (The 3MF already has them off.)</li>
          <li>Snap or cut off the four thin round tabs at the bottom corners: they only hold the tall part to the bed while it prints.</li>
          <li>Slide it onto the print head from the front until it stops. Screw the knob into the front of the pen block, holding the block, not the pen.</li>
          ${PRESSURE(fil)}
          ${SETUP}`,
    readme: REPO + "kobra-2-neo/README.md#no-inserts-one-piece",
  };
}

const kb = n => n >= 1e6 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;
const pngSize = f => { const b = fs.readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

// copy the files, then refuse to write a page that offers a file it doesn't have
fs.rmSync(path.join(WEB, "downloads"), { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(PICS, { recursive: true });
for (const [name, [src]] of Object.entries(FILES)) fs.copyFileSync(path.join(SRC, src), path.join(OUT, name));
for (const [name, [src]] of Object.entries(PICTURES)) fs.copyFileSync(path.join(SRC, src), path.join(PICS, name));

const combos = [];
for (const [p, pn] of PRINTERS) for (const [f] of FILAMENTS) for (const [i] of INSERTS) combos.push([`${p}-${f}-${i}`, combo(p, f, i), [p, f, i]]);
const used = new Set(combos.flatMap(([, c]) => c.files || []));
for (const n of Object.keys(FILES)) if (!used.has(n)) throw new Error(`${n} is copied but no choice offers it`);

const sections = combos.map(([id, c, [p, f, i]]) => {
  const pic = c.picture && (() => { const [w, h] = pngSize(path.join(PICS, c.picture));
    return `      <img src="/downloads/pictures/${c.picture}" width="${w}" height="${h}" alt="${esc(PICTURES[c.picture][1])}" loading="lazy">`; })();
  const files = c.files && c.files.map(n => { const ext = path.extname(n), [k, use] = KIND[ext], size = fs.statSync(path.join(OUT, n)).size;
    return `          <li><a href="/downloads/pen-holders/${n}" download><span class="k">${k}</span><b>${esc(FILES[n][1])}</b><small>${esc(use)} · ${kb(size)}</small></a></li>`; }).join("\n");
  return `    <section class="combo" id="${id}" data-printer="${p}" data-filament="${f}" data-inserts="${i}" aria-labelledby="${id}-h">
      <h2 id="${id}-h">${esc(c.title)}</h2>
${c.files ? `${pic}
      <div class="cols">
        <div>
          <h3>Files</h3>
          <ul class="files">
${files}
          </ul>
          <h3>You need</h3>
          <ul class="need">
${c.need.map(n => `            <li>${esc(n)}</li>`).join("\n")}
          </ul>
        </div>
        <div>
          <h3>Make it</h3>
          <ol class="steps">
          ${c.steps}
          </ol>
          <p class="more"><a href="${c.readme}">Full instructions, tests and pictures on GitHub →</a></p>
        </div>
      </div>` : `      ${c.body}`}
    </section>`;
}).join("\n");

const select = (id, label, opts) => `      <label>${label}
        <select id="${id}">
${opts.map(([v, t]) => `          <option value="${v}">${esc(t)}</option>`).join("\n")}
        </select>
      </label>`;

const title = "Download a 3D printed pen holder for the Bambu Lab A1 and Anycubic Kobra 2 Neo: STL and STEP | Handplot";
const desc = "A sprung pen holder for writing and drawing with a 3D printer: the pen gives on two printed springs, so it presses evenly. STL, STEP and 3MF files, in PETG or PLA, screw-on, one piece or two part with no screws.";
const ld = { "@context": "https://schema.org", "@type": "WebPage", name: "Pen holder downloads", url: SITE + "downloads", description: desc,
  isPartOf: { "@type": "WebSite", name: "Handplot", url: SITE },
  breadcrumb: { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Handplot", item: SITE }, { "@type": "ListItem", position: 2, name: "Downloads", item: SITE + "downloads" }] } };

const html = page({ slug: "downloads", title, desc, ld, heading: "downloads",
  note: "Generated by tools/downloads-page.js. Don't edit: re-run the tool.",
  css: `  .pick { display: none; position: sticky; top: 64px; z-index: 5; padding: 14px 0; background: var(--bg); border-bottom: 1px solid var(--line); }
  .js .pick { display: block; }
  @media (max-width: 699px) { .pick { position: static; } } /* three menus stacked would cover a quarter of a phone's screen */
  .pick .wrap { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 10px 16px; }
  .pick label { display: grid; gap: 6px; font-weight: 600; font-size: 14px; }
  .pick select { width: 100%; height: 44px; padding: 0 12px; border: 1px solid var(--field); border-radius: var(--r-sm); background: var(--surface); color: var(--text); font: 16px var(--font-sans); }
  .pick select:focus { outline: 2px solid var(--focus); outline-offset: 1px; }
  .combo { padding: 28px 0 8px; border-top: 1px solid var(--line); margin-top: 28px; }
  .js .combo { border-top: 0; margin-top: 0; }
  .combo h2 { margin: 0 0 16px; font: 400 30px/1.2 var(--font-display); }
  .combo h3 { margin: 22px 0 10px; font: 600 15px/1.35 var(--font-sans); }
  .combo img { display: block; width: auto; max-width: 100%; height: auto; max-height: 360px; border-radius: var(--r-md); background: #2e3440; }
  .combo p { max-width: 68ch; }
  .cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 8px 40px; }
  .files { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
  .files a { display: grid; grid-template-columns: auto 1fr; column-gap: 12px; padding: 10px 14px; background: var(--surface); border: 1px solid var(--line);
    border-radius: var(--r-md); color: var(--text); text-decoration: none; }
  .files a:hover { border-color: var(--accent); }
  .files .k { grid-row: span 2; align-self: center; min-width: 44px; padding: 4px 0; border-radius: var(--r-sm); background: var(--accent-soft); color: var(--accent);
    font: 600 12px/1.4 var(--font-mono); text-align: center; }
  .files b { font-weight: 600; font-size: 15px; }
  .files small { font: 12.5px/1.5 var(--font-mono); color: var(--text-3); }
  .need, .steps { margin: 0; padding-left: 22px; }
  .need li, .steps li { margin: 0 0 8px; }
  .more { margin: 18px 0 0; }`,
  main: `  <div class="wrap intro">
    <p class="kicker">Downloads</p>
    <h1>Pen holders to print</h1>
    <p class="lead">A sprung pen holder for writing with your 3D printer. The pen sits in a small block hung on two thin printed springs, so it gives
      when it touches the paper and presses with the same gentle force on every letter, while staying upright. Pick your printer, your filament and
      whether you have heat-set inserts, and get the files: STL to print, STEP to change it in any CAD program.</p>
    <p class="note"><b>Not printed yet by anyone but the computer.</b> Every part was checked in CAD, in a 3D strength simulation and in the slicer,
      but these exact files haven't been printed. Tell us how yours comes out on <a href="https://discord.gg/knwsvtPMGE">Discord</a>.</p>
  </div>
  <form class="pick" id="pick" aria-label="Choose your pen holder" onsubmit="return false"><div class="wrap">
${select("printer", "Printer", PRINTERS)}
${select("filament", "Filament", FILAMENTS)}
${select("inserts", "Heat-set inserts and M3 screws?", INSERTS)}
  </div></form>
  <div class="wrap" id="choices" aria-live="polite">
${sections}
    <div class="cta"><a class="btn primary lg" href="/app">Open the app</a> <a class="btn lg" href="/#holder">About pen holders</a></div>
  </div>`,
  script: `// choose a pen holder: shows the one matching the three menus, and keeps the choice in the address (#kobra-2-neo-pla-no-inserts)
(() => {
  const menus = ["printer", "filament", "inserts"].map(id => document.getElementById(id));
  const combos = [...document.querySelectorAll(".combo")];
  const show = () => {
    const id = menus.map(m => m.value).join("-");
    for (const c of combos) c.hidden = c.id !== id;
    history.replaceState(null, "", "#" + id);
  };
  const from = combos.find(c => c.id === location.hash.slice(1));
  if (from) for (const m of menus) m.value = from.dataset[m.id];
  for (const m of menus) m.addEventListener("change", show);
  show();
})();` });

fs.writeFileSync(path.join(WEB, "downloads.html"), html);
console.log(`wrote downloads.html: ${combos.length} choices, ${Object.keys(FILES).length} files`);
