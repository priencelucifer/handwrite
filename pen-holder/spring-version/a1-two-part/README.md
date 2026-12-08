# A1 two part: a holder that slides onto its own backplate, no inserts or screws

A slim backplate clips onto the A1's toolhead, and the spring pen holder slides up onto it on two dovetails until a
printed latch clicks. There are no inserts and no screws: the pen is clamped by a printed M16 × 2 knob screwed into
the front of the pen block. Both parts print flat, with no supports and no grid to break away, and the holder comes
off the backplate with a firm pull down.

It has long springs: two thin bands, 45 mm long, along the top and bottom of the holder, printed with a gentle S-bend
that straightens as the pen pushes up, so the pen block moves straight up and down. Hard stops 0.35 mm away catch the
block sideways, front to back and against twisting, before the springs can buckle. Below the block, a jaw carries the
V that holds the pen on down toward its tip, so the pen sits in a V 33 to 36 mm long instead of 23 mm.

The same holder also slides onto a mount for the Anycubic Kobra 2 Neo: see
[Kobra 2 Neo: two part](../kobra-2-neo/README.md#two-part-no-inserts-or-screws).

![Fitted on the backplate](a1-two-part-fitted.png)

Printed in PLA from the ready-to-print project and writing on an A1:

![On the A1, writing](a1-two-part-photo-on-printer.jpg) ![The three printed parts](a1-two-part-photo-parts.jpg)

| File | What |
|---|---|
| `a1-two-part-PETG-ready-to-print.3mf`, `a1-two-part-PLA-ready-to-print.3mf` | **the easy way:** a Bambu Studio project for the A1 with the holder, the backplate and the knob on one plate and every setting already made |
| `a1-two-part-holder-PETG.stl`, `a1-two-part-holder-PLA.stl` | the holder, lying as it prints: front face down |
| `a1-two-part-backplate-PETG.stl`, `a1-two-part-backplate-PLA.stl` | the backplate, lying as it prints: the face the holder slides onto down. The two differ only in the latch tab, sized for the filament |
| `knob-long.stl` | the knob, standing on its head as it prints |
| `*.step` | CAD of each part. Holder and backplate as they sit on the printer (up = +Y, front = −Z, like the other A1 backplates); the knob as it prints |
| `a1-two-part-fitted.png`, `a1-two-part-side.png`, `a1-two-part-backplate.png`, `knob-long.png` | pictures; `*-photo-*.jpg`: photos of a printed one |

Print the holder and the backplate that match your filament: the springs and the latch tab are sized for it. Any
holder fits either backplate, and the knob can be either. PETG and PLA both work; PETG lasts longer, because PLA
tires sooner under the springs' flexing while drawing.

## Printing

Open the ready-to-print 3MF for your filament in Bambu Studio, pick your filament, and print. All three parts print
together: 1 h 55 min and about 37.5 g in PETG, 1 h 36 min and about 36.5 g in PLA, with the A1's own start routine
(Bambu Studio's A1 profiles, no warnings). Nothing to set: no supports, brim off on the holder, 5 walls on the knob.

- **No brim and no supports on the holder.** The pen block sits 0.35 mm from the frame, and a brim or support would
  weld it solid. The 3MF turns the brim off on the holder itself, so it stays off even if brim is turned on for the
  whole plate (checked: the brim then goes round the backplate and the knob only). If you slice the STL yourself, set
  brim to none and supports off.
- Keep the slicer's elephant-foot compensation on (Bambu's default is fine): a squashed first layer is what could close
  the 0.35 mm gaps.
- In the slicer preview, each spring shows two full lines on every layer.
- From the STLs, separately, each with the start routine: holder 1 h 13 min and 22 g (PETG) or 1 h 0 min and 21 g
  (PLA), backplate 34 min (PETG) or 30 min (PLA) and 9.6 g, knob 46 min (PETG) or 35 min (PLA) and 6.3 g with 5 walls.

After printing, push the pen block up and down with a finger. It should move freely, spring back, and not stick at
the sides.

## Fitting

1. Clip the backplate onto the toolhead like any A1 backplate (see [Backplate](../README.md#backplate)).
2. Hold the holder upright, its back to the backplate, below it. Line its two tongues up with the two grooves that
   open at the backplate's bottom edge, and slide it straight up. It runs a little stiff on the left tongue (two small
   ribs take up the play) and clicks. **Keep pushing until it stops**, with both tongues on the closed tops of their
   grooves: the latch's own push is too gentle to lift it that last fraction of a millimetre.
3. To take it off, steady the toolhead and pull the holder straight down: it lets go at roughly 2 to 4 N (each
   backplate in its own filament). Take it off for normal 3D printing.

Pressure on the pen pushes the holder up against the tops of the grooves, not on the latch. The latch only has to stop
it sliding down. **Steady the holder with your other hand when you pull a cap off the pen:** a tight cap can pull it
down off the backplate.

## Clamping the pen and setting the pressure

1. Screw the knob into the front of the pen block until its tip just shows in the pen window.
2. In Handplot's Printer settings: Pause 2: attach the pen, 120 s. **Pen lift: the key size plus 2 mm** (4 mm, the
   app's default, with a 2 mm key). That lifts the pen about 2 mm off the paper; with less, the springs keep it on the
   paper and it drags between strokes.
3. At pause 2, seen from the front, find the narrow pillar left of the pen block and the 1 mm gap between its top and
   the bar above it. Push the pen block up with a fingertip, slide the key into that gap from the front, lying flat,
   and let go. The block now rests on the key.
4. Slide the pen down until it touches the paper, hold the pen block, and turn the knob finger-tight.
5. Pull the key out. The springs now press the pen onto the paper.
6. The pen offset is the app's default: **X −8.5, Y −32 mm**, measured with the offset test on a printed one (short
   mark 96.5 mm, long line 92 mm). If you opened the app before, type it into Printer settings → Pen offset, or run the
   offset test yourself.

| Hex key or drill bit | PETG | PLA | For |
|---|---|---|---|
| 1.5 mm | about 40 g | about 50 g | fineliners |
| 2 mm | about 50 g | about 65 g | fineliners, felt tips |
| 2.5 mm | about 65 g | about 85 g | gel pens, ballpoints |
| 3 mm | about 80 g | about 100 g | ballpoints, pencils |

- Each 1 mm of key adds about 27 g (PETG) or 35 g (PLA). The table is for a pen of about 12 g; a heavier pen adds its
  extra weight. **Use a key of 3 mm at most.**
- **Pens:** a barrel of 4 to 12 mm (PETG holder) or 4 to 13 mm (PLA holder) where it's clamped. A clip or cap that
  sticks out further than that has to stay above the holder. Slide the pen in from the top: it goes down through the
  block and on through the jaw below it, whose slot is 13.6 mm wide.
- **The jaw** holds the pen in the same V as the block, lower down, so the pen sits straight and can't rock about the
  knob. It moves with the block, so it adds no friction, and it fits any pen the block does.
- **Stops.** The pen block can give 8 mm (PETG) or 4 mm (PLA) upward and 1 mm down from where it was printed. Sideways,
  front to back and against twisting it has 0.35 mm before it lands on the frame, and it lands before the springs
  buckle.
- **Handle the block, not the pen,** when you fit, adjust or remove a pen. The stops protect the springs, but a
  clamped pen is a long lever.

## The latch

A springy tab between two slots near the backplate's edge (on the left, seen from the front), about 19 mm long and
3.5 mm deep, hanging from its root at the top. It bends sideways, in the plate's own plane: 1.8 mm wide on the PETG
backplate, 1.6 mm on the PLA one. Its lower end carries a tooth. A small post on the back of the holder (the bump) rides
up a channel, pushes the tooth aside with a 30° lead-in, passes it, and at the top rests on it with a 45° holding face,
the tooth still pushed 0.3 mm aside. So the tab stays slightly bent and holds the holder up against the tops of the
grooves.

- **Smooth, exact faces.** Every face that slides is a side wall in both prints, drawn by the nozzle's outline, not
  built up from 0.2 mm layers. (An earlier version bent toward the toolhead; there the faces were stair steps only 3
  to 5 layers tall, and the tab could lift into the toolhead cover.)
- **It can't jam.** Pulling the holder down pulls the tab along its length, which pushes the tooth out of the way.
  Clicking it on pushes the tab along its length instead, which is why the lead-in is a shallow 30°.
- The tab prints standing on the bed for most of its length and stops 0.5 mm short of the toolhead, so it never rubs
  on it. Where the bump rests it is recessed 0.5 mm over it (a 3 mm bridge), with a 45° ramp, and its root ends in
  rounded slots. The bump is 0.9 mm tall, so its top falls on a whole layer.
- **Simulated** (`latch_fe.py`): a 3D model of the latch cut from each backplate, with the bump pushing the tooth, with
  friction, until it is out of the way. Ranges are for friction 0.2 to 0.5:

| | PETG backplate in PETG | PLA backplate in PLA | PETG backplate printed in PLA | PLA backplate printed in PETG |
|---|---|---|---|---|
| Pull to take the holder off | 2.0 to 3.8 N | 2.2 to 4.1 N | 3.5 to 6.7 N | 1.2 to 2.4 N |
| … at friction 0.8 | 9.7 N, no jam | 10.4 N, no jam | 17 N, no jam | 5.9 N, no jam |
| Push to click it on | 1.0 to 1.9 N | 1.1 to 2.0 N | 1.8 to 3.3 N | 0.6 to 1.2 N |
| Peak stress at the tab's root | 17 to 18 MPa | 23 to 24 MPa | 30 to 32 MPa | 13 to 14 MPa |
| … at friction 0.8, at the start of the recess | 30 MPa | 37 MPa | 53 MPa | 21 MPa |
| Tab buckles at (× the push or pull) | 15 or more | 17 or more | 15 or more | 17 or more |
| Resting push holding the holder up | 0.6 N | 0.75 N | 1.1 N | 0.45 N |
| Tab's back moves toward the toolhead (0.5 mm clear) | 0.12 mm | 0.08 mm | 0.12 mm | 0.08 mm |

  Printed PETG and PLA both break at about 45 to 60 MPa along their lines. Each backplate in its own filament works at
  about half of that or less. **Print the backplate that matches your filament:** the PETG one printed in PLA works
  its tab harder (32 MPa, and near breaking if the faces are very grippy), and the PLA one printed in PETG holds weakly.
- **Checked again independently:** a separate review, given only the STLs, found the same picture with its own 2D model:
  pull-off 1.9 to 3.4 N (PETG) and 2.1 to 3.8 N (PLA), tab root 16 to 22 MPa, the tab's back moving 0.05 mm toward
  the toolhead, and no jam unless friction reaches about 1.
- Holder and pen weigh about 35 g (0.35 N), so the latch holds several times their weight. Pulling a cap off the pen
  pulls the holder down just like taking it off, so **steady the holder when you uncap a pen.**
- Take the holder off for normal 3D printing: PLA slowly loses its springiness when warm, and the latch's resting push
  would fade.

## Checked in the computer

Not printed yet.

- Each part is one solid. With the springs cut away the holder is exactly two pieces, the pen block and the rest.
- **Sliding on:** slid along its whole path in CAD, the holder touches the backplate only where intended: the latch bump
  over the catch, and the two ribs on the left tongue (0.05 mm into the groove, tapered in over 3 mm). Both tongues
  stop on the closed ends of their grooves.
- **Travel:** at every 2 mm from stop to stop, the pen block is 0.35 mm from the frame everywhere, and lands on the
  stops at −1 and +8 mm (PETG) or +4 mm (PLA).
- **Pens:** cylinders of 4 to 12 mm (PETG) and 4 to 13.5 mm (PLA) sit in the V without touching anything; a 13 mm pen
  just touches a PETG spring. The jaw stays 1 mm behind the springs and above the frame's bottom edge at every point
  of the travel, and its walls are 3 mm thick. The knob is a right-hand M16 × 2 with 4 mm more thread than the Kobra knob and a tip that
  tapers to 8 mm across, so thick pens still get several turns of thread and a 4 mm pen still fits the V. It screws
  into the block in CAD with no overlap.
- **Slicing:** Bambu Studio's A1 profiles slice every part with no warnings. The springs are two lines on every layer,
  and no line crosses the 0.35 mm gaps on any layer, nor the latch tab's slots (0.9 to 1 mm beside it, 0.9 mm below
  its tooth). The only overhangs are the thread, the rib ends (0.5 mm), the
  tops of the backplate's grooves (7 mm bridges), the roof of the bump's channel and a 3 mm
  bridge in the latch tab. The jaw's underside and sides rise at 45°, so it needs no supports.
