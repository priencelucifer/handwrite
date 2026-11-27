// Independent G-code simulator: knows only physical facts, not gcode.js's maths. Throws on any violation.
// independent of gcode.js: sample the segment finely (0.05 mm), so a line through a keep-out is caught
function segmentHits(ax, ay, bx, by, k) {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 0.05));
  for (let i = 0; i <= n; i++) { const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t; if (x >= k[0] && x <= k[2] && y >= k[1] && y <= k[3]) return true; }
  return false;
}

const assert = require("node:assert");
// Independent physical facts, in the printer's own coordinates: [x0, y0, x1, y1 (where the nozzle may go), max Z,
// nozzle keep-outs, dialect, firmware, pause command]. Bambu Lab by hand; every other printer straight from OrcaSlicer's data
// (printers.js), not from gcode.js's converted table, so the shift into the printer's coordinates is checked too.
const FACTS = {
  "Bambu Lab A1": [0, 0, 256, 256, 256, [], "bambu", "bambu", ""], "Bambu Lab A1 mini": [0, 0, 180, 180, 180, [], "bambu", "bambu", ""],
  "Bambu Lab P1P / P1S": [0, 0, 256, 256, 250, [[0, 0, 18, 28]], "bambu", "bambu", ""], "Bambu Lab P2S": [0, 0, 256, 256, 256, [], "bambu", "bambu", ""],
  "Bambu Lab X1 Carbon / X1E": [0, 0, 256, 256, 250, [[0, 0, 18, 28]], "bambu", "bambu", ""],
};
for (const list of Object.values(require("../printers.js")))
  for (const [name, [x0, y0, x1, y1, z, fw, keep, pause]] of Object.entries(list)) if (!FACTS[name]) FACTS[name] = [x0, y0, x1, y1, z, keep, "generic", fw, pause];
const LINE_OK = /^(;[^\n]*|G90|G21|G28|G28 W|M104 S0|M140 S0|G4 [SP]\d+|M17|M400 S1|M400 U1|M0|M25|M226|M601|PAUSE|M1006 S1|M1006 W|M1006 A\d+ B\d+ L\d+ C\d+ D\d+ M\d+ E\d+ F\d+ N\d+|G29\.2 S1|G29 A1? X\d+\.\d\d Y\d+\.\d\d I\d+\.\d\d J\d+\.\d\d|G29|M420 S1 Z0|M555 X\d+\.\d\d Y\d+\.\d\d W\d+\.\d\d H\d+\.\d\d|BED_MESH_CALIBRATE|BED_MESH_PROFILE LOAD=default|G[01]( X-?\d+\.\d\d Y-?\d+\.\d\d)?( Z-?\d+\.\d\d)?( F\d+)?)$/;
// Bed levelling: only on printers whose maker's own start G-code levels the bed (Bambu Studio's; OrcaSlicer's profiles),
// with the same command on the firmware it belongs to. [method, firmware, printers, its lines in order]: after probing,
// both heaters off again; Marlin and Buddy also M420 S1 Z0 (correction at every height). "G28": the MK3S levels as it
// homes, and homes without levelling as G28 W.
const OFF = [/^M104 S0$/, /^M140 S0$/];
const LEVELS = [
  ["G29 A1", /^bambu$/, /^Bambu Lab A1( mini)?$/, [/^G29\.2 S1$/, /^G29 A1 X/, ...OFF]],
  ["G29 A", /^bambu$/, /^Bambu Lab (P1P \/ P1S|X1 Carbon \/ X1E)$/, [/^G29\.2 S1$/, /^G29 A X/, ...OFF]],
  ["G29", /^marlin2?$/, /^(Anycubic Kobra Neo|Artillery (Genius Pro|Hornet|Sidewinder X2)|BIQU BX|Creality Ender-3 V2 Neo|Eryone ER20|Wanhao D12-300|WEMAKE3D (PhoenixProV1|TinyBotV1))$/,
    [/^G29$/, ...OFF, /^M420 S1 Z0$/]],
  ["M420 S1", /^marlin2?$/, /^(Anycubic Kobra 2 Neo|Creality Ender-3 S1 Plus|Elegoo Neptune( 2| 2D| 2S| 3| 3 Max| 3 Plus| 3 Pro| X)?|Sovol SV06( Plus)?|Wanhao D9-[345]00 MK[123]( BLTouch kit)?)$/,
    [/^M420 S1 Z0$/]],
  ["BED_MESH_CALIBRATE", /^klipper$/, /^(Creality Ender-3 V3 KE|Elegoo Centauri( Carbon)? 2|Eryone Thinker X400|Goofoo GP1|Qidi (X-Max 3|X-Max 4|X-Plus 3|X-Plus 5|X-Smart 3)|TwoTrees SK1|Wanhao France D12 (230|300|500) PRO SMARTPAD .+)$/,
    [/^BED_MESH_CALIBRATE$/, ...OFF]],
  ["BED_MESH_PROFILE LOAD=default", /^klipper$/, /^(FlyingBear S1|InfiMech TX( Hardened Steel Nozzle)?|Vzbot (235|330) AWD)$/, [/^BED_MESH_PROFILE LOAD=default$/]],
  ["M555", /^marlin2$/, /^Prusa (MINI( IS)?|MK3\.5|MK4S?( HF| MMU3( HF)?)?|XL|CORE One( HF| L| L HF| MMU3)?)$/, [/^M555 X/, /^G29$/, ...OFF, /^M420 S1 Z0$/]],
  ["G28", /^marlin$/, /^Prusa MK3S$/, []],
];
/** The bed levelling a printer's maker uses: [method, its lines], or undefined. */
function levelOf(model) {
  const hit = LEVELS.find(([, fw, re]) => re.test(model));
  if (!hit) return undefined;
  assert.match(FACTS[model][7], hit[1], `${model}: ${hit[0]} on ${FACTS[model][7]} firmware`);
  return [hit[0], hit[3]];
}

