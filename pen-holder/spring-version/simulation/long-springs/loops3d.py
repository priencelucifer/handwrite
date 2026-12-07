# python loops3d.py simdir : 3D solid model of a stacked-loop pen holder (three closed loops in series above the pen
# block, hung from a solid anchor fixed at the back face y = 0). Holder frame: x sideways, y depth (back 0, front D),
# z up, block centre 0. Loop ends are modelled square (a straight end wall) so the grid follows every face.
import sys, math, numpy as np
sys.path.insert(0, sys.argv[1]); import fe_solid as F
G = 9.81; TIP = 35.0; D = 31.65; PEN_Y = 5.8 + 3.5 * math.sqrt(2)


def geometry(t, gap, a, b, n=3, link=1.2, post=3.0, anchor_w=12.0, below=0):
    rm = (gap + t) / 2
    boxes, faces_z = [], []
    blk = (-11.6, 11.6, 4.2, D, -16.0, 10.5)
    boxes.append(blk)
    def stack(z_start, sgn):           # loops going away from the block: up (sgn 1) or down (sgn -1)
        z = z_start
        boxes.append((-post, post, D - b, D) + tuple(sorted((z, z + sgn * link))))
        z += sgn * link
        for k in range(n):
            zi0, zi1 = sorted((z, z + sgn * t)); zc = z + sgn * (t / 2 + rm)
            zo0, zo1 = sorted((zc + sgn * (rm - t / 2), zc + sgn * (rm + t / 2)))
            for z0, z1 in ((zi0, zi1), (zo0, zo1)):
                boxes.append((-(a + rm + t / 2), a + rm + t / 2, D - b, D, z0, z1)); faces_z.extend((z0, z1, (z0 + z1) / 2))
            for s in (-1, 1):            # square end walls
                x0, x1 = sorted((s * (a + rm - t / 2), s * (a + rm + t / 2)))
                boxes.append((x0, x1, D - b, D, min(zi0, zo0), max(zi1, zo1)))
            z = (zo1 if sgn > 0 else zo0)
            if k < n - 1:
                boxes.append((-post, post, D - b, D) + tuple(sorted((z, z + sgn * link)))); z += sgn * link
        boxes.append((-post, post, D - b, D) + tuple(sorted((z, z + sgn * link)))); z += sgn * link
        return z
    ztop = stack(10.5, 1)
    boxes.append((-anchor_w, anchor_w, 0.0, D, ztop, ztop + 6.0))          # anchor, fixed at its back face
    fixed_y = [(ztop, ztop + 6.0)]
    if below:
        zb = stack(-16.0, -1)
        boxes.append((-anchor_w, anchor_w, 0.0, D, zb - 6.0, zb)); fixed_y.append((zb - 6.0, zb))
    return boxes, faces_z, blk, fixed_y, rm


def build(E, t, gap, a, b, **kw):
    boxes, fz, blk, fixed_y, rm = geometry(t, gap, a, b, **kw)
    B = np.array(boxes)
    xs = F.grid_lines(B[:, 0].min(), B[:, 1].max(), list(B[:, 0]) + list(B[:, 1]), 1.0)
    ys = F.grid_lines(0.0, D, list(B[:, 2]) + list(B[:, 3]), 1.5)
    zs = F.grid_lines(B[:, 4].min(), B[:, 5].max(), list(B[:, 4]) + list(B[:, 5]) + fz, 1.0)
    c = lambda v: (v[1:] + v[:-1]) / 2
    X, Y, Z = np.meshgrid(c(xs), c(ys), c(zs), indexing='ij')
    act = np.zeros(X.shape, bool)
    for x0, x1, y0, y1, z0, z1 in boxes:
        act |= (X > x0) & (X < x1) & (Y > y0) & (Y < y1) & (Z > z0) & (Z < z1)
    fix = lambda P: (P[:, 1] < 1e-6) & np.any([(P[:, 2] >= z0 - 1e-6) & (P[:, 2] <= z1 + 1e-6) for z0, z1 in fixed_y], 0)
    m = F.Model(xs, ys, zs, act, E, rigid=(blk, (0, PEN_Y, 0)), fixed=fix)
    return m, blk


def run(name, E, t, gap, a, b, **kw):
    m, blk = build(E, t, gap, a, b, **kw)
    tip = (0, PEN_Y, -TIP); top = (0, PEN_Y, -TIP + 140)
    q, u = m.solve(m.load(tip, (0, 0, 1))); k = 1 / m.point_motion(q, tip)[2]
    mm = m.master_motion(q) * k
    print(f"== {name}: t {t} gap {gap} a {a} b {b} {kw}: {int(m.elastic.sum())} elements")
    print(f"  rate {k * 1000 / G:.1f} g/mm; peak {m.peak(u)[0] * k:.1f} MPa per mm; block slides x {mm[0]*1000:+.1f} y {mm[1]*1000:+.1f} um, tilts {np.degrees(mm[3:]).round(3)} deg per mm")
    for ax, lab in ((0, 'sideways'), (1, 'front/back')):
        f = [0, 0, 0]; f[ax] = 0.3
        q, u = m.solve(m.load(tip, f)); print(f"  drag 0.3 N {lab:10s}: tip moves {m.point_motion(q, tip)[ax] * 1000:6.1f} um")
    q, u = m.solve(m.load((0, D, 0), (0, 0, 0), (0, 500, 0))); lam = m.buckling(u, k=1)
    print(f"  knob torque 0.5 N m: peak {m.peak(u)[0]:.1f} MPa, buckles at {0.5 * lam[0]:.2f} N m")
    for f, lab in (((1, 0, 0), 'sideways'), ((0, 1, 0), 'front/back')):
        q, u = m.solve(m.load(top, f)); lam = m.buckling(u, k=1)
        print(f"  push at the top of the pen {lab:10s}: 30 MPa at {30 / m.peak(u)[0]:.1f} N; buckle at {lam[0]:.1f} N")
    rho = 1.27e-9 if E < 3000 else 1.24e-9
    pm = [(m.vol[m.in_rigid].sum() * rho * 0.6, (0, 18, 0)), (8012 * rho * 0.85, (0, 36, 0))]
    pm += [(12e-6 / 8, (0, PEN_Y, -TIP + 140 * (i + 0.5) / 8)) for i in range(8)]
    fr = m.modes(pm, rho * 0.7, k=3); mass = sum(p[0] for p in pm) * 1e6
    print(f"  moving mass {mass:.1f} g, sag {mass / 1000 * G / k:.2f} mm, modes {', '.join(f'{x:.0f}' for x in fr)} Hz")


if __name__ == '__main__':
    for args in sys.argv[2:]:
        nm, *v = args.split(','); kw = {}
        for s in v[5:]: kk, vv = s.split('='); kw[kk] = float(vv) if '.' in vv else int(vv)
        run(nm, *map(float, v[:5]), **kw)
