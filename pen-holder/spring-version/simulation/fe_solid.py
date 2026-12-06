"""3D solid finite-element model of a printed part, made from its STL.

The part is cut into box-shaped 8-node elements on a rectilinear grid whose lines fall on the part's flat faces, so
box-shaped parts (like the pen holder) are meshed exactly. The elements have incompatible (bending) modes, so a thin
spring blade bends correctly with two elements through its thickness.

Gives linear statics, linear buckling (geometric stiffness) and vibration modes. A rigid region (the pen block with
the pen) is tied to one 6-dof master point. Units: mm, N, MPa, tonne (so frequencies come out in Hz without scaling).

Run `python fe_solid.py` to check it against textbook results.
"""
import math, os, struct
import numpy as np
import scipy.sparse as sp
import scipy.sparse.linalg as sla

GP = np.array([-1.0, 1.0]) / math.sqrt(3)
CORNERS = np.array([(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1),
                    (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)], float)


def dmat(E, nu):
    lam, mu = E * nu / ((1 + nu) * (1 - 2 * nu)), E / (2 * (1 + nu))
    D = np.zeros((6, 6))
    D[:3, :3] = lam
    D[range(3), range(3)] += 2 * mu
    D[range(3, 6), range(3, 6)] = mu
    return D


def bmat(g):
    """Strain [xx, yy, zz, xy, yz, zx] from the gradients g (n x 3) of n shape functions: B (6 x 3n)."""
    B = np.zeros((6, 3 * len(g)))
    for i, (gx, gy, gz) in enumerate(g):
        c = 3 * i
        B[0, c], B[1, c + 1], B[2, c + 2] = gx, gy, gz
        B[3, c], B[3, c + 1] = gy, gx
        B[4, c + 1], B[4, c + 2] = gz, gy
        B[5, c], B[5, c + 2] = gz, gx
    return B


def brick(a, b, c, D):
    """Box element a x b x c with Wilson's incompatible modes, condensed. Returns K (24x24), the strain operators at
    the 8 Gauss points (8x6x24), the shape-function gradients there (8x8x3) and the Gauss-point volume weight."""
    s = np.array([2 / a, 2 / b, 2 / c])
    w = a * b * c / 8
    Kcc, Kci, Kii, pts = np.zeros((24, 24)), np.zeros((24, 9)), np.zeros((9, 9)), []
    for xi in GP:
        for eta in GP:
            for ze in GP:
                gN = np.stack([CORNERS[:, 0] * (1 + eta * CORNERS[:, 1]) * (1 + ze * CORNERS[:, 2]),
                               CORNERS[:, 1] * (1 + xi * CORNERS[:, 0]) * (1 + ze * CORNERS[:, 2]),
                               CORNERS[:, 2] * (1 + xi * CORNERS[:, 0]) * (1 + eta * CORNERS[:, 1])], 1) / 8 * s
                gP = np.diag([-2 * xi, -2 * eta, -2 * ze]) * s  # modes 1-xi^2, 1-eta^2, 1-zeta^2
                Bc, Bi = bmat(gN), bmat(gP)
                Kcc += Bc.T @ D @ Bc * w
                Kci += Bc.T @ D @ Bi * w
                Kii += Bi.T @ D @ Bi * w
                pts.append((Bc, Bi, gN))
    R = np.linalg.solve(Kii, Kci.T)  # internal modes = -R u
    return Kcc - Kci @ R, np.array([Bc - Bi @ R for Bc, Bi, _ in pts]), np.array([g for *_, g in pts]), w


def long_path(path):
    path = os.path.abspath(path)
    return '\\\\?\\' + path if os.name == 'nt' and len(path) > 240 else path  # past Windows' 260-character limit


def read_stl(path):
    raw = open(long_path(path), 'rb').read()
    n = struct.unpack('<I', raw[80:84])[0]
    rec = np.frombuffer(raw[84:84 + 50 * n], dtype=np.dtype([('n', '<3f4'), ('v', '<9f4'), ('a', '<u2')]))
    return rec['v'].reshape(n, 3, 3).astype(float)


