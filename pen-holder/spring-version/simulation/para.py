"""One-sided parallelogram: two straight blades along x from a side wall of the frame to the pen block, one above and one
below. Blades are thin in z (t), deep in y (b). Linear 3D, same code as frame3d."""
import numpy as np, frame3d as F

def build(E, L, b, t=0.85, hz=17.0, yc=8.0, xb=-9.0, n=60):
    m = F.Model(E); blk = m.node((0, 5.0, 0)); fixed = []
    for s in (1, -1):
        ids = [m.node((xb - L + L * q / n, yc, s * hz)) for q in range(n + 1)]
        for i, j in zip(ids, ids[1:]):
            # blade: in-plane thickness (normal inside the x-z plane) = t, depth along y = b
            m.beam(i, j, t, b)
        m.beam(blk, ids[-1], 6, 6, 1e3)
        fixed.append(ids[0])
    return m, blk, fixed

def report(E, L, b, tipz=-35.0, F_=0.3, **kw):
    m, blk, fixed = build(E, L, b, **kw)
    n = len(m.nodes); r = np.array([0, 0, tipz]); res = []
    loads = []
    for d in np.eye(3):
        Fv = np.zeros(6 * n); Fv[6 * blk:6 * blk + 3] = d * F_; Fv[6 * blk + 3:6 * blk + 6] = np.cross(r, d * F_); loads.append(Fv)
    for u in m.solve(fixed, loads):
        res.append(u[6 * blk:6 * blk + 3] + np.cross(u[6 * blk + 3:6 * blk + 6], r))
    kz = F_ / res[2][2] * 1000 / 9.81
    return res[0][0] * 1000, res[1][1] * 1000, kz, abs(res[2][0]) / abs(res[2][2]), abs(res[2][1]) / abs(res[2][2])

if __name__ == "__main__":
    for E, name in ((2000.0, "PETG"), (3500.0, "PLA")):
        for L, b in ((30, 8), (35, 8), (35, 10), (40, 10), (40, 12), (45, 12)):
            lx, ly, kz, cx, cy = report(E, L, b)
            s2 = 3 * E * 0.85 * 2 / L ** 2
            print(f"{name} L{L} b{b}: up/down {kz:4.0f} g/mm  stress@2mm {s2:4.1f} MPa  tip lag at 0.3 N: sideways {lx:5.1f} um, front/back {ly:5.1f} um")
