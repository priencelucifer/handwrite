# Spring pen holder on the Anycubic Kobra 2 Neo

The same spring pen holder as on the A1 (`../PETG/` or `../PLA/`, unchanged) works on the Kobra 2 Neo with this
mount. The mount clips onto the front of the print head's cover, and the holder screws onto it with the same three
M3 × 12 screws, from behind, just as on the A1 backplate.

![Fitted on the Kobra 2 Neo head](kobra-fitted.png)

## Files

| File | What |
|---|---|
| `kobra-mount.stl` | the mount, lying as it prints: front face down |
| `kobra-mount.step` | CAD, as it sits on the printer: front = +Y, up = +Z, X = 0 in the middle of the cover |
| `kobra-fitted.png`, `kobra-mount-views.png` | pictures |

The holder is `../PETG/spring-pen-holder-PETG.stl` or `../PLA/spring-pen-holder-PLA.stl`. Print the one that matches
your filament, as for the A1. For a version with no screws or inserts, see [No inserts: one piece](#no-inserts-one-piece),
or [Two part](#two-part-no-inserts-or-screws): the A1 two-part holder, which slides on and off.

## How it holds on

It's a new design. Its fit was measured from a CAD model of the Kobra 2 Neo's head cover and checked against two
other pen holders made for this printer: the cover is 73.0 mm wide, with flat, upright front corners and a bottom
edge that slopes inward at 20°. No screws go into the printer.

- **Front:** the plate rests on the cover's two flat front corners. Between them it stands 1 mm or more clear of the
  cover, and it stays below the round fan opening.
- **Sides:** two springy arms run back along the cover's side walls. A small pad near the end of each arm presses in
  by 0.6 mm and holds the mount by friction. The rest of each arm stays 0.1 mm clear.
- **Bottom:** a ledge on each side reaches under the cover's sloping bottom edge, 0.15 mm clear. When the paper pushes
  the pen up, the ledges take the push.

## Printing

- Print it as the STL lies, front face down, with **no supports**, on the normal 0.20 mm profile. PETG or PLA both
  work.
- About 15 g. Bambu Studio's A1 profiles slice it with no warnings: 50 min in PETG, 39 min in PLA.
- The arms and ledges stand straight up from the plate, and the screw counterbores open upward. Under each ledge the
  plate is filled in, so the ledges rise from solid plastic instead of hanging out 4.6 mm over air.

## Fitting

1. Press the holder's five inserts and fit the pen screws as in [../README.md](../README.md#assembly). Support the pen
   block with the 1.5 mm key while you press its inserts.
2. Lay the mount face down. Hold the holder's flat back against the mount's front, over the three holes, with the
   holder's pen screws facing away.
3. From the back of the mount, drive the three M3 × 12 screws through into the holder's inserts. The heads sit in
   counterbores.
4. Slide the mount onto the head from the front: arms along the cover's sides, ledges under its bottom edge. Push until
   the plate stops against the cover's front corners.

To take it off, pull it straight forward. Take it off for normal 3D printing: it hangs lower than the cover.

Set the pressure exactly as on the A1: [Setting the pressure](../README.md#setting-the-pressure).

## Before the first plot

- **Measure the cover** across its sides near the bottom front: it should be 73.0 mm. If yours is wider, the arms
  grip harder. If it's narrower, the mount feels loose; then a layer of tape on each pad fixes it.
- **The nozzle:** with the mount on, check that the nozzle tip is lower than the bottom of the mount. The mount
  reaches 9 mm below the cover's lowest edge. Choose a writing height that keeps the mount clear of the paper.
- **X homing:** the mount is 2.1 mm wider than the cover on each side. Move the head slowly to both ends of X and check
  that nothing touches.
- **Pen offset:** the pen sits about 22 mm in front of the cover's front corners, in line with the middle of the head.
  Run Handplot's pen offset test once.

## No inserts: one piece

The same springs and pen block, printed in one piece with the mount, so there are no screws or inserts. The pen is
held by a printed M16 × 2 knob screwed into the front of the pen block.

![One piece on the Kobra 2 Neo head](kobra-one-piece-fitted.png)

| File | What |
|---|---|
| `kobra-one-piece-PETG-ready-to-print.3mf`, `kobra-one-piece-PLA-ready-to-print.3mf` | **the easy way:** a Bambu Studio project for the A1 with the holder and the knob on one plate and every setting already made |
| `kobra-one-piece-PETG.stl`, `kobra-one-piece-PLA.stl` | holder and mount in one, lying as it prints: front face down |
| `kobra-one-piece-PETG.step`, `kobra-one-piece-PLA.step` | CAD, placed as on the printer, like `kobra-mount.step` |
| `thumbscrew.stl`, `thumbscrew.step` | the knob, and its CAD |
| `kobra-one-piece-fitted.png`, `kobra-one-piece-views.png` | pictures |

Print the one that matches your filament, because the springs are sized for it. The knob can be either.

**Printing**

The easy way: open the ready-to-print 3MF for your filament in Bambu Studio, pick your filament, and print it on the
A1. Holder and knob print together: 2 h 21 min and about 44 g in PETG, 1 h 59 min and about 45 g in PLA, with the A1's own
start routine. Nothing to
set: no supports, brim off on the holder, 5 walls on the knob.

**No brim on the holder, ever.** On the first layer the pen block is only 1 mm from the frame, and a brim fills that
gap and welds the block solid. The 3MF turns the brim off on the holder itself, so it stays off even if brim is turned
on for the whole plate. If you slice the STL yourself, in any slicer or on the Kobra, set the brim (or "build plate
adhesion") to none.

From the STLs:

- The holder: as the STL lies, front face down, **no supports**, normal 0.20 mm profile. The sides under the plate are
  45° wings, so nothing overhangs. About 38 g and 2 h 5 min in PETG, 39 g and 1 h 47 min in PLA (Bambu Studio's A1
  profiles, no warnings).
- **No supports.** They would fill the 1 mm gaps round the pen block and weld it. Nothing needs them: the only flat
  overhang is the wall behind the pen block, a bridge held at both ends, with 3 mm of air under it so that if it sags
  a little it still can't touch the block.
- **Four round tabs** ("mouse ears", 0.4 mm thick) on the outside of the two side walls hold the tall part to the bed,
  since it can't have a brim. Snap or cut them off after printing; they're 2.5 mm or more from the pen block.
- The moving pen block is 1 mm clear of everything round it, so it can't fuse. A wall on its right closes in the side of
  the pen block's moving frame, 1 mm away.
- In the slicer preview, check that each spring shows two full lines.
- The knob: standing on the knob, as the STL lies, with 5 walls so the thread is solid plastic.
- After printing, push the pen block up and down with a finger. It should move freely and spring back level.

**Fitting and pressure**

1. Slide it onto the head from the front as in [Fitting](#fitting), step 4.
2. Screw the knob into the front of the pen block until its tip just shows in the pen window. Hold the pen block
   whenever you turn the knob: its torque goes into the springs, and they buckle at about 1 N·m.
3. In Handplot's Printer settings: Pause 2: attach the pen, 120 s. Pen-up height: the writing height plus the key size
   plus 1 mm.
4. At pause 2, seen from the front, find the 1 mm gap between the top of the narrow pillar left of the pen block and
   the bar above it (not the 3 mm gap at its bottom). Push the pen block up with a fingertip, slide a hex key into that
   gap lying flat, and let go.
5. Slide the pen down until it touches the paper, hold the pen block, and turn the knob finger-tight.
6. Pull the key out. The springs now press the pen onto the paper.

| Hex key or drill bit | PETG | PLA |
|---|---|---|
| 1.5 mm | about 50 g | about 50 g |
| 2 mm | about 70 g | about 75 g |
| 2.5 mm | about 95 g | about 100 g |
| 3 mm | about 115 g | too much for PLA |

Handle the block, not the pen: pushing the top of a clamped pen front or back with more than about 250 g can bend the
springs. Everything in [Before the first plot](#before-the-first-plot) applies too.

**Checked in CAD:** with the springs cut away it's exactly two pieces, the pen block and the rest. The pen block is the
same as in the A1 knob version, with the same 1 mm gaps; the springs slice to two lines on all 37 layers. The mount
part is the same as `kobra-mount`, so its grip below applies.

- **Fit on the cover model:** the whole part touches the cover only at the two grip pads. The ledges are 0.15 mm under
  the bottom edge, the plate is at least 1.25 mm in front of the middle of the cover, and the top is below the fan
  opening.
- **3D spring tests** (the same tests as [../TESTING.md](../TESTING.md), held where the holder joins the plate):

| | PETG | PLA |
|---|---|---|
| Pressure per mm of give | 46.2 g | 50.0 g |
| Paper drag 0.3 N sideways / front-back: tip moves | 0.034 / 0.074 mm | 0.022 / 0.058 mm |
| Knob torque: springs buckle at | 0.96 N·m | 1.23 N·m |
| Push at the top of a 140 mm pen, front/back: springs reach 30 MPa at | 2.9 N (about 300 g) | 2.6 N (about 265 g) |
| Moving weight with a 12 g pen / lowest natural frequency | 25.5 g / 20 Hz | 25.2 g / 21 Hz |

  The same as the A1 knob version within a few %, and a little steadier sideways, because the solid back wall and the
  side wall stiffen the frame. The table of pressures above holds.

## Two part: no inserts or screws

The A1 two-part holder ([../a1-two-part/](../a1-two-part/README.md)) slides onto this mount instead of a backplate.
It's the same clip-on mount as above (arms, pads and ledges unchanged), with the three screw holes filled and the A1
two-part backplate's two dovetail grooves, channel and latch cut into its front plate. The holder slides up onto it
from below until the latch clicks, and comes off with a pull down. The holder, the knob, the pen jaw and everything
about the pen and its pressure are exactly as on the A1.

![Two-part holder on its Kobra mount](kobra-two-part-fitted.png)

| File | What |
|---|---|
| `kobra-two-part-PETG-ready-to-print.3mf`, `kobra-two-part-PLA-ready-to-print.3mf` | **the easy way:** a Bambu Studio project for the A1 with the holder, the mount and the knob on one plate and every setting already made |
| `kobra-two-part-mount-PETG.stl`, `kobra-two-part-mount-PLA.stl` | the mount, lying as it prints: front face down. The two differ only in the latch tab, sized for the filament |
| `kobra-two-part-mount-PETG.step`, `kobra-two-part-mount-PLA.step` | CAD, placed as on the printer, like `kobra-mount.step` |
| `../a1-two-part/a1-two-part-holder-PETG.stl`, `-PLA.stl`, `../a1-two-part/knob-long.stl` | the holder and the knob, the same files as on the A1 |
| `kobra-two-part-fitted.png`, `kobra-two-part-mount.png` | pictures |

Print the holder and the mount that match your filament.

**Printing:** open the ready-to-print 3MF in Bambu Studio and print it on the A1: holder, mount and knob together,
2 h 8 min and about 44 g in PETG, 1 h 48 min and about 43 g in PLA, no warnings. No supports, brim off on the holder
(its pen block is 0.35 mm from the frame), 5 walls on the knob. The mount alone: 1 h 2 min (PETG) or 50 min (PLA), 16 g.
Everything in [../a1-two-part/README.md#printing](../a1-two-part/README.md#printing) applies.

**Fitting:**

1. Slide the mount onto the head from the front as in [Fitting](#fitting), step 4.
2. Hold the holder upright below the mount, its two tongues in line with the two grooves that open at the mount's
   bottom edge, and slide it straight up. It clicks; keep pushing until it stops.
3. To take it off, steady the head and pull the holder straight down. Steady it too when you pull a cap off a pen.
4. Clamp the pen and set the pressure as on the A1:
   [Clamping the pen and setting the pressure](../a1-two-part/README.md#clamping-the-pen-and-setting-the-pressure).
   Everything in [Before the first plot](#before-the-first-plot) applies too. The holder hangs about 20 mm below the
   cover's lowest edge, so choose a writing height that keeps it clear of the paper.

**What's different from the A1 backplate:** the Kobra plate is 7.3 mm thick instead of 4, so the latch's slots go
right through it, and its top edge is raised 2.5 mm over the right-hand groove and the latch so the groove's closed end
and the tab's root have solid plastic above them. The raised part is 4 mm thick and has about 4 mm of air behind it,
and its top is about 7 mm below the fan opening.

**Checked in the computer** (not printed or fitted yet):

- **Sliding on:** slid along its whole path in CAD, the holder touches the mount only where intended, as on the A1:
  the latch bump over the tooth for the first 3 mm, and the two ribs on the left tongue. Both tongues stop on the
  closed ends of their grooves.
- **Fit on the cover model:** the mount's clip is unchanged. The holder stays at least 4.8 mm in front of the cover,
  and the raised edge 4.1 mm; the rest of the plate keeps its 1.1 mm.
- **Slicing:** each project slices with no warnings, and no line crosses the latch's slots. The overhangs are the same
  as on the A1 backplate: the tops of the grooves, the roof of the bump's channel and a 3 mm bridge in the tab.
- **The latch, simulated** (`../simulation/latch_fe.py`, the plate held where it runs on past the latch), friction 0.2
  to 0.5:

| | PETG mount in PETG | PLA mount in PLA |
|---|---|---|
| Pull to take the holder off | 2.0 to 3.9 N | 2.2 to 4.1 N |
| … at friction 0.8 | 9.8 N, no jam | 10.4 N, no jam |
| Push to click it on | 1.0 to 1.9 N | 1.1 to 2.0 N |
| Peak stress at the tab's root | 18 MPa | 24 MPa |
| … at friction 0.8, at the start of the recess | 30 MPa | 38 MPa |
| Tab buckles at (× the push or pull) | 15 or more | 17 or more |
| Resting push holding the holder up | 0.6 N | 0.75 N |

  Within a few % of the A1 backplate's, so everything in
  [The latch](../a1-two-part/README.md#the-latch) applies, including printing the mount in the filament it's made for.
  The tab's back moves at most 0.12 mm toward the cover, with about 4 mm of air there.

## Tested in the computer

Not tested on a real Kobra 2 Neo yet.

- **Fit on the cover model:** the mount touches the cover only at the two grip pads. Every other surface is 0.1 mm or
  more clear: the front corners touch, the ledges are 0.15 mm under the bottom edge, and the plate is at least 1 mm
  in front of the middle of the cover. The holder and pen are clear of the cover, and the top of the holder is below
  the fan opening.
- **Grip:** a 3D model of the mount (the same `fe_solid.py` as the holder tests). The pad presses with about 5 N per
  side in PETG and 9 N in PLA, if the cover itself didn't give at all. With the cover 0.3 mm wider or narrower than
  measured, that's 3 to 8 N (PETG) or 5 to 14 N (PLA). The stress in the arms is 11 MPa (PETG) or 20 MPa (PLA), and
  at most 17 or 30 MPa. Printed PETG and PLA yield at about 45 to 60 MPa.
- The first arm design was braced by the ledge, which made it far too stiff: about 180 N of grip and 61 MPa in
  PETG. It was changed to the springy arm before these files were made.
- **The holder itself:** everything in [../TESTING.md](../TESTING.md) applies unchanged.