def grid_lines(lo, hi, planes, hmax):
    """Grid lines through every plane in [lo, hi] (planes closer than 0.05 mm merged), split to at most hmax."""
    p = sorted(set([lo, hi] + [q for q in planes if lo - 1e-6 <= q <= hi + 1e-6]))
    keep = [p[0]]
    for q in p[1:]:
        if q - keep[-1] > 0.05:
            keep.append(q)
    keep[-1] = max(keep[-1], hi)
    lines = [keep[0]]
    for q0, q1 in zip(keep, keep[1:]):
        n = max(1, math.ceil((q1 - q0) / hmax - 1e-9))
        lines += [q0 + (q1 - q0) * k / n for k in range(1, n + 1)]
    return np.array(lines)


def voxelize(tris, xs, ys, zs):
    """Cells whose centre is inside the closed mesh (vertical ray parity per column)."""
    xc = (xs[1:] + xs[:-1]) / 2 + 1.234e-4
    yc = (ys[1:] + ys[:-1]) / 2 + 2.345e-4  # off any edge of the mesh
    zc = (zs[1:] + zs[:-1]) / 2
    A, B, C = tris[:, 0], tris[:, 1], tris[:, 2]
    det = (B[:, 1] - C[:, 1]) * (A[:, 0] - C[:, 0]) + (C[:, 0] - B[:, 0]) * (A[:, 1] - C[:, 1])
    keep = np.abs(det) > 1e-12  # faces seen edge-on from above are never crossed
    A, B, C, det = A[keep], B[keep], C[keep], det[keep]
    xmin, xmax = np.minimum(np.minimum(A[:, 0], B[:, 0]), C[:, 0]), np.maximum(np.maximum(A[:, 0], B[:, 0]), C[:, 0])
    out = np.zeros((len(xc), len(yc), len(zc)), bool)
    for i, x in enumerate(xc):
        m = (xmin <= x) & (xmax >= x)
        a, b, c, d = A[m], B[m], C[m], det[m]
        for j, y in enumerate(yc):
            l1 = ((b[:, 1] - c[:, 1]) * (x - c[:, 0]) + (c[:, 0] - b[:, 0]) * (y - c[:, 1])) / d
            l2 = ((c[:, 1] - a[:, 1]) * (x - c[:, 0]) + (a[:, 0] - c[:, 0]) * (y - c[:, 1])) / d
            l3 = 1 - l1 - l2
            h = (l1 >= 0) & (l2 >= 0) & (l3 >= 0)
            zh = np.sort(l1[h] * a[h, 2] + l2[h] * b[h, 2] + l3[h] * c[h, 2])
            out[i, j] = np.searchsorted(zh, zc) % 2 == 1
    return out


def skew(r):
    return np.array([[0, -r[2], r[1]], [r[2], 0, -r[0]], [-r[1], r[0], 0]])


