"""Large-deflection beam model (2D corotational Euler-Bernoulli frame) of the pen holder's loop springs.

Units: mm, N, MPa. The spring plane is x (sideways) / z (pen axis). Blades have in-plane thickness t and depth b.
"""
import math
import numpy as np


def corot(xy, u, L0, b0, EA, EI):
    """Internal force (6) and tangent stiffness (6x6) of one corotational beam element, plus N, M1, M2."""
    (x1, z1), (x2, z2) = xy
    dx = x2 + u[3] - x1 - u[0]
    dz = z2 + u[4] - z1 - u[1]
    Ln = math.hypot(dx, dz)
    c, s = dx / Ln, dz / Ln
    beta = math.atan2(dz, dx)
    wrap = lambda a: (a + math.pi) % (2 * math.pi) - math.pi
    t1 = wrap(u[2] + b0 - beta)
    t2 = wrap(u[5] + b0 - beta)
    ul = Ln - L0
    N = EA / L0 * ul
    M1 = 2 * EI / L0 * (2 * t1 + t2)
    M2 = 2 * EI / L0 * (t1 + 2 * t2)
    B = np.array([[-c, -s, 0, c, s, 0],
                  [-s / Ln, c / Ln, 1, s / Ln, -c / Ln, 0],
                  [-s / Ln, c / Ln, 0, s / Ln, -c / Ln, 1]])
    D = np.array([[EA / L0, 0, 0], [0, 4 * EI / L0, 2 * EI / L0], [0, 2 * EI / L0, 4 * EI / L0]])
    f = B.T @ np.array([N, M1, M2])
    r = np.array([-c, -s, 0, c, s, 0])
    z = np.array([s, -c, 0, -s, c, 0])
    K = B.T @ D @ B + N / Ln * np.outer(z, z) + (M1 + M2) / Ln ** 2 * (np.outer(r, z) + np.outer(z, r))
    return f, K, N, M1, M2


