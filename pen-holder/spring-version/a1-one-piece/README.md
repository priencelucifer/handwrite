# A1 one piece: holder and backplate printed together, no inserts or screws

The spring pen holder and the A1 backplate (`../backplate/backplate-for-screws.stl`) as one part. There are no inserts,
no mounting screws and no pen screws: the pen is clamped by the printed M16 × 2 knob (`../kobra-2-neo/thumbscrew.stl`)
screwed into the front of the pen block. It clips onto the toolhead like the backplate, and the pen sits where it does
on the screw-on holder.

It has long springs: two thin bands, 45 mm long, along the top and bottom of the holder. They're printed with a gentle
S-bend that straightens as the pen pushes up, so the pen block moves straight up and down (less than 0.25 mm sideways
over its whole travel). The pen can give up to 8 mm (PETG) or 4 mm (PLA), and a hex key sets the pressure from about
40 g up to about 185 g (PETG) or 130 g (PLA), in the range of a hand.

![From the front](a1-one-piece-front.png)

| File | What |
|---|---|
| `a1-one-piece-PETG-ready-to-print.3mf`, `a1-one-piece-PLA-ready-to-print.3mf` | **the easy way:** a Bambu Studio project for the A1 with the part and the knob on one plate and every setting already made |
| `a1-one-piece-PETG.stl`, `a1-one-piece-PLA.stl` | the part lying as it prints, front face down, with its support grid and four mouse ears |
| `a1-one-piece-PETG.step`, `a1-one-piece-PLA.step` | CAD as it sits on the printer (up = +Y, front = −Z, like the backplate), without the grid |
| `../kobra-2-neo/thumbscrew.stl` | the knob, if you slice the STL yourself |
| `a1-one-piece-front.png`, `a1-one-piece-back.png`, `a1-one-piece-as-printed.png` | pictures |

Print the one that matches your filament, because the springs are sized for it. The knob can be either.

## Printing

Open the ready-to-print 3MF for your filament in Bambu Studio, pick your filament, and print. Part and knob print
together: 2 h 31 min and about 50 g in PETG, 2 h 13 min and about 50 g in PLA (Bambu Studio's A1 profiles, no
warnings). Nothing to set: no supports, brim off on the part, 5 walls on the knob.

![As it prints](a1-one-piece-as-printed.png)

- **No slicer supports and no brim on the part.** On the first layer the pen block is only 1 mm from the frame; a brim
  or supports would fill that gap and weld it solid. The 3MF turns the brim off on the part itself, so it stays off even
  if brim is turned on for the whole plate (checked: the brim then goes round the knob only).
- **Supports show as "on, manual" for the part, with nothing painted, so none are made.** That only stops Bambu
  Studio's "floating cantilever" warning, which appears because it doesn't count the thin built-in grid as support.
  Don't switch supports to auto or tree (auto): they would grow inside the holder and weld the pen block. If you slice
  the STL yourself, expect that warning and print without supports.
- **The support grid is built in.** Printed front down, the top of the backplate is 31 mm above the bed. A grid of
  0.8 mm ribs every 8 mm holds it up, with a 0.2 mm gap under the backplate, like slicer support, and 0.8 mm clear of
  the holder. About 14 g of the print is the grid.
- **Four mouse ears** (0.4 mm thick) at the front corners hold the tall part to the bed.
- In the slicer preview, each spring shows two full lines on every layer.

## After printing

1. Grip the grid's outer wall with pliers and pull it away from the backplate; it comes off as one block. It touches
   the backplate only on its front face, which faces away from the printer, so a rough patch there doesn't matter.
2. Snap or cut off the four mouse ears.
3. Push the pen block up and down with a finger. It should move freely and spring back.

## Fitting and pressure