class Model:
    """xs, ys, zs: grid lines; act: active cells. rigid: (box, master point) or None: nodes in the box move as one rigid
    body with the master. fixed(X) -> bool per node. master_fix: master dofs held at zero (0-2 move, 3-5 turn)."""

    def __init__(self, xs, ys, zs, act, E, nu=0.36, rigid=None, fixed=None, master_fix=(), stiff=None):
        """stiff: per active cell, True = 1000 times stiffer (to see what the rest contributes)."""
        self.E, self.nu, self.D = E, nu, dmat(E, nu)
        ny, nz = len(ys), len(zs)
        I, J, K = np.nonzero(act)
        off = ((CORNERS + 1) / 2).astype(int)
        gid = ((I[:, None] + off[:, 0]) * ny + (J[:, None] + off[:, 1])) * nz + (K[:, None] + off[:, 2])
        used, inv = np.unique(gid, return_inverse=True)
        conn = inv.reshape(gid.shape)
        ii, rem = np.divmod(used, ny * nz)
        jj, kk = np.divmod(rem, nz)
        self.X = X = np.stack([xs[ii], ys[jj], zs[kk]], 1)
        dims = np.stack([xs[I + 1] - xs[I], ys[J + 1] - ys[J], zs[K + 1] - zs[K]], 1)
        self.cells = np.stack([xs[I] + dims[:, 0] / 2, ys[J] + dims[:, 1] / 2, zs[K] + dims[:, 2] / 2], 1)
        self.vol = dims.prod(1)
        nn = len(X)
        slave = np.zeros(nn, bool)
        if rigid:
            (x0, x1, y0, y1, z0, z1), self.master = rigid
            t = 1e-6
            slave = ((X[:, 0] > x0 - t) & (X[:, 0] < x1 + t) & (X[:, 1] > y0 - t) & (X[:, 1] < y1 + t)
                     & (X[:, 2] > z0 - t) & (X[:, 2] < z1 + t))
        else:
            self.master = np.zeros(3)
        self.master = np.asarray(self.master, float)
        fix = fixed(X) if fixed else np.zeros(nn, bool)
        fix &= ~slave
        # elements whose nodes all move rigidly (or are all held) carry no strain: left out
        elastic = ~(slave[conn].all(1) | fix[conn].all(1))
        self.conn, self.dims, self.elastic = conn, dims, elastic
        self.in_rigid = slave[conn].all(1)
        # reduced dofs: 3 per free node, then 6 for the master
        free = ~slave & ~fix
        nf = int(free.sum())
        idx = -np.ones(nn, int)
        idx[free] = np.arange(nf)
        mdofs = [k for k in range(6) if k not in master_fix]
        nr = 3 * nf + len(mdofs)
        rows, cols, vals = [], [], []
        fn = np.nonzero(free)[0]
        for d in range(3):
            rows.append(3 * fn + d); cols.append(3 * idx[fn] + d); vals.append(np.ones(nf))
        mcol = {k: 3 * nf + i for i, k in enumerate(mdofs)}
        for n in np.nonzero(slave)[0]:
            Rm = np.hstack([np.eye(3), -skew(X[n] - self.master)])  # u = u_m + theta x r
            for d in range(3):
                for k in mdofs:
                    if Rm[d, k]:
                        rows.append([3 * n + d]); cols.append([mcol[k]]); vals.append([Rm[d, k]])
        self.T = sp.csr_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), shape=(3 * nn, nr))
        self.mdofs, self.nr, self.nn = mdofs, nr, nn
        # element groups by size and stiffness (one element matrix per group)
        flag = np.zeros(len(dims)) if stiff is None else np.asarray(stiff, float)
        key = np.column_stack([np.round(dims, 6), flag])
        self.groups, self.gD = {}, {}
        for g in np.unique(key[elastic], axis=0):
            sel = np.nonzero(elastic & (key == g).all(1))[0]
            D = self.D * (1000.0 if g[3] else 1.0)
            self.groups[tuple(g)] = (sel, brick(*g[:3], D))
            self.gD[tuple(g)] = D
        self.key = key
        self.edofs = (3 * conn[:, :, None] + np.arange(3)).reshape(len(conn), 24)
        K = self._assemble(lambda sel, br: np.broadcast_to(br[0], (len(sel), 24, 24)))
        self.K = (self.T.T @ K @ self.T).tocsc()
        self.lu = sla.splu(self.K)

    def _assemble(self, elem):
        rows, cols, vals = [], [], []
        for sel, br in self.groups.values():
            ke = elem(sel, br)
            ed = self.edofs[sel]
            rows.append(np.repeat(ed, 24, 1).ravel()); cols.append(np.tile(ed, (1, 24)).ravel()); vals.append(ke.ravel())
        n = 3 * self.nn
        return sp.csr_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), shape=(n, n))

    def load(self, point, force, moment=(0, 0, 0)):
        """Reduced load vector: a force at a point on the rigid body (plus a moment)."""
        F, M = np.asarray(force, float), np.asarray(moment, float) + np.cross(np.asarray(point, float) - self.master, force)
        f = np.zeros(self.nr)
        for i, k in enumerate(self.mdofs):
            f[self.nr - len(self.mdofs) + i] = np.concatenate([F, M])[k]
        return f

    def solve(self, f):
        q = self.lu.solve(f)
        return q, self.T @ q

    def master_motion(self, q):
        m = np.zeros(6)
        for i, k in enumerate(self.mdofs):
            m[k] = q[self.nr - len(self.mdofs) + i]
        return m

    def point_motion(self, q, p):
        m = self.master_motion(q)
        return m[:3] + np.cross(m[3:], np.asarray(p, float) - self.master)

    def stresses(self, u):
        """Gauss-point stresses of every elastic element: dict group -> (elements, sigma (n, 8, 6))."""
        out = {}
        for g, (sel, (ke, Bg, G, w)) in self.groups.items():
            eps = np.einsum('gij,ej->egi', Bg, u[self.edofs[sel]])
            out[g] = (sel, eps @ self.gD[g].T)
        return out

    # Gauss-point values extrapolated to the 8 corners (a blade's surface is where bending stress peaks)
    EXT = np.array([[np.prod((1 + math.sqrt(3) * c * (2 * np.array(g) - 1)) / 2)
                     for g in [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]] for c in CORNERS])

    @staticmethod
    def von_mises(s):
        return np.sqrt(0.5 * ((s[..., 0] - s[..., 1]) ** 2 + (s[..., 1] - s[..., 2]) ** 2 + (s[..., 2] - s[..., 0]) ** 2)
                       + 3 * (s[..., 3] ** 2 + s[..., 4] ** 2 + s[..., 5] ** 2))

    def peak(self, u, where=None):
        """Largest von Mises stress (Gauss points) and its place; where(cells) -> bool limits the search."""
        best = (0.0, None)
        for g, (sel, s) in self.stresses(u).items():
            vm = self.von_mises(np.einsum('cg,egi->eci', self.EXT, s)).max(1)
            ok = np.ones(len(sel), bool) if where is None else where(self.cells[sel])
            if ok.any():
                k = np.argmax(np.where(ok, vm, -1))
                if vm[k] > best[0]:
                    best = (vm[k], self.cells[sel[k]])
        return best

    def buckling(self, u, k=3):
        """Load factors at which the load that gave u buckles the part (smallest first; reverse-direction ones are left out)."""
        st = self.stresses(u)

        def kg(sel, br):
            ke, Bg, G, w = br
            s = st[tuple(self.key[sel[0]])][1]  # (n, 8, 6)
            S = np.zeros(s.shape[:2] + (3, 3))
            S[..., 0, 0], S[..., 1, 1], S[..., 2, 2] = s[..., 0], s[..., 1], s[..., 2]
            S[..., 0, 1] = S[..., 1, 0] = s[..., 3]
            S[..., 1, 2] = S[..., 2, 1] = s[..., 4]
            S[..., 0, 2] = S[..., 2, 0] = s[..., 5]
            H = np.einsum('gai,egij,gbj->eab', G, S, G) * w  # (n, 8, 8)
            return np.einsum('eab,cd->eacbd', H, np.eye(3)).reshape(len(sel), 24, 24)
        KG = (self.T.T @ self._assemble(kg) @ self.T).tocsc()
        op = sla.LinearOperator(self.K.shape, matvec=lambda v: self.lu.solve(KG @ v))  # K^-1 KG
        th = sla.eigs(op, k=k + 3, which='LM', return_eigenvectors=False).real  # largest |theta| = smallest |load factor|
        lam = sorted(-1 / t for t in th if t < -1e-12)
        return lam[:k]

    def modes(self, point_masses, rho, k=6):
        """Natural frequencies (Hz). point_masses: (mass t, point) on the rigid body; rho: density of the rest (t/mm^3)."""
        nn = self.nn
        mnode = np.zeros(nn)
        el = ~self.in_rigid
        np.add.at(mnode, self.conn[el].ravel(), np.repeat(self.vol[el] * rho / 8, 8))
        M = sp.diags(np.repeat(mnode, 3))
        Mr = (self.T.T @ M @ self.T).tolil()
        n0 = self.nr - len(self.mdofs)
        for m, p in point_masses:
            R = np.hstack([np.eye(3), -skew(np.asarray(p, float) - self.master)])[:, self.mdofs]
            blk = m * R.T @ R
            for a in range(len(self.mdofs)):
                for b in range(len(self.mdofs)):
                    Mr[n0 + a, n0 + b] += blk[a, b]
        Mr = Mr.tocsc()
        op = sla.LinearOperator(self.K.shape, matvec=lambda v: self.lu.solve(Mr @ v))  # K^-1 M: largest = lowest modes
        mu = np.sort(sla.eigs(op, k=k, which='LM', return_eigenvectors=False).real)[::-1]
        return [math.sqrt(1 / x) / (2 * math.pi) for x in mu]


