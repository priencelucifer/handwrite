"""Every holder, assembled, in the 3D solid model (fe_solid.py): the whole printed part from its STL, held where it
screws (or slides) onto the backplate, with the pen block and pen as one rigid body.

python assembly_tests.py [stl-folder]   (default: the STLs next to this folder)
"""
import math, os, sys
import numpy as np
import fe_solid as F

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..')
TIP = 35.0                         # pen tip below the block centre (mm)
PEN_Y = -1.4 + 3.5 * math.sqrt(2)  # axis of a 7 mm pen sitting in the 90-degree V (apex y = -1.4)
G = 9.81
# name, STL (print orientation), front y (print z = front - y), E, rigid block box, where the pen is clamped
# (the all-printed holders are not in this repository; they are skipped when their STL is missing)
HOLDERS = [
    ('PETG, screws', 'PETG/spring-pen-holder-PETG.stl', 19.5, 2000.0, (-9, 9, -3, 19.5, -14.5, 14.5), [(0, 19.5, 7)]),
    ('PLA, screws', 'PLA/spring-pen-holder-PLA.stl', 19.5, 3500.0, (-9, 9, -3, 19.5, -14.5, 14.5), [(0, 19.5, 7)]),
    ('PETG, all printed', 'all-printed/spring-pen-holder-printed-PETG.stl', 24.45, 2000.0, (-13, 13, -3, 24.45, -14.5, 14.5), [(0, 24.45, 0)]),
    ('PLA, all printed', 'all-printed/spring-pen-holder-printed-PLA.stl', 24.45, 3500.0, (-13, 13, -3, 24.45, -14.5, 14.5), [(0, 24.45, 0)]),
]


def planes_of(tris):
    n = np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0])
    n /= np.linalg.norm(n, axis=1)[:, None] + 1e-30
    return {ax: sorted(set(np.round(tris[np.abs(n[:, i]) > 0.9999][:, 0, i], 3))) for i, ax in enumerate('xyz')}


def models(stl, front, E, box):
    """The holder as built, and the same with everything but the springs made rigid."""
    t = F.read_stl(stl)
    t = np.stack([t[..., 0], front - t[..., 2], t[..., 1]], -1)  # print (X, Y, Z) -> holder (x, y, z)
    pl = planes_of(t)
    lo, hi = t.reshape(-1, 3).min(0), t.reshape(-1, 3).max(0)
    xs = F.grid_lines(lo[0], hi[0], pl['x'], 1.0)
    ys = F.grid_lines(lo[1], hi[1], pl['y'], 1.5)
    zs = F.grid_lines(lo[2], hi[2], pl['z'] + [18.4, -18.4], 1.0)  # +-18.4: two elements through each blade
    act = F.voxelize(t, xs, ys, zs)
    # spring blades: cells in a blade's thickness band (|z| 17.975..18.825) with nothing just above and below
    flags = np.zeros(act.shape, bool)
    for sgn in (1, -1):
        z0, z1 = sorted((sgn * 17.975, sgn * 18.825))
        band = [k for k in range(len(zs) - 1) if zs[k] >= z0 - 1e-6 and zs[k + 1] <= z1 + 1e-6]
        kb, ka = min(band) - 1, max(band) + 1
        clear = (~act[:, :, kb] if kb >= 0 else True) & (~act[:, :, ka] if ka < act.shape[2] else True)
        for k in band:
            flags[:, :, k] = act[:, :, k] & clear
    I, J, K = np.nonzero(act)
    blade = flags[I, J, K]
    out = []
    for stiff in (None, ~blade):
        m = F.Model(xs, ys, zs, act, E, rigid=(box, (0, PEN_Y, 0)), fixed=lambda X: X[:, 1] < -7 + 1e-6, stiff=stiff)
        m.blade = blade
        out.append(m)
    return out


