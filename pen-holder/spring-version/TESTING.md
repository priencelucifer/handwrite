# Spring pen holder: testing before the first print

Both holders (PETG and PLA, screw-on) were tested in the computer as whole printed parts, the way they'll be built and
used: assembled on the backplate, run by Handplot, handled, and knocked. The tests found seven problems. Two are fixed
in the files and four in the instructions. The seventh is a weak spot the instructions work around: don't push a
clamped pen front or back by its top. A computer can't prove a print will work, so what the tests can't tell you is
listed at the end, with a short check to do once it's printed.

## What the tests changed

| Found | Fixed by |
|---|---|
| **No pressure.** Handplot clamps the pen touching the paper at the writing height and then writes at that same height. The old step "push the pen 1 mm further, then tighten" did nothing, because a loose pen just slides through the block. The springs would carry the pen at almost zero force, and the lines would skip. | A hex key in the 1 mm gap beside the block holds it lifted while you clamp ([Setting the pressure](README.md#setting-the-pressure)). Keys from 1.5 to 3 mm give about 45 to 115 g. |
| **Pen dragging between strokes.** Once the springs are bent, the pen hangs lower than where it was clamped, by the bend plus 0.4 mm of sag. With Handplot's usual 2 mm lift, the tip would stay on the paper between strokes from about 1.5 mm of bend. | Pen-up height = writing height + key size + 1 mm, which always leaves about 1.5 mm of clearance. Pause 2 set to 120 s for the extra steps. |
| **Pressing the pen-clamp inserts bends the springs.** The push lands on the block, which hangs on the springs alone: 30 MPa at about 15 N (1.5 kg) and buckling at 26 N, before the block reaches the frame behind it (27 N). | A 1.5 mm key in the slot behind the block while pressing. The block can then move only 0.3 mm, about 4 N's worth. |
| **No real upward stop.** In a crash, the first thing the block reached was the top spring itself, near its root: at 3.8 mm of give (PETG) or 4.1 mm (PLA). Pressing on a spring that close to its root overloads it, and the frame only stopped the block at 4.5 mm. | The pillar beside the block is 1.5 mm longer. The bar under the block lands on it after 3.0 mm of give, while the block still clears the top spring by 0.75 mm (PETG) or 1.0 mm (PLA). At the stop the springs are at 14 MPa (PETG) or 17 MPa (PLA). |
| **Sharp spring ends.** The springs met the frame at sharp inside corners. A printed inside corner comes out between sharp and about 0.2 mm round, which makes the stress there about 1.7 times the spring's own. That's where a spring would crack first, after many pen-downs. | The six spring ends are rounded to 0.5 mm, about 1.4 times instead of 1.7 (17 % lower), for 1.5 % more stiffness. The slicer lays it as smooth arcs. |
| **Screw torque buckles the springs.** Tightening a pen screw turns the block on the springs, and they buckle at about 1 N·m (0.97 PETG, 1.23 PLA). That's within reach of a 2.5 mm hex key. | Hold the block between finger and thumb while tightening, and stop when the pen can't turn. |
| **Pushing the pen by its top.** Front/back is the springs' weak direction, with no stop in front, and a clamped pen is a 105 mm lever above the block: about 300 g pushed at its top reaches the limit. | Not fixed in the design: a front stop can't be printed in this orientation. The instructions say to hold the block, not the pen, whenever you fit, adjust or remove one. |

## 1. The whole part in 3D

`simulation/fe_solid.py` builds a 3D solid model straight from each STL, about 20,000 bricks of 1 mm or less, with
two through each spring's thickness. `assembly_tests.py` holds it where it screws to the backplate and treats the pen
block, screws and pen as one rigid body, pressed at a pen tip 35 mm below the block centre. The plastic is taken as
E = 2000 MPa (PETG) and 3500 MPa (PLA).

| | PETG | PLA |
|---|---|---|
| Pressure per mm of give, at the pen tip | 46.8 g | 50.4 g |
| (the same with a rigid frame) | 50.5 g | 53.9 g |
| Stress per mm of give: spring / frame | 4.4 / 2.8 MPa | 5.6 / 3.6 MPa |
| Pen tilt per mm of give | 0.05° | 0.05° |
| Paper drag 0.3 N sideways: tip moves | 0.018 mm | 0.012 mm |
| Paper drag 0.3 N front/back: tip moves | 0.067 mm | 0.058 mm |
| Moving weight (with a 12 g pen) / sag | 20.5 g / 0.44 mm | 20.4 g / 0.40 mm |
| Lowest natural frequencies | 22, 69, 139 Hz | 23, 74, 154 Hz |

- The frame flexes a little, so the whole part is 7 % softer than the springs alone. The bending model in
  SIMULATION.md gives 48 and 51 g/mm.
- Front/back drag moves the tip more than the simpler model said (0.038 mm), and a third of that is the frame's own
  flex. It's still a tenth of the loop-spring version (0.71 mm), and about what a plastic pen bends by itself over
  35 mm.
- The tilt moves the tip 0.03 mm per mm of give. At a set pressure it's constant, so it doesn't show.
- At 22 Hz the block takes 0.05 s to swing once. Handplot lowers the pen at 10 mm/s, so a 1 mm bend takes 0.1 s:
  slow enough that the pen settles without bouncing.

## 2. Assembly, handling and accidents

The force at which the spring reaches 30 MPa (away from its ends), the force at which a spring buckles, and the force
at which the block meets a stop. Printed PETG and PLA yield at about 45 to 60 MPa, and the rounded ends see about 1.4
times the spring's stress. So 30 MPa in the spring means about 42 MPa at the ends: treat these as the most a part
should ever take, not as working loads.

| Load | PETG | PLA |
|---|---|---|
| Pressing a pen-clamp insert, block not supported | 30 MPa at 15 N; buckles at 26 N | 30 MPa at 14 N; buckles at 32 N |
| Screw or knob torque on the block | buckles at 0.97 N·m | buckles at 1.23 N·m |
| Knock at the pen tip, sideways | stop (1 mm gap) at 12 N; buckles one way at 11 N | stop at 18 N; buckles one way at 14 N |
| Knock at the pen tip, front/back | 30 MPa at 7.2 N; stop behind at 14 N, none in front | 30 MPa at 6.3 N; stop behind at 17 N |
| Push at the top of a 140 mm pen, sideways | 30 MPa at 17 N; buckles at 10 N | 30 MPa at 17 N; buckles at 13 N |
| Push at the top of a 140 mm pen, front/back | **30 MPa at 3.1 N (about 300 g)**; buckles at 5.2 N | **30 MPa at 2.7 N (about 280 g)**; buckles at 6.4 N |
| Pushed up (crash) | stop after 3.0 mm: 14 MPa | stop after 3.0 mm: 17 MPa |
| Pulled down | stop after 1 mm | stop after 1 mm |

- The buckling here is elastic and the stops limit it. A buckled spring springs back, as long as it stays under the
  30 MPa line.
- In normal use the side loads are paper drag (0.3 N or less) and the head's acceleration on 20 g (about 0.2 N):
  20 to 30 times below these limits.
- The weak spot is front/back, with no stop in front, and worst at the top of the pen, the longest lever: about
  300 g there reaches the limit. That's why the instructions say to hold the block, not the pen.

## 3. The spring ends

`simulation/corner_study.py` models one spring and its two ends in 2D, with a very fine mesh round the corners
(down to 0.005 mm), bent by 1 mm. Peak stress at the ends, against the textbook value for the spring itself:

| Spring end | PETG | PLA | Force |
|---|---|---|---|
| Sharp | no finite peak: it grows as the mesh gets finer | | |
| 0.2 mm round (about what printing gives) | 1.63 to 1.72 × | 1.64 × | −2 % |
| **0.5 mm round (these files)** | **1.43 ×** | **1.44 ×** | **+1.5 %** |
| 1.0 mm round | 1.39 to 1.44 × | 1.44 × | +8 % |
| 1.5 mm round | 1.34 × | 1.33 × | +15 % |

Past 0.5 mm the peak hardly drops, but the spring gets stiffer, because a bigger rounding shortens its working length.

## 4. Slicing

All four holder STLs were sliced with Bambu Studio's own command line and its system profiles: Bambu Lab A1 0.4
nozzle, 0.20mm Standard @BBL A1, and Generic PETG or Generic PLA @BBL A1, on the textured PEI plate.

- No warnings and no errors.
- Each spring is two full outer-wall lines (0.40 mm each) along its whole length, on all 37 layers through its height.
  The first layer is solid fill.
- The rounded spring ends come out as arcs, with a few hair-thin gap-fill moves at the root.
- The changes (longer pillar, rounded ends) added 0.1 g of filament: 17.7 g PETG, 18.7 g PLA.

## 5. Checked in CAD

- One solid each. With the springs cut away, exactly two pieces: frame and pen block.
- 1 mm between block and frame everywhere. 1.8 mm behind the block (the slot for the key), 1 mm above the pillar,
  3 mm below it.
- At the 3 mm stop the block clears the top spring by 0.75 mm (PETG) or 1.0 mm (PLA), and the bar above it clears it
  by 0.2 mm.
- Round pens from 6 to 10.5 mm in the V-groove don't touch the frame, even 0.25 mm off centre.
- The holder doesn't overlap the backplate anywhere.
- The STLs are closed meshes.

## 6. With Handplot

Read from Handplot's G-code writer (`web/gcode.js`):

- Pause 2 lowers the head to the writing height, and the pen is clamped touching the paper there. Writing then
  happens at that same height (lower toward the bottom of the page only with "Press harder toward the bottom"). Hence
  the key and the pen-up height above.
- Pause 2 is always a timed wait. Bambu's own pause warms the nozzle, and Handplot uses it only between pages, and only
  when asked to.
- The nozzle and bed heaters are turned off at the start.

## Checking the model

`python fe_solid.py` checks the 3D model against textbook results:

| Test | Model vs textbook |
|---|---|
| Cantilever, bent by its end | −1.3 % |
| A spring bent as in the holder (one end fixed, the other guided) | +6.6 % stiffness, stress within 2 % |
| Euler buckling | −0.8 % |
| Sideways buckling of a spring-sized strip | +15 %, because the strip is short: +3 % for a strip twice as long |

The bending model in SIMULATION.md agrees with the textbook within 0.3 %.

## What these tests can't tell you

- **How stiff your print is.** Printed plastic varies by ±20 %, and spring force goes with thickness cubed: 0.05 mm
  thicker is 18 % stiffer.
- **How long the springs last.** There's no fatigue data for printed springs like these that I'd trust. Each pen-down
  swings the stress at the spring ends between about −4 and +9 MPa with a 2 mm key (PETG), or up to +17 MPa with a
  3 mm key. That's well under yield, but repeated thousands of times per page. Lighter keys keep it lower, which is why
  PLA stops at 2.5 mm.
- **Creep.** A PLA spring held bent slowly loses force, faster when warm. If you plot right after a print, let the bed
  cool first: Handplot turns the heaters off, but a warm bed takes a while.
- **The backplate's clips.** They flex on the toolhead as with Elli's own holder. That isn't modelled.
- **Paper drag.** 0.3 N was assumed. A fineliner at 50 to 100 g usually drags less.

## After printing

1. **Springs:** measure one with calipers. From 0.80 to 0.90 mm is fine. Outside that, the pressure differs from the
   table, more if thicker.
2. **Movement:** push the pen block up and down. It should move freely, spring back level, and stop solid after about
   3 mm up and 1 mm down.
3. **Pressure:** clamp a pen, hold the holder upright with the pen tip on a kitchen scale, and lower it slowly until
   it goes solid. Just before that, the scale should read about 160 g (PETG) or 170 g (PLA). Within ±25 % is normal.
   Lower means a softer print, so use the next bigger key. Higher, the next smaller.
4. **First plot:** start with the 2 mm key. If lines skip, go up a size. If a fineliner squeaks or spreads, go down.
5. **After a week:** repeat step 3. If the reading has dropped by more than 10 %, the springs are creeping (likely in
   PLA): use a smaller key, or print the PETG version.