def box_model(L, b, t, E, nu=0.36, nL=34, nb=6, nt=2, master_fix=()):
    """A bar along x (L), depth y (b), thickness z (t), held at x = 0, with a rigid end plate at x = L."""
    xs, ys, zs = np.linspace(0, L, nL + 1), np.linspace(-b / 2, b / 2, nb + 1), np.linspace(-t / 2, t / 2, nt + 1)
    act = np.ones((nL, nb, nt), bool)
    return Model(xs, ys, zs, act, E, nu, rigid=((L, L, -b, b, -t, t), (L, 0, 0)),
                 fixed=lambda X: X[:, 0] < 1e-9, master_fix=master_fix)


if __name__ == "__main__":
    E, nu = 2000.0, 0.36
    G = E / (2 * (1 + nu))
    # 1. square bar cantilever, tip load: beam theory with shear
    L, a = 30.0, 2.0
    m = box_model(L, a, a, E, nL=30, nb=2, nt=2)
    q, u = m.solve(m.load((L, 0, 0), (0, 0, 1)))
    I = a ** 4 / 12
    th = L ** 3 / (3 * E * I) + L / (5 / 6 * G * a * a)
    print(f"1 cantilever 2x2x30, tip load:       FE {m.master_motion(q)[2]:.4f} mm, theory {th:.4f} mm ({m.master_motion(q)[2] / th - 1:+.1%})")
    # 2. the spring blade, fixed-guided (end may only move up/down): 12EI/L^3
    L, b, t = 34.0, 7.5, 0.85
    m = box_model(L, b, t, E, master_fix=(0, 1, 3, 4, 5))
    q, u = m.solve(m.load((L, 0, 0), (0, 0, 1)))
    I = b * t ** 3 / 12
    k_fe, k_beam = 1 / m.master_motion(q)[2], 12 * E * I / L ** 3
    print(f"2 blade 34x7.5x0.85 fixed-guided:    FE {k_fe:.4f} N/mm, beam {k_beam:.4f} ({k_fe / k_beam - 1:+.1%}), "
          f"plate bound {k_beam / (1 - nu * nu):.4f}")
    s, where = m.peak(u, lambda c: (c[:, 0] > 2) & (c[:, 0] < L - 2))
    print(f"   surface stress, elements 2 mm or more from the ends, 1 N: FE {s:.2f} MPa at x={where[0]:.2f}, "
          f"beam {6 * (L / 2 - where[0] + 0.5) / (b * t * t):.2f} MPa at that element's end")
    # 3. Euler buckling, square column fixed-free: pi^2 E I / (4 L^2)
    L, a = 30.0, 2.0
    m = box_model(L, a, a, E, nL=30, nb=2, nt=2)
    q, u = m.solve(m.load((L, 0, 0), (-1, 0, 0)))
    lam = m.buckling(u, k=1)[0]
    th = math.pi ** 2 * E * a ** 4 / 12 / (4 * L * L)
    print(f"3 Euler column 2x2x30 fixed-free:    FE {lam:.2f} N, theory {th:.2f} N ({lam / th - 1:+.1%})")
    # 4. lateral-torsional buckling of a deep strip cantilever, end load at the centroid in the stiff direction:
    #    P = 4.013 sqrt(E I_weak G J) / L^2 (Timoshenko & Gere)
    L, b, t = 34.0, 7.5, 0.85
    m = box_model(L, b, t, E)
    q, u = m.solve(m.load((L, 0, 0), (0, 1, 0)))
    lam = m.buckling(u, k=1)[0]
    J = b * t ** 3 / 3 * (1 - 0.63 * t / b)
    th = 4.013 * math.sqrt(E * b * t ** 3 / 12 * G * J) / L ** 2
    print(f"4 strip 34x7.5x0.85 tip load, LTB:  FE {lam:.2f} N, theory {th:.2f} N ({lam / th - 1:+.1%})")
