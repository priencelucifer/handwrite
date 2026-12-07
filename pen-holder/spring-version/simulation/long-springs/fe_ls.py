# python fe_ls.py simdir : assembly_tests.py on the long S-spring holder, in its straight-spring test form (springs
# straight at z +-19, pen block raised by the precurve: the holder at its working point). Held at its back face
# (y = 0), where it joins the A1 backplate; pen V apex at y 5.8, knob at the front face (y 31.65).
import sys, os, math, inspect, struct, numpy as np
sys.path.insert(0, sys.argv[1]); import fe_solid as F, assembly_tests as A
HERE = os.path.dirname(os.path.abspath(__file__))
src = inspect.getsource(A.models)
for a, b in (("pl['z'] + [18.4, -18.4]", "pl['z'] + [19.0, -19.0]"),
             ("sorted((sgn * 17.975, sgn * 18.825))", "sorted((sgn * 18.575, sgn * 19.425))"),
             ("fixed=lambda X: X[:, 1] < -7 + 1e-6", "fixed=lambda X: X[:, 1] < 1e-6"),
             ("rigid=(box, (0, PEN_Y, 0))", "rigid=(box, (0, PEN_Y, DZ))")):
    assert src.count(a) == 1, a; src = src.replace(a, b)
exec(src, A.__dict__)
rs = inspect.getsource(A.run)
for a, b in (("tip = (0, PEN_Y, -TIP)", "tip = (0, PEN_Y, DZ - TIP)"),
             ("top = (0, PEN_Y, -TIP + 140)", "top = (0, PEN_Y, DZ - TIP + 140)"),
             ("(0, PEN_Y, -TIP + 140 * (i + 0.5) / 8)", "(0, PEN_Y, DZ - TIP + 140 * (i + 0.5) / 8)"),
             ("(reaches the frame, 1.8 mm, at {1.8 / back:.0f} N)", "(reaches the frame, 3 mm, at {3.0 / back:.0f} N)"),
             ("((0, -1, 0), '-y (back)', 1.8)", "((0, -1, 0), '-y (back)', 3.0)"),
             ("pm = [(m.vol[m.in_rigid].sum() * rho * 0.6, (0, 8, 0)), (3e-6, (0, box[3] - 3, 0))]",
              "pm = [(m.vol[m.in_rigid].sum() * rho * 0.6, (0, 18, DZ)), (KNOB_VOL * rho * 0.85, (0, 36, DZ))]")):
    assert rs.count(a) == 1, a; rs = rs.replace(a, b)
exec(rs, A.__dict__)
# knob volume from its STL (divergence theorem), printed with 5 walls: taken as 85 % solid
knob = os.path.join(sys.argv[1], '..', 'kobra-2-neo', 'thumbscrew.stl')
t = F.read_stl(knob); A.KNOB_VOL = abs(np.einsum('ij,ij->i', t[:, 0], np.cross(t[:, 1], t[:, 2])).sum()) / 6
print(f'knob {A.KNOB_VOL:.0f} mm3')
A.PEN_Y = 5.8 + 3.5 * math.sqrt(2)
A.ROOT = ''
for mat, E, dz in (('PETG', 2000.0, 4.0), ('PLA', 3500.0, 2.0)):
    A.DZ = dz
    A.HOLDERS = [(f'{mat}, long S-springs at their working point ({dz:.0f} mm up)', os.path.join(HERE, f'LS-straight-{mat}-print.stl'),
                  31.65, E, (-11.6, 11.6, 4.2, 31.65, -16.0 + dz, 10.5 + dz), [(0, 31.65, dz)])]
    A.run()
