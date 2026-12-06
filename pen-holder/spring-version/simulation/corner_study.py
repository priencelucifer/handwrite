"""Stress at the ends of a spring blade, where it meets the frame (2D plane stress, fine triangle mesh).

A printed inside corner is close to sharp (radius about 0.2 mm, set by the nozzle), and bending stress peaks there.
The blade (0.85 mm, 34 or 40 mm long) runs between two solid blocks; the right block moves up by 1 mm without turning,
as in the holder. Reports the peak stress in each corner fillet and the spring force, for several corner radii.

python corner_study.py
"""
import math
import numpy as np
import scipy.sparse as sp
import scipy.sparse.linalg as sla
from scipy.spatial import Delaunay


def inside(p, L, t, r, W=3.0, H=3.0):
    x, z = p[:, 0], p[:, 1]
    wall = (x <= 0) & (x >= -W) & (np.abs(z) <= H)
    arm = (x >= L) & (x <= L + W) & (np.abs(z) <= H)
    blade = (x >= 0) & (x <= L) & (np.abs(z) <= t / 2)
    fil = np.zeros(len(p), bool)
    if r > 0:
        for x0, sx in ((0, 1), (L, -1)):  # fillets at both ends, both faces
            for sz in (1, -1):
                cx, cz = x0 + sx * r, sz * (t / 2 + r)
                box = (sx * (x - x0) >= 0) & (sx * (x - x0) <= r) & (sz * z >= t / 2) & (sz * z <= t / 2 + r)
                fil |= box & ((x - cx) ** 2 + (z - cz) ** 2 >= r * r)
    return wall | arm | blade | fil


def mesh(L, t, r, hmin):
    corners = [(0, t / 2), (0, -t / 2), (L, t / 2), (L, -t / 2)]
    pts = []
    for (cx, cz) in corners:  # nested fine grids round each corner
        for half, h in ((0.15 + r, hmin), (0.6 + r, 3 * hmin), (2.0 + r, 0.06), (4.0, 0.15)):
            g = np.arange(-half, half + 1e-9, h)
            X, Z = np.meshgrid(cx + g, cz + g)
            pts.append(np.stack([X.ravel(), Z.ravel()], 1))
    g = np.arange(-3, L + 3 + 1e-9, 0.2)  # coarse everywhere
    X, Z = np.meshgrid(g, np.arange(-3, 3 + 1e-9, 0.2))
    pts.append(np.stack([X.ravel(), Z.ravel()], 1))
    zb = np.linspace(-t / 2, t / 2, 9)  # the blade itself: 8 rows through its thickness
    X, Z = np.meshgrid(np.arange(0, L + 1e-9, 0.1), zb)
    pts.append(np.stack([X.ravel(), Z.ravel()], 1))
    # boundary of fillets, sampled finely
    if r > 0:
        a = np.linspace(0, math.pi / 2, max(20, int(r * math.pi / 2 / hmin)))
        for x0, sx in ((0, 1), (L, -1)):
            for sz in (1, -1):
                cx, cz = x0 + sx * r, sz * (t / 2 + r)
                pts.append(np.stack([cx - sx * r * np.cos(a), cz - sz * r * np.sin(a)], 1))
    p = np.unique(np.round(np.concatenate(pts), 6), axis=0)
    p = p[inside(p, L, t, r)]
    tri = Delaunay(p).simplices
    c = p[tri].mean(1)
    e1, e2 = p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]]
    a2 = e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]
    keep = inside(c, L, t, r) & (np.abs(a2) > 1e-12)
    # drop triangles that bridge the outside (all three edge midpoints must be inside too)
    for i, j in ((0, 1), (1, 2), (2, 0)):
        keep &= inside((p[tri[:, i]] + p[tri[:, j]]) / 2, L, t, r)
    tri = tri[keep]
    used, tri = np.unique(tri, return_inverse=True)  # drop points no triangle uses
    return p[used], tri.reshape(-1, 3)