- **The ready-to-print 3MFs**, sliced exactly as saved: every setting is Bambu Studio's own (A1 0.4 nozzle, 0.20 mm
  Standard, Generic PETG or PLA, Textured PEI plate) apart from the holder's brim and the knob's walls, and the G-code
  runs the A1's own start and end routines and heats to the filament's temperatures (PETG 255 °C, bed 80 °C; PLA
  220 °C, bed 65 °C). Drawn at its real width, every printed line stays within 0.12 mm of its part's edge and no gap
  is bridged on any layer; the knob gets its 5 walls. (Until 8 December 2026 the projects carried a generic start
  G-code that held the nozzle at 205 °C, too cold for PETG. A test now stops that from being published again.)
- **Layers:** the holder's back face falls halfway through a 0.2 mm layer, so the slicer puts it 0.1 mm one way or
  the other. That makes the bump 0.8 or 1.0 mm tall (still 0.4 mm or more clear of its channel's roof) and can take
  up to 0.07 mm of the dovetails' 0.15 mm play. Neither stops it working.
- **3D spring tests**, the same tests as [../TESTING.md](../TESTING.md), held at the holder's back face, on a solid
  model at the springs' working point (straight):

| | PETG | PLA |
|---|---|---|
| Pressure per mm of give | 27.3 g | 35.2 g |
| Paper drag 0.3 N sideways / front-back: tip moves | 0.028 / 0.089 mm | 0.034 / 0.102 mm |
| Knob torque: the block lands on the frame at / the springs would buckle at | 0.58 / 0.77 N·m | 0.72 / 1.00 N·m |
| Knock at the pen tip sideways: lands at / would buckle at | 6–8 N / 8.7 N | 5 N / 11 N |
| Knock at the pen tip front or back: lands at / would buckle at | 3 N / 10.7 N | 3 N / 12.9 N |
| Push at the top of a 140 mm pen, front/back: lands at / would buckle at | 1.2 N / 4.0 N | 1.2 N / 5.1 N |
| Moving weight with a 12 g pen / sag / lowest natural frequency | 26.6 g / 0.95 mm / 15.5 Hz | 26.7 g / 0.75 mm / 17 Hz |

  (The jaw adds 1.5 g (PETG) or 1.9 g (PLA) to the pen block. The last row is scaled for it; the springs' stiffness
  doesn't change, and the page simulation below ran before the jaw.)

- **A whole page, simulated:** a Handplot page run through a model of the A1's motion (accelerations of 10 000 and
  20 000 mm/s²) with the pen on these springs, a 2 mm key, paper friction and the stiffness above. The pen never
  left the paper while drawing; lines stayed within 0.1 mm of their path (PETG; 0.13 mm in PLA). The springs flex by at
  most 10 MPa in PETG and 16 MPa in PLA, which is why PETG is recommended for a long life.