class Frame:
    def __init__(self, E, t, b):
        self.E, self.t, self.b = E, t, b
        self.nodes, self.elems = [], []  # elems: (i, j, stiff) ; stiff=True for posts (rigid-ish)
        self.thick = {}  # (i, j) -> in-plane thickness, where not t

    def node(self, x, z):
        self.nodes.append((x, z))
        return len(self.nodes) - 1

    def line(self, pts, stiff=False):
        """Elements along a polyline of points (already finely spaced); returns node ids."""
        ids = [self.node(*p) for p in pts]
        for a, c in zip(ids, ids[1:]):
            self.elems.append((a, c, stiff))
        return ids

    def solve(self, fixed, moving, delta, steps=20, tol=1e-6):
        """fixed: node ids clamped; moving: node ids moved together by (0, delta) with no rotation.
        Returns list of (d, reaction force in z on the moving nodes, max stress)."""
        n = len(self.nodes)
        A, I = self.b * self.t, self.b * self.t ** 3 / 12
        EA, EI = self.E * A, self.E * I
        geo = []
        for (i, j, stiff) in self.elems:
            (x1, z1), (x2, z2) = self.nodes[i], self.nodes[j]
            k = 100.0 if stiff else 1.0
            te = self.thick.get((i, j), self.t)
            ea, ei = self.E * self.b * te, self.E * self.b * te ** 3 / 12
            geo.append((i, j, math.hypot(x2 - x1, z2 - z1), math.atan2(z2 - z1, x2 - x1), ea * k, ei * k, stiff))
        u = np.zeros(3 * n)
        presc = {}
        for i in fixed:
            for d in range(3):
                presc[3 * i + d] = lambda s: 0.0
        for i in moving:
            presc[3 * i] = lambda s: 0.0
            presc[3 * i + 1] = lambda s, i=i: s
            presc[3 * i + 2] = lambda s: 0.0
        pidx = np.array(sorted(presc))
        free = np.setdiff1d(np.arange(3 * n), pidx)
        out = []
        def assemble(u):
            F = np.zeros(3 * n)
            K = np.zeros((3 * n, 3 * n))
            for (i, j, L0, b0, ea, ei, stiff) in geo:
                dofs = [3 * i, 3 * i + 1, 3 * i + 2, 3 * j, 3 * j + 1, 3 * j + 2]
                f, ke, *_ = corot((self.nodes[i], self.nodes[j]), u[dofs], L0, b0, ea, ei)
                F[dofs] += f
                K[np.ix_(dofs, dofs)] += ke
            return F, K
        for k in range(1, steps + 1):
            s = delta * k / steps
            # predictor: move the prescribed nodes and carry the rest along through the current stiffness
            F, K = assemble(u)
            dp = np.array([presc[p](s) for p in pidx]) - u[pidx]
            u[free] += np.linalg.solve(K[np.ix_(free, free)], -F[free] - K[np.ix_(free, pidx)] @ dp)
            u[pidx] += dp
            for it in range(60):
                F = np.zeros(3 * n)
                K = np.zeros((3 * n, 3 * n))
                for (i, j, L0, b0, ea, ei, stiff) in geo:
                    dofs = [3 * i, 3 * i + 1, 3 * i + 2, 3 * j, 3 * j + 1, 3 * j + 2]
                    f, ke, *_ = corot((self.nodes[i], self.nodes[j]), u[dofs], L0, b0, ea, ei)
                    F[dofs] += f
                    K[np.ix_(dofs, dofs)] += ke
                R = -F[free]
                if np.linalg.norm(R) < tol * max(1.0, np.linalg.norm(F)):
                    break
                u[free] += np.linalg.solve(K[np.ix_(free, free)], R)
            else:
                raise RuntimeError(f"no convergence at {s}")
            force = sum(F[3 * i + 1] for i in moving)
            smax = 0.0
            for (i, j, L0, b0, ea, ei, stiff) in geo:
                if stiff:
                    continue
                dofs = [3 * i, 3 * i + 1, 3 * i + 2, 3 * j, 3 * j + 1, 3 * j + 2]
                _, _, N, M1, M2 = corot((self.nodes[i], self.nodes[j]), u[dofs], L0, b0, ea, ei)
                te = self.thick.get((i, j), self.t)
                sb = max(abs(M1), abs(M2)) * 6 / (self.b * te ** 2)
                smax = max(smax, sb + abs(N) / (self.b * te))
            out.append((s, force, smax))
        self.u = u
        return out


def seg(p, q, h):
    n = max(1, math.ceil(math.dist(p, q) / h))
    return [(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n) for k in range(n + 1)]


