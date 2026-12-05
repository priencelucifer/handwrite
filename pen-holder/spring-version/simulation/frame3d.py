"""Linear 3D frame model of the whole holder: both loop springs and a rigid pen block. Small deflections only.
Holder axes: x sideways, y front (+) / back, z up (pen axis). Loops lie in the x-z plane at y = yc, depth b along y."""
import math, numpy as np

def beam_k(L, E, G, A, Iy, Iz, J):
    """12x12 local stiffness; local x along the beam, Iy: bending with deflection along local z, Iz: along local y."""
    k = np.zeros((12, 12))
    def put(i, j, v): k[i, j] += v; k[j, i] += v if i != j else 0
    a = E * A / L; k[0, 0] = k[6, 6] = a; k[0, 6] = k[6, 0] = -a
    t = G * J / L; k[3, 3] = k[9, 9] = t; k[3, 9] = k[9, 3] = -t
    for (v, r, I, sg) in ((1, 5, Iz, 1), (2, 4, Iy, -1)):  # (transverse dof, rotation dof)
        c = E * I / L ** 3
        m = np.array([[12, 6 * L, -12, 6 * L], [6 * L, 4 * L * L, -6 * L, 2 * L * L], [-12, -6 * L, 12, -6 * L], [6 * L, 2 * L * L, -6 * L, 4 * L * L]]) * c
        idx = [v, r, v + 6, r + 6]
        S = np.diag([1, sg, 1, sg])
        k[np.ix_(idx, idx)] += S @ m @ S
    return k

class Model:
    def __init__(self, E, nu=0.36):
        self.E, self.G = E, E / (2 * (1 + nu))
        self.nodes, self.el = [], []
    def node(self, p):
        self.nodes.append(np.array(p, float)); return len(self.nodes) - 1
    def beam(self, i, j, t, b, stiff=1.0):
        """blade element: in-plane thickness t (normal to the beam inside the x-z plane), depth b along global y"""
        A, Iy, Iz = b * t, b * t ** 3 / 12, t * b ** 3 / 12
        lo, hi = min(t, b), max(t, b)
        J = hi * lo ** 3 / 3 * (1 - 0.63 * lo / hi)
        self.el.append((i, j, A * stiff, Iy * stiff, Iz * stiff, J * stiff))
    def solve(self, fixed, loads):
        n = len(self.nodes); K = np.zeros((6 * n, 6 * n))
        for (i, j, A, Iy, Iz, J) in self.el:
            d = self.nodes[j] - self.nodes[i]; L = np.linalg.norm(d); e1 = d / L
            e2 = np.array([0, 1.0, 0]) if abs(e1[1]) < 0.9 else np.array([1.0, 0, 0])
            e2 = e2 - e1 * (e1 @ e2); e2 /= np.linalg.norm(e2); e3 = np.cross(e1, e2)
            R = np.array([e1, e2, e3]); T = np.kron(np.eye(4), R)
            kl = beam_k(L, self.E, self.G, A, Iy, Iz, J)
            dofs = [6 * i + q for q in range(6)] + [6 * j + q for q in range(6)]
            K[np.ix_(dofs, dofs)] += T.T @ kl @ T
        fix = [6 * i + q for i in fixed for q in range(6)]
        free = np.setdiff1d(np.arange(6 * n), fix)
        Kf = K[np.ix_(free, free)]
        out = []
        for F in loads:
            u = np.zeros(6 * n); u[free] = np.linalg.solve(Kf, F[free]); out.append(u)
        return out

def build(E, t=0.85, b=4.0, a=25.0, gap=3.6, post=3.0, stack=1, zin=10.0, yc=17.5, h=0.5, sep=None):
    """Both springs: the upper one's first loop starts at z = zin above the block centre, the lower one mirrored.
    Returns model, block node, fixed nodes."""
    m = Model(E); blk = m.node((0, 5.0, 0)); fixed = []
    rm = (gap + t) / 2
    for sgn in (1, -1):
        z0 = zin + t / 2  # first inner blade mid-line
        prev = None
        for k in range(stack):
            zi, zo = z0, z0 + 2 * rm; zc = z0 + rm
            pts = []
            nb = math.ceil(2 * a / h)
            inner = [(-a + 2 * a * q / nb, zi) for q in range(nb + 1)]
            nA = max(8, math.ceil(math.pi * rm / h))
            capR = [(a + rm * math.sin(math.pi * q / nA), zc - rm * math.cos(math.pi * q / nA)) for q in range(1, nA + 1)]
            outer = [(a - 2 * a * q / nb, zo) for q in range(1, nb + 1)]
            capL = [(-a - rm * math.sin(math.pi * q / nA), zc + rm * math.cos(math.pi * q / nA)) for q in range(1, nA)]
            pts = inner + capR + outer + capL
            ids = [m.node((x, yc, sgn * z)) for x, z in pts]
            for i, j in zip(ids, ids[1:] + ids[:1]):
                (x1, _, z1), (x2, _, z2) = m.nodes[i], m.nodes[j]
                inpost = abs(z1 - z2) < 1e-9 and abs(x1) <= post + 1e-9 and abs(x2) <= post + 1e-9
                m.beam(i, j, t, b, 1e3 if inpost else 1.0)
            inn = [i for i in ids if abs(abs(m.nodes[i][2]) - zi) < 1e-9 and abs(m.nodes[i][0]) <= post + 1e-9]
            out = [i for i in ids if abs(abs(m.nodes[i][2]) - zo) < 1e-9 and abs(m.nodes[i][0]) <= post + 1e-9]
            if prev is None:
                for i in inn: m.beam(blk, i, 3, 3, 1e3)  # rigid pen block
            else:
                for p, q in zip(sorted(prev, key=lambda i: m.nodes[i][0]), sorted(inn, key=lambda i: m.nodes[i][0])):
                    m.beam(p, q, 2 * post, b, 1e2)  # printed link post between stacked loops
            prev = out
            z0 = zo + t + 1.2 - t / 2 + t / 2  # next loop: 1.2 mm post between blade faces
            z0 = zo + t + 1.2
        fixed += prev
    return m, blk, fixed

def report(E, tipz=-35.0, F=0.3, **kw):
    m, blk, fixed = build(E, **kw)
    n = len(m.nodes); r = np.array([0, 0, tipz])  # tip relative to the block node (pen axis passes through it)
    loads = []
    for d in (np.array([1.0, 0, 0]), np.array([0, 1.0, 0]), np.array([0, 0, 1.0])):
        Fv = np.zeros(6 * n); Fv[6 * blk:6 * blk + 3] = d * F; Fv[6 * blk + 3:6 * blk + 6] = np.cross(r, d * F); loads.append(Fv)
    us = m.solve(fixed, loads)
    res = []
    for d, u in zip("xyz", us):
        ub, th = u[6 * blk:6 * blk + 3], u[6 * blk + 3:6 * blk + 6]
        res.append(ub + np.cross(th, r))
    lag_x, lag_y, kz = res[0][0], res[1][1], F / res[2][2]
    return lag_x * 1000, lag_y * 1000, kz * 1000 / 9.81

if __name__ == "__main__":
    lx, ly, kz = report(2000.0)
    print(f"PETG as built: up/down {kz:.0f} g/mm (2D model said 62); tip lag at 0.3 N drag: sideways {lx:.0f} um, front/back {ly:.0f} um")
