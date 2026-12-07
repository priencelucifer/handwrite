# smallest gap between the moving piece and the rest, for STLs whose springs were cut away
import sys, numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
exec(open('view.py').read().split('out = sys.argv')[0])
for f in sys.argv[1:]:
    t = read(f); v, inv = np.unique(t.reshape(-1, 3).round(4), axis=0, return_inverse=True); tri = inv.reshape(-1, 3)
    a = np.r_[tri[:, 0], tri[:, 1], tri[:, 2]]; b = np.r_[tri[:, 1], tri[:, 2], tri[:, 0]]
    n, lab = connected_components(coo_matrix((np.ones(len(a)), (a, b)), shape=(len(v), len(v))), directed=False)
    tl = lab[tri[:, 0]]
    sizes = [(tl == k).sum() for k in range(n)]
    # sample each triangle densely
    def sample(T, step=0.15):
        pts = []
        for p in T:
            e1, e2 = p[1] - p[0], p[2] - p[0]
            k = int(max(np.linalg.norm(e1), np.linalg.norm(e2)) / step) + 1
            u, w = np.meshgrid(np.linspace(0, 1, k + 1), np.linspace(0, 1, k + 1)); m = u + w <= 1
            pts.append(p[0] + u[m][:, None] * e1 + w[m][:, None] * e2)
        return np.concatenate(pts)
    vol = []
    for k in range(n):
        T = t[tl == k]; vol.append(abs(np.einsum('ij,ij->i', T[:, 0], np.cross(T[:, 1], T[:, 2])).sum() / 6000))
    order = np.argsort(vol)
    small, big = order[0], order[-1]
    A, B = sample(t[tl == small]), sample(t[tl == big])
    d, i = cKDTree(B).query(A)
    j = np.argmin(d)
    print(f"{f.split('/')[-1]}: {n} pieces, volumes {[round(x, 2) for x in sorted(vol)]} cm3; moving piece to the rest: min gap {d.min():.2f} mm at {A[j].round(1)}")
    # gaps below 1.5 mm, by location cluster
    close = A[d < 1.5]
    if len(close):
        keys = np.unique((close / 4).round().astype(int), axis=0)
        print('   places under 1.5 mm (4 mm cells):', len(keys))
