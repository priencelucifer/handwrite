# python latch_fe.py simdir backplate.stl E nu DESIGN label [X1]   (DESIGN: PETG or PLA, the backplate's latch sizes;
#   X1: crop the plate at this x and hold it there, for a plate that runs on past the latch, e.g. the Kobra mount)
# 3D FE of the two-part holder's latch (cropped from the backplate STL, print frame: z 0 = the face the holder slides
# on), then a quasi-static contact run: the holder's rigid bump pushes the tooth sideways (x), with friction, until the
# tooth is out of its way. The tooth is rigid, tied to a master point; the tab's real bending, including the
# off-centre push or pull along it, comes from the FE.
# The tab hangs from its root at the top (y R1), flexes in the plate's plane, and carries the tooth on its free end:
#   pull off: the bump's 45 deg holding face pulls the tooth down (tension in the tab) and pushes it aside;
#   click on: the bump's 30 deg lead-in pushes the tooth's lower corner up (compression in the tab) and aside.
import sys, math, numpy as np
sys.path.insert(0, sys.argv[1]); import fe_solid as F
stl, E, nu, design, label = sys.argv[2], float(sys.argv[3]), float(sys.argv[4]), sys.argv[5], sys.argv[6]
LX, LY, SL, R1 = 23.0, -21.0, (21.4, 25.1), -4.0             # as in the CAD script
LE, LW = {'PETG': (0.7, 1.8), 'PLA': (0.6, 1.6)}[design]
t0, t1 = LX - LE, LX - LE + LW
yh = LY + 0.6; yl = yh - LE - 1.0; yt = yl - LE
yr = LY + 1.0 + 0.7 * math.sqrt(3) + 0.3 + 0.7
REST = 0.3                                                     # the tooth rests pushed aside 0.3 by the bump
tris = F.read_stl(stl)
lo, hi = tris.reshape(-1, 3).min(0), tris.reshape(-1, 3).max(0)
X1C = float(sys.argv[7]) if len(sys.argv) > 7 else None
X0, X1, Y0, Y1 = 19.0, X1C or hi[0], -28.0, 0.0                 # crop round the latch
lines = F.grid_lines
xs = lines(X0, X1, [SL[0], t0, LX, t1, SL[1], (SL[0] + t0) / 2, (t1 + SL[1]) / 2], 0.2)
ys = lines(Y0, Y1, [yt - 0.9, yt, yl, yh - LE, yh, yr, R1 - 1.0, R1 - (t0 - SL[0]) / 2, R1 - (SL[1] - t1) / 2, R1], 0.4)
zs = np.concatenate([lines(0, 4.0, [0.45, 0.9, 1.4, 3.5], 0.4), lines(4.0, hi[2], [], 1.0)[1:]])
act = F.voxelize(tris, xs, ys, zs)
cx = (xs[1:] + xs[:-1]) / 2; cy = (ys[1:] + ys[:-1]) / 2
tab_cells = ((cx > t0) & (cx < t1))[:, None, None] & ((cy > yt) & (cy < R1))[None, :, None] & act
assert tab_cells.sum() > 50, 'tab not found in the mesh'
gap = ((cx > SL[0] + 0.05) & (cx < t0 - 0.05))[:, None, None] & ((cy > yt) & (cy < R1 - 1.0))[None, :, None] & act
assert gap.sum() == 0, 'slot gap not open in the mesh'
PP = (LX - 0.2, yh - 0.2, 0.45)                                 # pull off: on the tooth's holding face, mid-depth of the bump
PC = (t0, yl, 0.45)                                             # click on: the tooth's lower corner on the bump's ramp
box = (t0 - 0.01, t1 + 0.01, yt - 0.01, yh + 0.01, -0.01, 3.51)
edge = lambda X: (np.abs(X[:, 0] - X0) < 1e-6) | (np.abs(X[:, 1] - Y0) < 1e-6) | (np.abs(X[:, 1] - Y1) < 1e-6) | ((np.abs(X[:, 0] - X1) < 1e-6) if X1C else False)
m = F.Model(xs, ys, zs, act, E, nu, rigid=(box, PP), fixed=edge)
print(f'{label}: {act.sum()} elements, {m.nr} unknowns; tab {LW} wide, tooth over the bump {LE}, root y {R1}, E {E:.0f}')
def comp(P):                                                   # [u_x; u_y] at P = C [F_x; F_y] at P (mm per N)
    r = [m.point_motion(m.solve(m.load(P, f))[0], P) for f in ((1, 0, 0), (0, 1, 0))]
    return np.array([[r[0][0], r[1][0]], [r[0][1], r[1][1]]])
CP, CC = comp(PP), comp(PC)
print(f'  tooth compliance (mm/N): aside -> aside {CP[0,0]:.3f}; pull down -> aside {-CP[0,1]:+.3f}, push up -> aside {CC[0,1]:+.3f} (+ = out of the bump\'s way)')
not_rigid = lambda c: ~((c[:, 0] > box[0]) & (c[:, 0] < box[1]) & (c[:, 1] > box[2]) & (c[:, 1] < box[3]))
s30, c30 = 0.5, math.sqrt(3) / 2
for case, P, C in (('pull off', PP, CP), ('click on', PC, CC)):
    for mu in (0.2, 0.3, 0.5, 0.8):
        # force on the tooth per N of contact (x, y): the face's normal plus friction against the sliding
        f = np.array([1 - mu, -(1 + mu)]) / math.sqrt(2) if case == 'pull off' else np.array([c30 - mu * s30, s30 + mu * c30])
        ux1 = (C @ f)[0]
        if ux1 <= 0:
            print(f'  {case:8s} mu {mu}: the tooth moves INTO the bump: locks'); continue
        N = LE / ux1; Fv = N * f                                # tooth pushed the whole way out (linear: the rest preload is part of it)
        q, u = m.solve(m.load(P, (Fv[0], Fv[1], 0)))
        s, where = m.peak(u, not_rigid)
        lam = m.buckling(u, k=1); lam = lam[0] if len(lam) else float('inf')
        back = max(m.point_motion(q, (x, y, 3.5))[2] for x in (t0, t1) for y in (yt, yh))   # tooth's back toward the toolhead
        print(f'  {case:8s} mu {mu}: holder force {abs(Fv[1]):5.2f} N; tab stress {s:5.1f} MPa at x {where[0]:.1f} y {where[1]:.1f} z {where[2]:.1f}; '
              f'buckles at {lam:.1f} x that load; back moves {back:+.2f} mm toward the toolhead (0.5 clear)')
q, u = m.solve(m.load(PP, (REST / CP[0, 0], 0, 0)))
print(f'  resting preload (tooth {REST} aside): {REST / CP[0,0]:.2f} N, tab stress {m.peak(u, not_rigid)[0]:.1f} MPa')