def run():
    tip = (0, PEN_Y, -TIP)
    print(f"Pen tip {TIP:.0f} mm below the block centre, on the axis of a 7 mm pen. Stresses are surface (von Mises) "
          f"values: 'blade' = the springs, 'ends' = their last 1 mm (sharp corners, see corner_study.py), 'frame' = the rest.")
    for name, rel, front, E, box, clamps in HOLDERS:
        path = os.path.join(ROOT, rel)
        if not os.path.exists(F.long_path(path)):
            print(f"\n== {name}: {rel} not found, skipped")
            continue
        m, mr = models(path, front, E, box)
        cb, db = m.cells[m.blade], m.dims[m.blade]
        xa, xr = (cb[:, 0] - db[:, 0] / 2).min(), (cb[:, 0] + db[:, 0] / 2).max()
        bset = {tuple(np.round(c, 5)) for c in cb}
        isblade = lambda c: np.array([tuple(np.round(q, 5)) in bset for q in c], bool)
        mid = lambda c: (c[:, 0] > xa + 1) & (c[:, 0] < xr - 1)
        zones = (('blade', lambda c: isblade(c) & mid(c)), ('ends', lambda c: isblade(c) & ~mid(c)), ('frame', lambda c: ~isblade(c)))

        def report(u, scale=1.0):
            out = []
            for lab, w in zones:
                v, at = m.peak(u, w)
                out.append(f"{lab} {v * scale:.1f}" + (f" ({at[0]:.0f},{at[1]:.0f},{at[2]:.0f})" if at is not None else ""))
            return ', '.join(out) + ' MPa'

        def blade_peak(u):
            return m.peak(u, zones[0][1])[0]
        print(f"\n== {name}: {int(m.elastic.sum())} elements, {m.nr} unknowns; springs x {xa:.2f}..{xr:.2f} ({xr - xa:.2f} mm)")
        # 1. vertical spring rate at the pen tip, and stress per mm of give
        q, u = m.solve(m.load(tip, (0, 0, 1)))
        k = 1 / m.point_motion(q, tip)[2]
        qr, _ = mr.solve(mr.load(tip, (0, 0, 1)))
        kr = 1 / mr.point_motion(qr, tip)[2]
        mm = m.master_motion(q) * k
        print(f"  spring rate {k:.3f} N/mm = {k * 1000 / G:.1f} g/mm at the pen tip (frame rigid: {kr * 1000 / G:.1f} g/mm)")
        print(f"  per mm of give: {report(u, k)}")
        print(f"    block slides x {mm[0] * 1000:+.1f} um, y {mm[1] * 1000:+.1f} um, tilts {np.degrees(mm[3:]).round(3)} deg per mm")
        # 2. paper drag 0.3 N at the tip
        for ax, lab in ((0, 'sideways'), (1, 'front/back')):
            f = [0, 0, 0]
            f[ax] = 0.3
            q, u = m.solve(m.load(tip, f))
            qr, _ = mr.solve(mr.load(tip, f))
            print(f"  drag 0.3 N {lab:10s}: tip moves {m.point_motion(q, tip)[ax] * 1000:5.1f} um "
                  f"(frame rigid: {mr.point_motion(qr, tip)[ax] * 1000:4.1f} um)")
        # 3. pressing a pen-clamp insert (or pushing the knob) toward the back, and screw torque
        for p in clamps:
            q, u = m.solve(m.load(p, (0, -1, 0)))
            back = -min(m.point_motion(q, (x, box[2], z))[1] for x in box[:2] for z in box[4:])
            lam = m.buckling(u, k=1)
            sb = blade_peak(u)
            print(f"  push toward the back at {p}, per N: {report(u)}")
            print(f"    block back moves {back * 1000:.0f} um/N (reaches the frame, 1.8 mm, at {1.8 / back:.0f} N); "
                  f"springs reach 30 MPa at {30 / sb:.0f} N; buckle at {lam[0]:.0f} N")
            q, u = m.solve(m.load(p, (0, 0, 0), (0, 500, 0)))
            lam = m.buckling(u, k=1)
            print(f"  screw torque 0.5 N m at {p}: {report(u)}; buckles at {0.5 * lam[0]:.2f} N m")
        # 4. knocks at the tip: does the block reach the frame before the springs yield or buckle?
        for f, lab, gap in (((1, 0, 0), '+x', 1.0), ((-1, 0, 0), '-x', 1.0), ((0, 1, 0), '+y (front)', None), ((0, -1, 0), '-y (back)', 1.8)):
            q, u = m.solve(m.load(tip, f))
            lam = m.buckling(u, k=1)
            corners = [m.point_motion(q, (x, y, z)) for x in box[:2] for y in box[2:4] for z in box[4:]]
            ax = 0 if f[0] else 1
            mv = max(abs(c[ax]) for c in corners)
            stop = f"reaches the frame at {gap / mv:.0f} N" if gap else "no stop that way"
            print(f"  knock at the tip {lab:10s}, per N: {report(u)}")
            print(f"    springs reach 30 MPa at {30 / blade_peak(u):.1f} N; buckle at {lam[0]:.1f} N; block {stop}")
        # 4b. pushing the top end of a 140 mm pen (105 mm above the block centre), as when fitting or bumping it
        top = (0, PEN_Y, -TIP + 140)
        for f, lab in (((1, 0, 0), 'sideways'), ((0, 1, 0), 'front/back')):
            q, u = m.solve(m.load(top, f))
            lam = m.buckling(u, k=1)
            print(f"  push at the top of the pen {lab:10s}, per N: {report(u)}")
            print(f"    springs reach 30 MPa at {30 / blade_peak(u):.1f} N; buckle at {lam[0]:.1f} N")
        # 5. vibration: block (60 % solid), 2 screws + inserts 3 g, a 12 g pen 140 mm long from the tip up
        rho = 1.27e-9 if E < 3000 else 1.24e-9
        pm = [(m.vol[m.in_rigid].sum() * rho * 0.6, (0, 8, 0)), (3e-6, (0, box[3] - 3, 0))]
        pm += [(12e-6 / 8, (0, PEN_Y, -TIP + 140 * (i + 0.5) / 8)) for i in range(8)]
        fr = m.modes(pm, rho * 0.7, k=4)
        mass = sum(p[0] for p in pm) * 1e6
        print(f"  moving mass {mass:.1f} g: sags {mass / 1000 * G / k:.2f} mm under its own weight; "
              f"lowest natural frequencies {', '.join(f'{x:.0f}' for x in fr)} Hz")


if __name__ == "__main__":
    run()