def loop_model(E, t, b, a, gap, post=3.0, h=0.5, stack=1, tc=None, post_out=None):
    post_out = post if post_out is None else post_out
    """`stack` loops in series between the pen block (below) and the frame (above), like the holder's top spring.
    Each loop: inner and outer blades from -a to a at blade mid-lines, joined by half-circle ends; posts of half-width
    `post` join a loop's outer blade to the next loop's inner blade (rigid), the first inner blade to the pen block,
    and the last outer blade to the frame."""
    fr = Frame(E, t, b)
    zc0 = 0.0
    rm = (gap + t) / 2  # mid-line radius of the ends
    moving, fixed = [], []
    for k in range(stack):
        zi = zc0 - rm  # inner blade mid-line
        zo = zc0 + rm
        inner = seg((-a, zi), (a, zi), h)
        outer = seg((a, zo), (-a, zo), h)
        nA = max(8, math.ceil(math.pi * rm / h))
        capR = [(a + rm * math.sin(math.pi * q / nA), zc0 - rm * math.cos(math.pi * q / nA)) for q in range(nA + 1)]
        capL = [(-a - rm * math.sin(math.pi * q / nA), zc0 + rm * math.cos(math.pi * q / nA)) for q in range(nA + 1)]
        pts = inner + capR[1:] + outer[1:] + capL[1:-1]
        ids = [fr.node(*p) for p in pts]
        for x, y in zip(ids, ids[1:] + ids[:1]):
            fr.elems.append((x, y, False))
            if tc and abs(fr.nodes[x][0]) > a - 1e-9 and abs(fr.nodes[y][0]) > a - 1e-9:
                fr.thick[(x, y)] = tc  # the round ends
        # blades inside a post are held straight: stiffen them
        for e, (x, y, s) in enumerate(fr.elems):
            (x1, z1), (x2, z2) = fr.nodes[x], fr.nodes[y]
            w = post if abs(z1 - zi) < 1e-9 else post_out
            if abs(x1) <= w + 1e-9 and abs(x2) <= w + 1e-9 and abs(z1 - z2) < 1e-9 and abs(z1 - zi) + abs(z1 - zo) < 2 * rm + 1e-6 and (abs(z1 - zi) < 1e-9 or abs(z1 - zo) < 1e-9):
                fr.elems[e] = (x, y, True)
        inner_ids = [i for i in ids if abs(fr.nodes[i][1] - zi) < 1e-9 and abs(fr.nodes[i][0]) <= post + 1e-9]
        outer_ids = [i for i in ids if abs(fr.nodes[i][1] - zo) < 1e-9 and abs(fr.nodes[i][0]) <= post_out + 1e-9]
        if k == 0:
            moving = inner_ids
        else:  # link post: previous outer blade to this inner blade, rigid
            for p, q in zip(sorted(prev_outer, key=lambda i: fr.nodes[i][0]), sorted(inner_ids, key=lambda i: fr.nodes[i][0])):
                if abs(fr.nodes[p][0]) in (0.0, min(post, post_out)):  # three links: the post's middle and both edges
                    fr.elems.append((p, q, True))
        prev_outer = outer_ids
        zc0 += 2 * rm + t + 1.2  # next loop above: a 1.2 mm link post between blades
    fixed = prev_outer
    return fr, moving, fixed


def spring(E, t, b, a, gap, stack=1, travel=3.5, steps=14, tc=None, post=3.0, post_out=None):
    """Both springs of the holder (one above, one below the pen block) as the pen is pushed up by `travel`:
    the upper spring is squeezed, the lower one stretched (a mirrored loop pulled the other way)."""
    fr, mv, fx = loop_model(E, t, b, a, gap, stack=stack, tc=tc, post=post, post_out=post_out)
    up = fr.solve(fx, mv, travel, steps)
    fr2, mv2, fx2 = loop_model(E, t, b, a, gap, stack=stack, tc=tc, post=post, post_out=post_out)
    down = fr2.solve(fx2, mv2, -travel, steps)
    rows = []
    for (d, f1, s1), (_, f2, s2) in zip(up, down):
        rows.append((d, f1 - f2, max(s1, s2)))  # lower spring = mirrored loop moved -d: its force flips sign
    return rows


if __name__ == "__main__":
    # check: one fixed-guided blade, k = 12 E I / L^3, and stress 3 E t d / L^2
    E, t, b, L = 2000.0, 0.85, 4.0, 22.0
    fr = Frame(E, t, b)
    ids = fr.line(seg((0, 0), (L, 0), 0.5))
    res = fr.solve([ids[0]], [ids[-1]], 0.05, steps=1)
    k_fe = res[-1][1] / 0.05
    k_th = 12 * E * (b * t ** 3 / 12) / L ** 3
    print(f"check, guided blade: FE k {k_fe:.4f} N/mm, theory {k_th:.4f}; stress FE {res[-1][2]:.3f}, theory {3 * E * t * 0.05 / L ** 2:.3f} MPa")
    # the holder as designed (PETG): two loops, a=25, gap 3.6, t 0.85, b 4
    for name, E in (("PETG", 2000.0), ("PLA", 3500.0)):
        rows = spring(E, 0.85, 4.0, 25.0, 3.6)
        print(name, "as designed:", "  ".join(f"{d:.2f}mm {f * 1000 / 9.81:.0f}g {s:.1f}MPa" for d, f, s in rows[::2]))