1. Clip it onto the toolhead like the backplate on its own (see [Backplate](../README.md#backplate)).
2. Screw the knob into the front of the pen block until its tip just shows in the pen window. **Hold the pen block
   whenever you turn the knob:** its torque goes into the springs, and these long springs give way at about 0.7 N·m
   (PETG) or 1 N·m (PLA), which a hard twist of the knob can reach.
3. In Handplot's Printer settings: Pause 2: attach the pen, 120 s. Pen-up height: the writing height plus the key size
   plus 1 mm (for example, writing height 10 mm and a 4 mm key: 15 mm).
4. At pause 2, seen from the front, find the narrow pillar left of the pen block and the small gap between its top and
   the bar above it (not the big gap at its bottom). Push the pen block up with a fingertip, slide the key into that
   gap from the front, lying flat, and let go. The block now rests on the key, lifted.
5. Slide the pen down until it touches the paper, hold the pen block, and turn the knob finger-tight.
6. Pull the key out. The springs now press the pen onto the paper.
7. The first time, run Handplot's pen offset test.

Pressure, with a pen of about 12 g:

| Hex key or drill bit | PETG | PLA | For |
|---|---|---|---|
| 2.5 mm | about 40 g | about 45 g | fineliners |
| 3 mm | about 55 g | about 60 g | fineliners, felt tips |
| 4 mm | about 80 g | about 95 g | gel pens, ballpoints |
| 5 mm | about 105 g | about 130 g | ballpoints |
| 6 mm | about 135 g | too much for PLA | ballpoints, pencils |
| 8 mm | about 185 g | too much for PLA | pencils, a firm hand |

- Each 1 mm of key adds about 27 g (PETG) or 34 g (PLA). A heavier pen adds its extra weight.
- **PLA: 5 mm at most.** PLA slowly takes a set and gets weaker if it stays bent hard.
- **Press harder toward the bottom** bends the springs further, like a bigger key. Keep the key plus that extra to
  8 mm (PETG) or 5 mm (PLA) at most.
- **Stops.** The bar under the pen block lands on the bottom of the pillar after 8 mm (PETG) or 4 mm (PLA) of upward
  give, and the bar above lands on its top after 2 mm down (the block hangs about 1 mm down under its own weight). A
  crash or a tug can't bend the springs past either, and at the top stop they're well within their strength.
- **Handle the block, not the pen.** The springs are strong up and down but much weaker to the side and front to back,
  and a clamped pen is a long lever. Pushing the top of a clamped pen front or back with more than about 300 g (PETG)
  or 230 g (PLA) can bend them. Hold the block when you fit, adjust or remove a pen, and when you turn the knob.

## Checked in the computer

Not printed yet.

- One solid; the grid is a separate piece that touches nothing: it's 0.2 mm under the backplate.
- With the springs cut away it's exactly two pieces, the pen block and the rest. The pen block is at least 1 mm clear
  of everything round it, and the springs stay at least 1 mm clear of everything over the whole travel, stop to stop
  (front-view model, every 0.25 mm of travel).
- Layer by layer, the only flat overhangs are the backplate over the grid and the back wall, which bridges between
  columns: about 25 mm behind the pen block, with 3 mm of air under it so a sag can't reach the block, and 8 mm beside
  it. Apart from the knob thread and the 1 mm ledge where it ends (both as on the Kobra one piece), everything else
  rises at 45° or steeper.
- The springs are 0.85 mm thick and slice to two lines on every layer, about 0.82 mm wide.
- The backplate is `backplate-for-screws` with its three screw holes filled in; outline, clips and tabs unchanged.
- **3D spring tests**, the same tests as [../TESTING.md](../TESTING.md), held where the holder joins the backplate,
  on a solid model at the springs' working point (straight):

| | PETG | PLA |
|---|---|---|
| Pressure per mm of give | 26.6 g | 34.3 g |
| Travel up / down from as printed | 8 / 2 mm | 4 / 2 mm |
| Spring stress at the top stop (front-view model) | 21 MPa | 18 MPa |
| Paper drag 0.3 N sideways / front-back: tip moves | 0.041 / 0.142 mm | 0.044 / 0.136 mm |
| Knob torque: springs buckle at | 0.68 N·m | 0.95 N·m |
| Push at the top of a 140 mm pen, front/back: springs reach 30 MPa at | 3.2 N (about 330 g) | 2.3 N (about 235 g) |
| Moving weight with a 12 g pen / sag / lowest natural frequency | 26.8 g / 1.0 mm / 15 Hz | 26.4 g / 0.8 mm / 17 Hz |

The longer, softer springs trade some stiffness for the travel and pressure: the earlier short springs had about
48 g per mm and 3 mm of travel, and moved about half as much front to back under drag (0.07 mm), with 1 N·m of knob
torque and 20 Hz.
