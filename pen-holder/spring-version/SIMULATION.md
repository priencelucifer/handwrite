# Spring pen holder: simulation data

These are computer estimates, not measurements. Nothing here has been checked on a printed part yet.
The raw numbers are in [`simulation/results.csv`](simulation/results.csv), and the scripts are in `simulation/`
(Python 3 with numpy).

This page is the spring design itself. The tests of the whole printed part in 3D, the loads during assembly and
handling, the stops, the spring ends, the slicer check and how it works with Handplot are in [TESTING.md](TESTING.md).

## Model

| | |
|---|---|
| Springs | two parallel leaf springs (blades), one above and one below the pen block, forming a parallelogram |
| Blade size | 0.85 mm thick, 7.5 mm deep; 34 mm long (PETG) or 40 mm long (PLA) |
| Blade spacing | 36.8 mm (blade centres at ±18.4 mm from the block centre) |
| Plastic stiffness (E) | PETG 2000 MPa, PLA 3500 MPa (typical for printed parts; real prints vary ±20 % or more) |
| Poisson's ratio | 0.36 |
| Pen tip | 35 mm below the block centre |
| Paper drag | 0.3 N, sideways or front/back |

Two models were used:

1. **Bending model** (`springsim.py`, used by `para2.py`): a 2D large-deflection (corotational) beam model of both
   blades and the block. The block is pushed up and is free to slide and tilt. It gives the force and the highest blade
   stress at each mm of give.
   - Check: a single fixed-guided blade gives 0.4625 N/mm against the textbook 12EI/L³ = 0.4614 N/mm, a 0.2 % difference.
     Its stress is 0.533 MPa against the textbook 0.527 MPa.
2. **3D model** (`frame3d.py`, used by `para.py`): a linear 3D frame of both blades and the block. It gives the
   vertical stiffness and how far paper drag pushes the pen tip.
   - Check: it agrees with the cantilever formulas in both bending directions.

Run `python para2.py` in `simulation/` to print the tables below. It takes a few seconds.

## Pressure and stress as the pen gives

| Give | PETG pressure | PETG stress | PLA pressure | PLA stress |
|---|---|---|---|---|
| 0.5 mm | 24 g | 2.2 MPa | 26 g | 2.8 MPa |
| 1.0 mm | 48 g | 4.5 MPa | 51 g | 5.7 MPa |
| 1.5 mm | 72 g | 6.7 MPa | 77 g | 8.5 MPa |
| 2.0 mm | 96 g | 9.0 MPa | 103 g | 11.4 MPa |
| 2.5 mm | 120 g | 11.3 MPa | 129 g | 14.3 MPa |
| 3.0 mm (hard stop) | 144 g | 13.6 MPa | 155 g | 17.2 MPa |

- **Pressure per mm of give:** PETG about 48 g/mm (0.47 N/mm), PLA about 51 g/mm (0.50 N/mm).
- The force is very nearly straight-line: the stiffness rises less than 2 % between 0 and 4 mm.
- The 3D model gives the same stiffness as the bending model: 48 g/mm for PETG and 51 g/mm for PLA. The 3D model of
  the whole printed part, frame included, gives a few % less (TESTING.md).
- `para2.py` and `results.csv` go on to 4 mm, but the holder can't get there: a hard stop catches the block at 3 mm.
- **Stress margin:** printed PETG and PLA yield at about 45 to 60 MPa. The largest stress, at the 3 mm hard stop, is
  14 MPa (PETG) or 17 MPa (PLA) along the spring. At the rounded spring ends it's about 1.4 times that
  (`corner_study.py`).
- **Preload advice:** PETG up to 2 mm of bend (a 3 mm hex key, see the README). PLA 1.5 mm or less (a 2.5 mm key),
  because PLA slowly creeps and loses force if it stays bent hard.

## Steadiness: how far paper drag pushes the pen tip

| Version | Sideways | Front/back |
|---|---|---|
| Parallelogram, PETG (this design), springs and block | 0.012 mm | 0.038 mm |
| Parallelogram, PLA (this design), springs and block | 0.008 mm | 0.035 mm |
| Parallelogram, PETG, whole printed part (TESTING.md) | 0.018 mm | 0.067 mm |
| Parallelogram, PLA, whole printed part (TESTING.md) | 0.012 mm | 0.058 mm |
| First version: two loop springs, PETG (dropped), springs and block | 0.353 mm | 0.708 mm |

The whole-part rows include the frame's own flex, which the springs-and-block model leaves out.

The first spring design used closed loop springs. The 3D model showed they were soft sideways: the pen would have
lagged a third to two thirds of a millimetre behind every stroke, which spoils small handwriting. The loop version
was 53 g/mm vertically (the 2D model said 62 g/mm, because the pen axis sits in front of the springs and the block
tilts). That result is why the design was changed to the parallelogram.

Run `python frame3d.py` to print the loop version's numbers.

## Other motion

- **Parasitic slide:** as the blades bend, the block also slides a little sideways:
  - about 0.02 mm at 1 mm of give
  - 0.217 mm (PETG) or 0.184 mm (PLA) at 3.5 mm
  At a fixed preload this offset is constant, so it doesn't show in the writing.
- **Tilt** at 3.5 mm of give: 0.14 mrad (PETG), 0.12 mrad (PLA). At 35 mm below the block that's under 0.005 mm at
  the tip.
- **Hard stop:** at 3 mm of give, the bar under the block lands on the pillar beside it, so a crash can't over-bend the
  springs. (An earlier version had no stop before the block's corner reached the top blade at about 3.8 mm, which
  would have overloaded that blade. See TESTING.md.)

## Sensitivity

- **Blade thickness:** stiffness goes with thickness cubed. A blade 0.05 mm thicker (0.90 instead of 0.85 mm) is about
  18 % stiffer, and 0.05 mm thinner is about 17 % softer. Check that the slicer lays each blade as two full lines.
- **Blade length:** stiffness goes with 1/L³. That's why the PLA blades are 40 mm, which offsets PLA's higher
  stiffness (3500 vs 2000 MPa).
- **Material:** E for printed plastic depends on layer adhesion, infill and temperature. A real holder may well be
  ±20 % from these numbers. Measure it with a kitchen scale: push the pen down and read the force at each mm.
