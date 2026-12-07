<div align="center">

# Handplot

**Real-looking handwriting from your 3D printer.**

Type some text, pick a handwriting, and get G-code that writes it with a pen on your 3D printer: Bambu Lab, Prusa,
Creality, Voron and 400+ more.
It runs in your browser, works offline, and needs no install.

**Use it now: [handplot.org](https://handplot.org)**

![Tests](https://img.shields.io/badge/tests-62_passing-2ea043)
![Runs in the browser](https://img.shields.io/badge/runs_in-the_browser-1b2a6b)
![Printers](https://img.shields.io/badge/printers-Bambu_Lab_%2B_400%2B_from_OrcaSlicer-e08a00)
[![Discord](https://img.shields.io/badge/Discord-join_the_chat-5865F2?logo=discord&logoColor=white)](https://discord.gg/knwsvtPMGE)

<img src="docs/images/app.png" alt="Handplot: text on the left, a handwritten page on the printer's build plate on the right" width="900">

</div>

## Why

Pen-plotter tools usually write with a font. Even with a few versions of each letter, it looks like a font:
letters never join, they connect the same way every time, and the lines are perfectly straight.

Handplot uses a neural network trained on real pen strokes ([Graves, 2013](https://arxiv.org/abs/1308.0850)).
It draws every word stroke by stroke, so letters join, vary and lift like a person's. Each line also wanders a bit,
and word gaps are never the same twice.

<p align="center"><img src="docs/images/sample-page.png" alt="A sample page written by Handplot" width="420"></p>

## Features

- **45 handwriting styles**, neat to casual, based on 13 real writers.
- **Neatness, line wobble, letter size, word and line spacing** controls. Gaps vary randomly around the average you set.
- **Mistakes** (off by default): a few words started wrong or misspelt (by ear, like a pen does: *hapened*, *beleive*),
  written as a word that sounds the same (*right* for *write*), begun with the next word, or the last word written again;
  crossed out, then written right. A false start often stops in the middle of a letter, and a word the writer can't
  spell comes out the same wrong way on every page. Now and then a small word is
  left out and added above the line with a caret, or part of a letter is gone over again to make it clearer. As with a person, the count varies from page to page around the
  setting. Switch each kind on or off (**Crossed out**, **Scribbled out**, **Forgotten words**, **Letters gone over**),
  and click a word in the preview to give it a mistake, take one away or try another. With **Code** on, only names made
  of letters get a slip, never a symbol, a number or a line's first word, and no word is left out.
- **No two copies alike**: letters vary within each word (a little wider, taller or more upright than the next), the
  words you write most are written a little faster and looser, and each page comes out a little different as a whole
  (size, spacing, slant, where it starts). Each line wanders gently, ends where it ends (a word may run on toward the
  edge), and now and then a tall letter lightly touches a tail of the line above. A letter's sign-off (*With love,*) goes to the right and the name under it is
  signed: bigger, leaning more, rising a little. Each word's neatness also varies, and long texts loosen toward the end
  like a tiring hand.
- **Live preview** of the page on your printer's build plate. Drag the paper to where it will sit.
- **Long text** flows onto page 2, 3, … (up to 50). Save one page or all of them as a zip.
- **Save all pages in one file** (the main button once text runs onto a second page): the bed is levelled and the pen clamped once. After each page the pen lifts to the back
  of the plate (a sliding bed comes forward) while you put in a new sheet. Printers with a pause that waits until
  resumed use it (Klipper `PAUSE`, Prusa `M601`, Marlin `M0` or `M25`, Duet `M226`), then switch both heaters off again;
  Bambu Lab printers, and any without one, wait a set time instead (Printer settings, Between pages), with Bambu's tune.
  Bambu's own pause (`M400 U1`) warms the nozzle, right beside the pen holder, so it's only used if you switch on
  **Pause until I resume** (Printing). That switch also makes placing the paper wait until you resume (the head may move
  away meanwhile, so place it by the preview). Attaching the pen stays timed: the head must stay put over the paper.
- **Lined paper**: pick the ruling and every line of writing sits on a printed line, right of the margin line.
- **Underlines and a second pen**: `_like this_` is underlined by hand, `*like this*` is written with a second pen after a pen change.
  A `*` or `_` on its own, as in `5 * 3`, is simply written.
- **Code for programming assignments**: turn on **Code** and every line and indent stays as typed (the **Indent** slider
  sets how far each tab goes in). Digits and the symbols the model never learned (`# < > { } [ ] = + * / _ & |` and
  more) are drawn by hand in the page's own slant and size, each one a little different, like real handwriting.
- **Header and page numbers** at the top of every sheet, written afresh each time.
- **Edit any word or line**: click it in the preview to drag it, resize it, give it another handwriting or write it again, or add
  words after it (or a line under it).
  The rest of the page stays as it is, and moved words are still checked against the paper and the pen's reach.
- **Dry run** (the pen stays 8 mm above the paper) and **start again from line N** when a pen runs dry mid-page.
- **Reach check**: a file to run with no pen and no paper. The head visits the far corners of the page's writing at
  pen-up height, slowly, so you can see the pen holder clears the bed clips, wiper and frame on a new printer.
- **Bed levelling** on 79 printers (Bambu Lab A1s, P1, X1; Prusa MK3S, MK4, MINI, XL, CORE One; Qidi, Elegoo Neptune 3s and
  more): right after homing, with the pen out and the nozzle cold, the printer levels its bed the way its maker's own
  start G-code does, so the pen presses the same all over the page. See [Bed levelling](#bed-levelling).
- **Press harder toward the bottom**: on any printer, the pen goes a little lower line by line, for a bed that sits
  lower toward the front.
- **Pen offset test**: print two marks, measure them with a ruler, and the app works out where your pen sits.
- **Safety first**: every move is checked against your printer's bed before the file is saved (see [Safety](#safety)).
- **Printer sounds** (A1, A1 mini, P2S): Bambu's own start and finish tunes, plus a tune when it's time to place the paper or attach the pen.
- **Private**: everything runs on your computer. Your text and handwriting never leave the browser.

## Quick start

1. Open **[handplot.org](https://handplot.org)**, or download **`Handwrite-web.zip`** from the
   [latest release](https://github.com/priencelucifer/handwrite/releases/latest), unzip it and double-click **`Handwrite.html`**.
2. It runs in Edge, Chrome, Firefox or Safari, and works offline once loaded.
3. Type your text, pick a handwriting, choose your printer and paper.
4. Click **Save G-code** and send the file to the printer like any other plain `.gcode` file.

You need a pen holder on the print head. Handplot is set up for [**Plotter** by Elli](https://makerworld.com/en/models/1247876-plotter#profileId-1269790) (A1 and A1 mini, Stabilo pens),
free on MakerWorld. Or print one of the [spring pen holders](pen-holder/spring-version/README.md) here, for the A1 and the
Anycubic Kobra 2 Neo, with screws or with none ([two part](pen-holder/spring-version/a1-two-part/README.md)); pick
yours on [handplot.org/downloads](https://handplot.org/downloads).

The first time, open **Printer settings** and set your pen heights and [pen offset](#calibrate-the-pen-offset).

## Printing a page

> [!IMPORTANT]
> Take the pen **out** of the holder before you start, and leave the plate empty. The printer homes first, and homing
> (and bed levelling, where it's on) touches the nozzle or the printer's probe to the plate.

1. **Bed levelling** (where it's on): after homing, the printer levels the bed under where it will write, about a minute. Keep the plate empty until it's done.
2. **Pause 1:** the head rises and stops over where the first letter goes. Now put the paper where the preview shows it and tape it down.
   With **Pause until I resume** on, the printer waits until you resume it instead of a set time.
3. **Pause 2:** the head lowers. Slide the pen down until it touches the paper, then clamp it.
4. It writes the page. With sounds on, the A1, A1 mini and P2S play a tune at each pause and when it's done.

Do a dry run first, and stay with the printer the first time.

## Calibrate the pen offset

The pen sits a little to the side of the nozzle. The app needs to know by how much, so the writing lands where the
preview shows it and the pen never runs off the edge of the plate.

With the [Plotter holder](https://makerworld.com/en/models/1247876-plotter#profileId-1269790) the offset is **X 1, Y −25 mm**, and that's the
default, so you can skip this. For any other holder:

1. In **Printer settings → Pen offset**, click **Save offset test G-code** and run it.
2. Push an A4 sheet into the **top-left (far-left) corner** of the plate, with its top and left edges against the plate's edges.
3. The pen draws a long line and a short mark. Measure how far the long line is below the paper's top edge,
   and how far the short mark is from its left edge.
4. Type both numbers in and click **Save**. The offset fills in by itself.

## Supported printers and paper

| Printers | Paper |
|---|---|
| Bambu Lab A1, A1 mini, P1P / P1S, P2S, X1 Carbon / X1E (checked by hand) | A4, A5, A6, US Letter, 4×6 in card |
| 400+ more from [OrcaSlicer](https://github.com/OrcaSlicer/OrcaSlicer)'s profiles: Prusa, Creality, Voron, Elegoo, Qidi, Anycubic, Sovol, … | |
| Custom (any bed size) | Custom (any size), portrait or landscape |

The G-code is plain and BambuPlot-style. It was developed on an A1; the other Bambu models use the same commands and
bed sizes from Bambu's specs. For every other printer, its printable area, height, bed keep-out areas and firmware come
from OrcaSlicer's printer profiles (`web/tools/orca-printers.js` builds `web/printers.js` from them, then
`web/tools/printer-page.js` writes the [supported printers page](https://handplot.org/printers)). Klipper printers get
pauses as `G4 P` (milliseconds), which every firmware here reads, and no `G21`. Round (delta) beds, belt printers and
printers that need their own file format are left out.

## Bed levelling

**Printing → Level the bed first** (on by default) is offered only where the printer's maker levels the bed in its own
start G-code (Bambu Studio's for Bambu, OrcaSlicer's profiles for the rest). Handplot sends that same command, after
homing and before the paper and pen go in, with the nozzle cold, and never saves anything to the printer:

| Printers | Command |
|---|---|
| Bambu Lab A1, A1 mini / P1P, P1S, X1 | `G29.2 S1`, then `G29 A1` / `G29 A` over the writing only |
| Prusa MK4, MK4S, MK3.5, MINI, XL, CORE One (Buddy firmware) | `M555` (the writing's area), then `G29` |
| Prusa MK3S | levels as it homes (`G28`); off: `G28 W` |
| Marlin printers that probe every print (Ender-3 V2 Neo, Sidewinder X2, Kobra Neo, …) | `G29` |
| Marlin printers with a saved mesh (Elegoo Neptune 3s, Sovol SV06, Wanhao D9, …) | `M420 S1` (no movement) |
| Klipper printers that probe (Qidi X-Plus 3 / X-Max 3, Ender-3 V3 KE, Centauri Carbon 2, …) | `BED_MESH_CALIBRATE` |
| Klipper printers with a saved mesh (Vzbot, FlyingBear S1, InfiMech TX) | `BED_MESH_PROFILE LOAD=default` |

On Marlin and Prusa, `M420 S1 Z0` keeps the correction on at the pen's writing height (Marlin usually fades it out by
10 mm; this lasts until the printer restarts). After probing, both heaters are switched off again in case the firmware
warmed them. Left out: Lulzbot (its probe needs a hot, wiped nozzle), tool changers, Bambu's newer printers (OrcaSlicer
has no Bambu start code for them), and printers whose levelling happens inside their own start macro (Voron, Creality
K1, Elegoo Neptune 4, …): there, use **Press harder toward the bottom** in Printer settings.

## Safety

A wrong move can crash the print head, so the G-code is checked in layers before it is saved:

- **Settings** are range-checked. A pen-up height too close to the paper, a writing height too high for the printer,
  or borders too big for the page are refused with a plain message.
- **Every pen-down point** must be on the paper and where the pen can reach without leaving the plate, taking the pen offset into account.
- **Every coordinate written to the file** is checked once more against the bed and the P1/X1 filament-cutter corner.
- **The nozzle heater is switched off** right after homing, so the hotend stays cold next to the pen holder, and nothing
  ever heats it.
- **Bed levelling** runs only before the head moves anywhere (no paper, no pen yet), only as that printer's maker does
  it, and is never saved (no `M500` or `SAVE_CONFIG`).
- **Pauses that wait until resumed** come only before the pen is in or between pages, with the pen well clear of the
  paper, and both heaters are switched off again after each. Bambu's own pause is written only when you asked for it.
- **Tests** run the output through an independent G-code simulator, including 4,000 random settings, papers, offsets,
  lined paper, dry runs, pen changes and bed levelling on every method.

If something is unsafe, the app refuses to save and says why. Each file starts with a comment naming the printer it is for.

## How it works

```mermaid
flowchart LR
  A[Your text] --> B[Handwriting model<br/>LSTM + attention + MDN]
  S[Style: preset or<br/>your sentence] --> B
  B --> C[Words as pen strokes]
  C --> D[Page layout<br/>wobble, spacing, no overlaps]
  D --> E[Safety checks<br/>bed, cutter, pen offset]
  E --> F[G-code]
```

- [`engine.js`](web/engine.js) is a JavaScript port of the handwriting model. It runs in Web Workers, each writing four
  words at once so the model's weights are read from memory once for all four, and is tested against the NumPy
  reference in [`python/model.py`](python/model.py).
- Your style works by *priming*: the model first reads strokes of a sentence written in that style, then continues in it.
- [`gcode.js`](web/gcode.js) lays words into lines and pages, keeps lines from touching, applies the pen offset, and writes the G-code.

## Project layout

```text
web/              the website: index.html is the guide, app.html the app (Guide.html and Handwrite.html in the zip)
  app.js          interface, preview, saving
  engine.js       handwriting model (runs in Web Workers)
  gcode.js        page layout, pen offset, safety checks, G-code writer
  weights.js      model weights        (generated by tools/build-bundles.js)
  styles.js       built-in styles      (generated by tools/build-bundles.js)
  tests/          node:test suites and an independent G-code simulator
  tools/          bundle, fixture, guide-handwriting and packaging scripts
python/           NumPy reference model and the original desktop / command-line app
docs/images/      screenshots
```

## Development

No build step: edit the files in `web/` and reload the page. After changing a script, run `node web/tools/stamp.js` so browsers fetch the new copy (a test checks). Tests need [Node.js](https://nodejs.org) 20 or newer:

```bash
node --test web/tests/gcode.test.js web/tests/engine.test.js web/tests/pages.test.js web/tests/layout.test.js
```

`layout.test.js` opens every page in Edge or Chrome (whichever is installed) at eight screen sizes, from a 320 px phone
to a 1920 px desktop, with every folded part open, and fails on squeezed text, sideways scrolling, anything off the
screen, overlapping cards, cut-off labels, broken images or script errors. To see the pages yourself:
`node web/tools/layout-check.js --shots shots` saves a screenshot of each. `pages.test.js` checks every tag is closed.
Both run before every push once you turn on the hook: `git config core.hooksPath .githooks`.

Build the zip for a release:

```bash
python web/tools/package.py
```

The [`python/`](python/) folder holds the older desktop and command-line version; see its [README](python/README.md).

## Limits

- The model writes letters and `! " ' ( ) , - . : ; ?`; the app draws digits, `# < > { } [ ] = + * / \ % & | ^ ~ _ @ $` and
  capital Q, X and Z itself. Accented letters (é è ê ë à â ç ï î ô ù û ñ ä ö ü and their capitals) are written with
  the accent added as a pen stroke of its own, in the web and desktop apps. Other characters are skipped. The app lists
  any it skipped.
- A word occasionally comes out garbled. Click **New version** to write the page again.

## Credits

- Model and weights: [sjvasquez/handwriting-synthesis](https://github.com/sjvasquez/handwriting-synthesis), trained on
  [IAM-OnDB](https://fki.tic.heia-fr.ch/databases/iam-on-line-handwriting-database) (academic-use data).
- Inference ported from [tibordp/kurvengefahr](https://github.com/tibordp/kurvengefahr) (GPL-2.0).
- G-code conventions from [Joep648/BambuPlot](https://github.com/Joep648/BambuPlot).
- Start and finish tunes copied from the printer profiles in [Bambu Studio](https://github.com/bambulab/BambuStudio) (AGPL-3.0).
- Printer bed sizes, heights, keep-out areas, firmware and each maker's bed levelling command from [OrcaSlicer](https://github.com/OrcaSlicer/OrcaSlicer)'s printer profiles (AGPL-3.0).

There is no license file yet. Because of the GPL-2.0 and AGPL-3.0 code and the academic-use training data, check them
before sharing this beyond personal use.