def solve(L, t, r, E=2000.0, nu=0.36, hmin=0.01, delta=1.0, W=3.0):
    p, tri = mesh(L, t, r, hmin)
    D = E / (1 - nu * nu) * np.array([[1, nu, 0], [nu, 1, 0], [0, 0, (1 - nu) / 2]])
    x, z = p[tri, 0], p[tri, 1]
    b = np.stack([z[:, 1] - z[:, 2], z[:, 2] - z[:, 0], z[:, 0] - z[:, 1]], 1)
    c = np.stack([x[:, 2] - x[:, 1], x[:, 0] - x[:, 2], x[:, 1] - x[:, 0]], 1)
    A = 0.5 * (b[:, 0] * c[:, 1] - b[:, 1] * c[:, 0])
    if (A <= 0).any():
        b, c, A = np.where(A[:, None] < 0, -b, b), np.where(A[:, None] < 0, -c, c), np.abs(A)
    B = np.zeros((len(tri), 3, 6))
    B[:, 0, 0::2], B[:, 1, 1::2], B[:, 2, 0::2], B[:, 2, 1::2] = b, c, c, b
    B /= (2 * A)[:, None, None]
    Ke = np.einsum('eki,kl,elj->eij', B, D, B) * A[:, None, None]  # unit depth
    dofs = np.stack([2 * tri, 2 * tri + 1], 2).reshape(len(tri), 6)
    n = 2 * len(p)
    K = sp.csr_matrix((Ke.ravel(), (np.repeat(dofs, 6, 1).ravel(), np.tile(dofs, (1, 6)).ravel())), shape=(n, n))
    left = np.nonzero(p[:, 0] <= -W + 1e-9)[0]
    right = np.nonzero(p[:, 0] >= L + W - 1e-9)[0]
    u = np.zeros(n)
    fixed = np.concatenate([2 * left, 2 * left + 1, 2 * right, 2 * right + 1])
    u[2 * right + 1] = delta
    free = np.setdiff1d(np.arange(n), fixed)
    u[free] = sla.spsolve(K[free][:, free].tocsc(), -K[free][:, fixed] @ u[fixed])
    f = K @ u
    force = f[2 * right + 1].sum()  # per mm of blade depth
    s = np.einsum('ij,ejk,ek->ei', D, B, u[dofs])
    s1 = 0.5 * (s[:, 0] + s[:, 1]) + np.sqrt((0.5 * (s[:, 0] - s[:, 1])) ** 2 + s[:, 2] ** 2)
    smax = np.maximum(np.abs(s1), np.abs(0.5 * (s[:, 0] + s[:, 1]) - np.sqrt((0.5 * (s[:, 0] - s[:, 1])) ** 2 + s[:, 2] ** 2)))
    cen = p[tri].mean(1)
    near = (np.abs(cen[:, 0]) < r + 0.3) & (np.abs(cen[:, 1]) < t / 2 + r + 0.3)
    mid = (np.abs(cen[:, 0] - L / 4) < 0.5) & (np.abs(np.abs(cen[:, 1]) - t / 2) < 0.06)
    return force, smax[near].max(), smax[mid].max(), len(tri)


if __name__ == "__main__":
    t = 0.85
    for name, E, L in (("PETG", 2000.0, 34.0), ("PLA", 3500.0, 40.0)):
        k_beam = 12 * E * t ** 3 / 12 / L ** 3
        s_beam = 3 * E * t / L ** 2  # surface stress at a guided blade's end, 1 mm of give
        print(f"{name} blade {L:.0f} mm: beam theory (sharp, ideal clamp) {s_beam:.2f} MPa at the ends per mm of give")
        for r in (0.0, 0.2, 0.5, 1.0, 1.5):
            for h in ((0.01, 0.005) if r in (0.2, 1.0) and name == "PETG" else (0.01,)):
                if r == 0 and h != 0.01:
                    continue
                f, peak, mid, ne = solve(L, t, r, E=E, hmin=h)
                tag = "sharp (mesh-dependent)" if r == 0 else f"radius {r:.1f} mm"
                print(f"  {tag:24s} h {h:.3f}: force {f / k_beam:5.3f} x beam, corner peak {peak:5.2f} MPa "
                      f"({peak / s_beam:4.2f} x beam end stress), quarter-length {mid:4.2f} MPa, {ne} triangles")