/** Simulate a G-code file; throws on any violation. s: the settings it was made from (for z, paper, offsets).
 *  opts.reach: a reach check (no pen, no paper): nothing may be drawn and no paper or pen pause is needed. */
function simulate(gcode, s, opts = {}) {
  const model = s.printer.model;
  const [X0, Y0, X1, Y1, bz, keepouts, dialect, , ownPause] = FACTS[model] || (model === "Custom" ? [0, 0, s.printer.bed_x, s.printer.bed_y, s.printer.bed_z, [], "generic"] : []);
  assert.ok(dialect, `unknown printer ${model}`);
  // Bambu's own pause (M400 U1) warms the nozzle beside the pen holder: only in a file the user asked for it in
  const pauseCmd = dialect === "bambu" ? (s.printer.wait_resume === true ? "M400 U1" : "") : ownPause;
  const { offset_x: ox, offset_y: oy } = s.printer;
  // Pauses: Bambu's G4 S (seconds); everywhere else G4 P (ms), since Klipper ignores S and would not wait at all.
  const pauses = [...gcode.matchAll(/^G4 ([SP])(\d+)$/gm)].map(m => [m[1], +m[2]]);
  if (dialect === "generic") {
    assert.ok(!/^G21$/m.test(gcode) && pauses.every(([u]) => u === "P"), `${model}: G21 or a G4 S in a file for this firmware`);
    if (!opts.reach) for (const sec of [s.printer.paper_pause_s, s.printer.pen_pause_s])
      assert.ok(pauses.some(([, v]) => v === Math.round(sec) * 1000), `${model}: no ${sec} s pause (as G4 P${Math.round(sec) * 1000})`);
  } else if (!opts.reach) for (const sec of [s.printer.paper_pause_s, s.printer.pen_pause_s])
    assert.ok(pauses.some(([u, v]) => u === "S" && v === Math.round(sec)), `${model}: no ${sec} s pause`);
  const zd = +s.printer.z_draw.toFixed(2), zl = +s.printer.z_lift.toFixed(2); // as written in the file
  // extra pressure: at most this much below the writing height, and only toward the front of where the pen was clamped
  const press = s.printer.press_bottom || 0;
  let clampY = null, downY = null; // where the pen was clamped; where the current stroke's pen-down happened
  const dry = s.printer.dry_run === true ? 8 : 0; // a dry run draws 8 mm above the writing height: the pen never touches
  const pw = s.paper.width, ph = s.paper.height; // already oriented by the caller
  const level = levelOf(model);
  let heatersOn = new Set(), pending = [], levelled = false, homed = false, heaterOff = false, x = null, y = null, z = null, shift = 0, draws = 0, firstMotionAfterHome = null;
  const lines = gcode.split("\n");
  assert.strictEqual(lines.pop(), "", "file ends with a newline");
  for (const [n, line] of lines.entries()) {
    const where = `line ${n + 1}: ${line}`;
    assert.match(line, LINE_OK, `malformed ${where}`);
    const pass = /^; PASS \d+ of \d+: paper slid (-?\d+) mm/.exec(line);
    if (pass) shift = +pass[1];
    if (line.startsWith("; attach the pen") && clampY === null) clampY = y;
    if (line.startsWith(";")) continue;
    heatersOn.delete(line); // M104 S0 / M140 S0 after a pause
    if (line === "G28" || line === "G28 W") {
      assert.ok(line === "G28" || (level && level[0] === "G28"), `G28 W on a printer that doesn't level as it homes ${where}`);
      homed = true; continue;
    }
    if (!pending.length && /^(G29|M420|M555|BED_MESH_)/.test(line)) { // after homing with the heater off, before the head goes anywhere (no paper, no pen yet)
      assert.ok(level && level[1].length && !opts.reach && homed && heaterOff && x === null && !levelled, `bed levelling where it can't be ${where}`);
      pending = level[1].slice(); levelled = true;
    }
    if (pending.length) { // then exactly the maker's own steps, nothing else in between: no move before the heaters are back off
      assert.match(line, pending.shift(), `not this printer's levelling ${where}`);
      const a = /^(?:G29 A1?|M555) X(\S+) Y(\S+) [IW](\S+) [JH](\S+)$/.exec(line);
      if (a) {
        const [lx, ly, li, lj] = a.slice(1).map(Number);
        assert.ok(li > 0 && lj > 0 && lx >= X0 && ly >= Y0 && lx + li <= X1 + 1e-9 && ly + lj <= Y1 + 1e-9, `levelling off the bed ${where}`);
        for (const ko of keepouts) assert.ok(lx > ko[2] || lx + li < ko[0] || ly > ko[3] || ly + lj < ko[1], `levelling over a keep-out ${where}`);
      }
      continue;
    }
    if (line === "M104 S0") { heaterOff = true; continue; } // the only temperature command allowed: nozzle heater off
    if (/^(M0|M25|M226|M601|PAUSE|M400 U1)$/.test(line)) { // a pause till the user resumes: the printer's own, before the pen is in or between pages, well clear of the paper
      assert.ok(line === pauseCmd && !opts.reach && (draws > 0 || clampY === null) && z >= zd + 10 - 1e-9, `pause where it can't be ${where}`);
      heatersOn = new Set(["M104 S0", "M140 S0"]); // its pause routine may warm them: both off again before the head moves
      continue;
    }
    if (line.startsWith("M1006 A")) { // motor music: never while the pen may be on the paper; notes in a sane range
      assert.ok(z === null || z > zd + 1e-9 || draws === 0, `sound with the pen on the paper ${where}`);
      const ch = [...line.matchAll(/[ACE](\d+) [BDF](\d+) [LMN](\d+)/g)].map(m => m.slice(1).map(Number));
      for (const [n, d, v] of ch) // each channel; Bambu's own tunes go down to MIDI 37 and use 0 durations on resting channels
        assert.ok((n === 0 || (n >= 36 && n <= 84)) && d <= 200 && v <= 100, `odd note ${where}`);
      assert.ok(ch.length === 3 && Math.max(...ch.map(c => c[1])) > 0, `tune line without a duration ${where}`);
      continue;
    }
    if (line.startsWith("M")) continue;
    const m = Object.fromEntries([...line.matchAll(/([XYZF])(-?\d+(?:\.\d+)?)/g)].map(a => [a[1], +a[2]]));
    if (line.startsWith("G4")) { assert.ok(+line.slice(4) >= 0, where); continue; }
    if (!line.startsWith("G0") && !line.startsWith("G1")) continue;
    assert.ok(!heatersOn.size, `moving after a pause before both heaters are off again ${where}`);
    assert.ok(homed, `motion before homing: ${where}`);
    assert.ok(heaterOff, `motion before the nozzle heater is switched off: ${where}`);
    if (firstMotionAfterHome === null) firstMotionAfterHome = m;
    if ("F" in m) assert.ok(m.F > 0 && m.F <= 12000, `feed ${where}`);
    if ("Z" in m) {
      z = m.Z;
      assert.ok(z >= zd - press - 1e-9, `nozzle below writing height ${where}`);
      if (!("X" in m)) downY = y;
      assert.ok(z >= 2 && z <= bz, `Z outside the printer ${where}`);
    }
    if ("X" in m) {
      const px0 = x, py0 = y; // where the nozzle was: the whole straight line must stay out of the keep-outs
      x = m.X; y = m.Y;
      if (px0 !== null && px0 !== undefined) for (const ko of keepouts) assert.ok(!segmentHits(px0, py0, x, y, ko), `move cuts through a keep-out ${where}`);
      assert.ok(z !== null, `XY move before any Z move ${where}`);
      assert.ok(x >= X0 && x <= X1 && y >= Y0 && y <= Y1, `nozzle off the bed ${where}`);
      for (const ko of keepouts) assert.ok(!(x >= ko[0] && x <= ko[2] && y >= ko[1] && y <= ko[3]), `nozzle in keep-out ${where}`);
      if (dry) assert.ok(z >= zd + dry - press - 1e-9, `dry run: a move with the pen near the paper ${where}`);
      if (line.startsWith("G0")) assert.ok(z >= zl + dry - 1e-9 || draws === 0, `travel with the pen down ${where}`);
      else {
        assert.ok(z <= zd + dry + 1e-9 && z >= zd + dry - press - 1e-9, `drawing move not at writing height ${where}`);
        assert.ok(zd + dry - z <= press * Math.max(0, Math.min(1, (clampY - downY) / s.paper.height)) + 0.011, // deeper only in front of where it was clamped
          `pen pressed down behind its clamping point ${where}`);
        draws++;
      }
      if (z <= zd + 1e-9) { // pen touches: must be over the plate AND on the paper (for this pass)
        const px = x - X0 + ox, py = y - Y0 + oy; // the paper's position is measured from the bed's front-left corner
        assert.ok(px >= 0 && px <= X1 - X0 && py >= 0 && py <= Y1 - Y0, `pen off the plate ${where}`);
        const left = s.paper.x, front = s.paper.y + shift;
        assert.ok(px >= left - 1e-6 && px <= left + pw + 1e-6 && py >= front - 1e-6 && py <= front + ph + 1e-6, `pen off the paper ${where}`);
      }
    }
  }
  assert.ok(homed, "never homed");
  assert.ok(!pending.length, "levelling left unfinished");
  if (opts.reach) assert.strictEqual(draws, 0, "a reach check draws nothing");
  assert.ok("Z" in firstMotionAfterHome && firstMotionAfterHome.Z >= zd + 10, "first move after homing must lift");
  assert.ok(z >= zl, "file ends with the pen up");
  return draws;
}

module.exports = { simulate, levelOf };
