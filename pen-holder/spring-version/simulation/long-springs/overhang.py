# python overhang.py simdir part.stl ...   -> every place a printed layer hangs past the one below (print orientation as in the STL)
import sys, numpy as np
sys.path.insert(0, sys.argv[1]); import fe_solid as F
from scipy import ndimage as nd
H, LH = 0.1, 0.2                  # pixel (mm), layer height (mm)
for p in sys.argv[2:]:
    t = F.read_stl(p); lo, hi = t.reshape(-1, 3).min(0), t.reshape(-1, 3).max(0)
    xs = np.arange(lo[0] - H, hi[0] + 2 * H, H); ys = np.arange(lo[1] - H, hi[1] + 2 * H, H); zs = np.arange(lo[2], hi[2] + LH / 2, LH)
    v = F.voxelize(t, xs, ys, zs)                       # cell = centre inside
    reach = int(round(LH / H))                          # 45 degrees: a layer may stick out one layer height past the one below
    print(f'\n== {p.split("/")[-1]}: {len(zs) - 1} layers')
    out = []
    for k in range(1, v.shape[2]):
        below = nd.binary_dilation(v[:, :, k - 1], iterations=reach)
        un = v[:, :, k] & ~below
        if un.sum() < 4: continue
        lab, n = nd.label(un)
        dist = nd.distance_transform_edt(~v[:, :, k - 1]) * H   # how far each point is from material in the layer below
        isl, ni = nd.label(v[:, :, k])
        for c in range(1, n + 1):
            m = lab == c; a = m.sum() * H * H
            if a < 0.5: continue
            d = dist[m].max()
            # anchored where its own island also stands on the layer below
            ii = np.unique(isl[m]); sup = v[:, :, k - 1] & np.isin(isl, ii)
            kind = 'FLOATING (nothing below its island)' if not sup.any() else ('bridge/overhang')
            I, J = np.nonzero(m)
            out.append((zs[k], a, d, xs[I].min(), xs[I].max(), ys[J].min(), ys[J].max(), kind))
    for z, a, d, x0, x1, y0, y1, kind in out:
        flag = ' <-- long' if d > 1.5 else ''
        print(f'  z {z:5.1f}: {a:6.1f} mm2, up to {d:4.1f} mm from support, x {x0:6.1f}..{x1:6.1f} y {y0:6.1f}..{y1:6.1f}  {kind}{flag}')
