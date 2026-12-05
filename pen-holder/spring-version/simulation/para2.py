"""Parallelogram blade springs, final check. 3D linear: tip lag. 2D large-deflection: force and stress vs travel."""
import math, numpy as np, springsim as S, para as P

src = open('springsim.py').read().replace(
    "presc[3 * i] = lambda s: 0.0\n            presc[3 * i + 1] = lambda s, i=i: s\n            presc[3 * i + 2] = lambda s: 0.0",
    "presc[3 * i + 1] = lambda s, i=i: s")  # block: only its height is set; free to slide and tilt
ns = {}; exec(compile(src, 'p2', 'exec'), ns)

def curve2(E, L, b, t=0.85, hz=18.4, travel=3.5, steps=14):
    fr = ns['Frame'](E, t, b)
    top = fr.line(S.seg((-L, hz), (0, hz), 0.5))
    bot = fr.line(S.seg((-L, -hz), (0, -hz), 0.5))
    col = [fr.node(0, z) for z in np.linspace(-hz, hz, 37)[1:-1]]
    chain = [bot[-1]] + col + [top[-1]]
    for a, c in zip(chain, chain[1:]):
        fr.elems.append((a, c, True))
    for e, (a, c, s) in enumerate(fr.elems):
        if s: fr.thick[(a, c)] = 6.0  # the block, thick
    mid = col[len(col) // 2]
    res = fr.solve([top[0], bot[0]], [mid], travel, steps)
    return res, fr.u[3 * mid] , fr.u[3 * mid + 2]

if __name__ == "__main__":
    for name, E, L in (("PETG", 2000.0, 34.0), ("PLA", 3500.0, 40.0)):
        b = 7.5
        lx, ly, kz, *_ = P.report(E, L, b, hz=18.4, yc=15.75, xb=L / 2)
        res, ux, th = curve2(E, L, b)
        g = "  ".join(f"{d:.1f}mm {f * 1000 / 9.81:.0f}g {s:.1f}MPa" for d, f, s in res[1::2])
        print(f"{name} L{L:.0f} b{b}: linear {kz:.0f} g/mm, tip lag at 0.3 N sideways {lx:.1f} um front/back {ly:.0f} um")
        print("   ", g, f"| at 3.5 mm the block slides {ux*1000:.0f} um sideways, tilts {th*1000:.2f} mrad")
