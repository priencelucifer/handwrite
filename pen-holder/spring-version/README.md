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
- A 2.5 mm hex key.
- The backplate printed from `backplate/backplate-for-screws.stl` (see [Backplate](#backplate)).

## Files (in each folder)

- `spring-pen-holder-<material>.stl`: already lying in its print orientation, front face down and the flat back up.
- `spring-pen-holder-<material>.step`: CAD, standing as it sits on the printer (pen axis = Z, front = +Y).
- `preview-front.png`, `preview-iso.png`, `preview-back.png`.
- [`SIMULATION.md`](SIMULATION.md): all the simulated data (pressure per mm, stress, steadiness, sensitivity), and
  `simulation/`: the scripts (Python with numpy) and `results.csv`. Run `python para2.py` for the table below.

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
  bending runs along the layers, never across them.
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
2. Screw the M3 × 16 pen screws in until their tips just show in the pen window.
3. Take the backplate off the printer and lay it down, inside up.
4. Hold the holder's flat back against the backplate's outer face, over its three holes, at the bottom end (the end
   near the comb of slots), with the pen block's insert holes facing away.
5. From inside the backplate, drive the three M3 × 12 screws through its holes into the inserts and tighten them.
   Three screws, two on the left and one on the right, clamp the flat back on solidly: about 940 mm² of contact.
6. Put the backplate back on the printer.

## Setting the pressure

1. Start the file. At the pen pause (pause 2) the head stops at the writing height.
2. Slide the pen down until it touches the paper, **then push it about 1 mm further** so the springs are slightly
   loaded, and tighten both screws.
3. Each mm you push past touching adds about 50 g of pressure:
   - fineliners: about 0.5 to 1 mm
   - ballpoints and gel pens: 1.5 to 2 mm
4. Limits:
   - **PETG**: up to 2 mm.
   - **PLA**: keep it to 1.5 mm or less. PLA slowly takes a set and gets weaker if it stays bent hard.
5. To check your pressure, stand the holder with the pen on a kitchen scale and press it down by hand. The force at
   each mm of give is the pressure.
6. At about 4 mm of give, the pen block's corner meets the top spring. That's a hard stop, so a crash can't bend the
   springs far enough to break them.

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
- Both plastics yield at about 45 to 60 MPa. Even at the 4 mm stop the stress (about 18 MPa in PETG, 23 MPa in PLA)
  stays well under that.
- PLA has the less safe margin for a spring that bends on every pen-down, so its preload limit is lower.

How far the paper's drag pushes the pen tip:

| | Sideways | Front/back |
|---|---|---|
| This parallelogram, PETG | 0.012 mm | 0.038 mm |
| This parallelogram, PLA | 0.008 mm | 0.035 mm |
| First spring version (loop springs, PETG) | 0.35 mm | 0.71 mm |

The simulation is why the design changed. The first spring version used two closed loop springs, which were soft
sideways. The drag would have shifted every stroke by a third to two thirds of a millimetre, depending on which way
the pen was moving, and that's enough to spoil small handwriting.

As the springs bend, the pen block also slides a little sideways: 0.02 mm at 1 mm of give, 0.2 mm at 3.5 mm. At a
fixed preload this is constant, so it doesn't show in the writing.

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
- The STLs are closed meshes with no open edges.
- The only flat downward faces are the 20 mm bridge and the 0.7 mm ledges at the bottom of the insert holes. Every
  other downward face is 45°: the pen groove, the chamfers, and the support under the back plate on the right.
- Not tested: the real spring force (simulated, not measured) and how long the springs last. Neither version has been
  printed yet.
