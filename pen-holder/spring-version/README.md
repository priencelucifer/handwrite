# Spring pen holder and backplate for the Bambu Lab A1 (for Elli's Plotter): PETG and PLA versions

The pen is held firmly in a small block. The block hangs on two thin printed leaf springs, one above it and one below,
which form a parallelogram. When the pen touches the paper it can give upward, so it presses with an even, gentle force
instead of being driven into the page. The parallelogram keeps the pen upright as it moves. The springs are 7.5 mm deep,
so the pen can't swing sideways or front to back. Nothing slides, so there's no friction to make the pressure jumpy.

This version **screws onto the backplate. Nothing slides.** It has no rails: its flat back sits against the backplate's
outer face, and three M3 screws from inside the backplate hold it there. It comes with its own backplate,
`backplate/backplate-for-screws.stl`, which clips onto the A1's toolhead and has the three screw holes built in.

**Inspired by and made for [Elli's Plotter](https://makerworld.com/en/models/1247876) on MakerWorld.** This holder is
a new design, and so is the backplate here. Only the measurements that make it fit the printer were taken from her
backplate: the outline, wall heights, clips, tabs and clearance hole. None of her files are included here.

**Anycubic Kobra 2 Neo:** the same holder screws onto a mount that clips onto the Kobra's print head. See
[kobra-2-neo/](kobra-2-neo/README.md).

**No inserts or screws (A1):** the holder and the backplate printed as one part, with the pen clamped by a printed knob
and longer springs: up to 8 mm of travel and about 40 to 185 g of pressure (PETG). See
[a1-one-piece/](a1-one-piece/README.md).

**No inserts or screws, two parts (A1 and Kobra 2 Neo):** a slim backplate clips onto the toolhead and the holder slides
up onto it on two dovetails until a printed latch clicks; pull it down to take it off. Long springs, a printed knob and
a jaw that holds the pen down toward its tip. See [a1-two-part/](a1-two-part/README.md), and for the Kobra
[kobra-2-neo/](kobra-2-neo/README.md#two-part-no-inserts-or-screws).

There are two versions because PLA is stiffer than PETG. The PLA springs are longer, so both press about the same.

| | PETG | PLA |
|---|---|---|
| Folder | `PETG/` | `PLA/` |
| Spring length | 34 mm | 40 mm |
| Size (W × H × D) | 43.5 × 40 × 26.5 mm | 46 × 40 × 26.5 mm |
| Pressure per mm the pen gives | about 48 g | about 51 g |

## You need

- 5 × M3 heat-set inserts (your 4.8 × 6 mm ones): two for the pen clamp, three for mounting.
- 2 × **M3 × 16** socket-head screws for the pen clamp (M3 × 20 works too).
- 3 × **M3 × 12** socket-head screws for mounting.
- Hex keys: 2.5 mm for the screws, plus 1.5 mm and 2 mm ones (drill bits of those sizes work too). They hold the pen
  block while you press the inserts and set the pressure (see [Assembly](#assembly) and
  [Setting the pressure](#setting-the-pressure)).
- The backplate printed from `backplate/backplate-for-screws.stl` (see [Backplate](#backplate)).

## Files (in each folder)

- `spring-pen-holder-<material>.stl`: already lying in its print orientation, front face down and the flat back up.
- `spring-pen-holder-<material>.step`: CAD, standing as it sits on the printer (pen axis = Z, front = +Y).
- `preview-front.png`, `preview-iso.png`, `preview-back.png`.
- [`SIMULATION.md`](SIMULATION.md): all the simulated data (pressure per mm, stress, steadiness, sensitivity), and
  `simulation/`: the scripts (Python with numpy and scipy) and `results.csv`. Run `python para2.py` for the table below.
- [`TESTING.md`](TESTING.md): every test run on these files before printing (the whole part in 3D, assembly and
  handling loads, the spring ends, the slicer, Handplot), what it changed, and the checks to do once it's printed.

## Backplate

`backplate/` has the backplate this holder screws onto:

- `backplate-for-screws.stl` and `.step` (the STEP is editable CAD).
- `preview-inside.png`, `preview-outside.png`, and `fitted-inside.png` / `fitted-outside.png` with the PETG holder in
  place.

It's a new design made for this holder:

- **Printer side.** Everything that touches the printer matches the backplate of Elli's Plotter, so it clips onto the
  A1's toolhead the same way:
  - the 53 × 74 mm outline and the wall heights
  - the comb of slots in the tall corner wall
  - the two hooked tabs on the top wall
  - the two clips on the floor
  - the cross rib
  - the 23 mm clearance hole
  A CAD comparison with her backplate shows no difference in any of these, only rounding and edge finish.
- **Holder side.** The outer face is plain and flat, with no dovetail grooves. It has three 3.4 mm holes for the
  M3 × 12 mounting screws.
  - The floor is a solid 4 mm under all three holes, so no boss is needed.
  - Every screw head has at least 1 mm of room from the walls, clips and chamfers.
- **Printing.** Print it outer face down, with no supports, on the 0.20 mm Standard profile.
  - The bed edge has a 0.6 mm chamfer against elephant foot.
  - The only overhangs are the tabs' hooks and the clips' small lips, as on the original.

## Printing

It's made to print with no fuss:

1. Open the STL that matches your filament. The PLA file in PETG would be too soft, and the PETG file in PLA too
   stiff.
2. Keep it as it lies: front face down, flat back up.
3. Use Bambu Studio's normal **0.20 mm Standard** profile for that filament, with **no supports**.
4. Print.

Why that's enough:

- **No overhangs to support.**
  - There's one 20 mm bridge behind the pen block, with 1.8 mm of air under it, so a sagging bridge can't stick to the
    block.
  - The other sloping faces are 45° or steeper.
- **The moving block can't fuse to the frame.** It's 1 mm clear of the frame all round, even on the first layer, so
  ordinary elephant-foot squish can't close the gap.
- **The springs print with default settings.** They're 0.85 mm walls standing 7.5 mm tall on the bed. That's two
  lines from a 0.4 mm nozzle, and the default profile lays them down without any thin-wall setting. All their
  bending runs along the layers, never across them. Where they meet the frame their ends are rounded (0.5 mm), because
  a sharp printed inside corner would raise the stress there by about 70 %.
- **The insert holes have a 0.5 mm chamfer.** The two pen-clamp holes start on the bed, so first-layer squish doesn't
  narrow them. The three mounting holes open on the top side of the print.
- **The backplate** prints outer face down. The three screw holes go straight through the 4 mm floor.

Two checks:

- In the slicer preview, each spring should show two full lines with no gaps. Spring force goes with the cube of the
  thickness, so a wall 0.05 mm thicker is about 18 % stiffer.
- After printing, push the front of the pen block up and down with a finger. It should move freely and spring back
  level.

## Assembly

1. Press inserts into the five holes with your soldering iron:
   - two in the front of the pen block, for the pen
   - three in the flat back of the holder, for mounting

   **Support the pen block before you press its two inserts.** Lay the holder on its flat back. Slide the 1.5 mm hex
   key into the slot between the back of the pen block and the holder's back wall, in from the top or bottom edge
   along the pen's direction, so it lies behind the insert holes. Without it the block hangs on the springs alone, and
   a firm push (about 1.5 kg) bends them for good. Take the key out afterwards.
2. Screw the M3 × 16 pen screws in until their tips just show in the pen window.
3. Take the backplate off the printer and lay it down, inside up.
4. Hold the holder's flat back against the backplate's outer face, over its three holes, at the bottom end (the end
   near the comb of slots), with the pen block's insert holes facing away.
5. From inside the backplate, drive the three M3 × 12 screws through its holes into the inserts and tighten them.
   Three screws, two on the left and one on the right, clamp the flat back on solidly: about 940 mm² of contact.
6. Put the backplate back on the printer.

## Setting the pressure

Handplot clamps the pen touching the paper at the writing height (pause 2), then writes at that same height. On its
own that gives a sprung holder almost no pressure, and pushing the pen further before tightening doesn't help: it just
slides through the block. The springs have to be bent by a set amount while you clamp. A hex key in the gap beside the
pen block does that.

**Once, in Handplot's Printer settings:**

- **Pauses during printing → Pause 2: attach the pen:** 120 s, so there's time for the steps below.
- **Pen heights → Pen-up height:** the writing height plus the key size plus 1 mm. For example, writing height 10 mm
  and a 2 mm key: 13 mm. Once set, the springs hold the pen a little lower than where you clamped it, so the head has
  to lift further before the tip clears the paper. With the usual 2 mm lift it would drag between strokes.

**At pause 2** (the head waits at the writing height over the first letter):

1. Seen from the front, there's a narrow pillar to the left of the pen block. Find the 1 mm gap between its top and
   the bar above it (not the 3 mm gap at its bottom).
2. Push the pen block up with a fingertip, slide the key into that gap from the front, lying flat, and let go. The
   block now rests on the key, lifted.
3. Slide the pen down until it touches the paper.
4. Hold the pen block between finger and thumb and tighten both screws, just until the pen can't turn.
5. Pull the key out. The springs now press the pen onto the paper.

Pressure, with a pen of about 12 g:

| Hex key or drill bit | PETG | PLA | For |
|---|---|---|---|
| 1.5 mm | about 45 g | about 45 g | fineliners |
| 2 mm | about 70 g | about 70 g | fineliners, felt tips |
| 2.5 mm | about 90 g | about 95 g | gel pens, ballpoints |
| 3 mm | about 115 g | too much for PLA | ballpoints |

- Each 0.5 mm of key adds about 25 g. A heavier pen adds its extra weight.
- **PLA: 2.5 mm at most.** PLA slowly takes a set and gets weaker if it stays bent hard.
- **Press harder toward the bottom** bends the springs further. Keep it to 0.5 mm or less.
- To check the pressure with a kitchen scale, see [TESTING.md](TESTING.md#after-printing).

**Stops.** After 3 mm of upward give, the bar under the pen block lands on the bottom of the pillar. After 1 mm
downward, the bar above lands on its top. A crash or a tug can't bend the springs past either, and at 3 mm they're
well within their strength.

**Handle the block, not the pen.** The springs are strong up and down but much weaker to the side and front to back,
and a clamped pen is a long lever. Pushing the top of a clamped pen front or back with more than about 250 g, a light
push, can bend them. Hold the block when you fit, adjust or remove a pen, and when you tighten the screws.

## Pen offset

The pen sits where it did in the first spring version: the same sideways as Elli's clip, and about **2.5 mm further
forward**. Run Handplot's pen offset test once (expect Y around −27.5 instead of −25 with a 7 mm pen).

## Size and fit

- No rails. The flat back (about 40 × 25 mm) sits on the backplate's outer face, in the same place
  Elli's slide-on clip goes on hers. The pen ends up where it was.
- The screws locate it. Their 3.4 mm holes leave about ±0.2 mm of play until they're tightened.
- The holder reaches 6.5 mm below the backplate's bottom edge, as the slide-on holders did.
- Before the first print, check that the holder clears the cover, the nozzle and the printer frame at both ends of X.
- Pens from 6 to 10.5 mm, round or hex, as before.

## Simulated springiness

The full data is in [SIMULATION.md](SIMULATION.md). In short:


These are computer estimates, not measurements. Plastic stiffness was taken as E = 2000 MPa for printed PETG and
3500 MPa for printed PLA. Real prints vary by ±20 % or more, and blade thickness matters as described above. Each
holder was modelled two ways:

- **Bending model:** large deflections, giving pressure and blade stress as the pen is pushed up. It was checked
  against the textbook formula for a single blade (within 0.3 %).
- **3D model:** both springs and the pen block, giving how far the pen tip is dragged sideways by the paper. It was
  checked against cantilever formulas in both directions. It assumes the tip is 35 mm below the block centre and
  the drag is 0.3 N.

Pressure and the largest stress in the springs as the pen gives:

| Give | PETG pressure | PETG stress | PLA pressure | PLA stress |
|---|---|---|---|---|
| 0.5 mm | 24 g | 2.2 MPa | 26 g | 2.8 MPa |
| 1.0 mm | 48 g | 4.5 MPa | 51 g | 5.7 MPa |
| 1.5 mm | 72 g | 6.7 MPa | 77 g | 8.5 MPa |
| 2.0 mm | 96 g | 9.0 MPa | 103 g | 11.4 MPa |
| 3.0 mm | 144 g | 13.6 MPa | 155 g | 17.2 MPa |

- The force is close to straight-line, so each mm adds the same pressure.
- Both plastics yield at about 45 to 60 MPa. Even at the 3 mm stop the stress (about 14 MPa in PETG, 17 MPa in PLA)
  stays well under that. Right at the rounded spring ends it's about 1.4 times higher (up to 24 MPa), still under.
- PLA has the less safe margin for a spring that bends on every pen-down, so its preload limit is lower.

How far the paper's drag (0.3 N) pushes the pen tip:

| | Sideways | Front/back |
|---|---|---|
| This parallelogram, PETG, whole printed part | 0.018 mm | 0.067 mm |
| This parallelogram, PLA, whole printed part | 0.012 mm | 0.058 mm |
| (the springs alone, either version) | about 0.01 mm | about 0.04 mm |
| First spring version (loop springs, PETG), springs alone | 0.35 mm | 0.71 mm |

The simulation is why the design changed. The first spring version used two closed loop springs, which were soft
sideways. The drag would have shifted every stroke by a third to two thirds of a millimetre, depending on which way
the pen was moving, and that's enough to spoil small handwriting.

As the springs bend, the pen block also slides a little sideways: 0.02 mm at 1 mm of give, 0.15 mm at the 3 mm stop.
At a fixed preload this is constant, so it doesn't show in the writing.

## Checks done in CAD

- On the backplate, neither holder (PETG or PLA) overlaps it anywhere. The holder's back touches the backplate's
  outer face over about 940 mm² (PETG) or 1000 mm² (PLA).
- A 3.3 mm rod through each of the three backplate holes runs into its insert hole without touching the backplate.
- Inside the backplate, every screw head has at least 1 mm of room from the walls, clips and chamfers.
- Screw length: each head sits on the 4 mm floor, so an M3 × 12 uses the full 6 mm insert. The 3 mm relief past the
  insert stops the screw bottoming out.
- The printer-side features (outline, walls, comb, tabs, clips, rib and clearance hole) were compared with the
  backplate of Elli's Plotter, which is known to fit the A1. They match.

- Each version is one solid. With the two springs cut away, it falls into exactly two pieces, the frame and the pen
  block, so the block hangs on the springs only.
- The block clears the frame by 1 mm everywhere.
- Stops: the bar under the block lands on the pillar after 3.0 mm of upward give. There the block still clears the
  top spring by 0.75 mm (PETG) or 1.0 mm (PLA), and the bar above it clears that spring by 0.2 mm.
- Round pens from 6 to 10.5 mm, sitting in the V-groove, don't touch the frame, even 0.25 mm off centre.
- The STLs are closed meshes with no open edges.
- The only flat downward faces are the 20 mm bridge and the 0.7 mm ledges at the bottom of the insert holes. Every
  other downward face is 45°: the pen groove, the chamfers, and the support under the back plate on the right.
- Not tested on a real print: the spring force (simulated, not measured) and how long the springs last.
  [TESTING.md](TESTING.md) lists what the tests cover and the checks to do once it's printed. Neither version has been
  printed yet.
