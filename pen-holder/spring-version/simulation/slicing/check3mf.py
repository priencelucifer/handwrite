# python check3mf.py file.3mf ... : slice each published project exactly as saved (its own settings) with Bambu Studio's CLI and
# check the G-code against the project's own meshes, layer by layer:
#  - settings and temperatures as written into the G-code, brim / support lines, time and weight
#  - spill: printed plastic (each line drawn at its real width from E) outside the part's cross-section, and how far out
#  - fused gaps: an air gap of the model (e.g. the 0.35 mm gaps round the pen block, the latch slots) that the printed
#    lines split in two or fill completely = the slicer would weld it
#  - walls actually printed on the knob (lines crossed from its middle outward)
import sys, os, re, json, math, shutil, subprocess, zipfile, collections
import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw

BS = 'C:/Program Files/Bambu Studio/bambu-studio.exe'
RES = 0.04                       # raster cell, mm
FIL_AREA = math.pi * 0.875 ** 2  # 1.75 mm filament

def mat(s): return np.array([float(v) for v in s.split()]).reshape(4, 3)
def apply(M, P): return P @ M[:3] + M[3]

def meshes(path):
    """world triangles per object name, from the 3MF (component transform, then build item transform)"""
    z = zipfile.ZipFile(path); main = z.read('3D/3dmodel.model').decode()
    cfg = z.read('Metadata/model_settings.config').decode()
    names = {i: re.search(r'key="name" value="([^"]+)"', b).group(1) for i, b in re.findall(r'<object id="(\d+)">(.*?)<part ', cfg, re.S)}
    items = dict(re.findall(r'<item objectid="(\d+)"[^>]*?transform="([^"]+)"', main))
    out = {}
    for oid, body in re.findall(r'<object id="(\d+)"[^>]*type="model">\s*<components>(.*?)</components>', main, re.S):
        tris = []
        for cpath, cid, ctf in re.findall(r'p:path="([^"]+)" objectid="(\d+)"[^>]*transform="([^"]+)"', body):
            sub = z.read(cpath.lstrip('/')).decode()
            ob = re.search(rf'<object id="{cid}".*?</object>', sub, re.S).group(0)
            V = np.array(re.findall(r'<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"', ob), float)
            T = np.array(re.findall(r'<triangle v1="(\d+)" v2="(\d+)" v3="(\d+)"', ob), int)
            W = apply(mat(items[oid]), apply(mat(ctf), V)); tris.append(W[T])
        out[names[oid]] = np.concatenate(tris)
    return out

def section(tri, zm, x0, y0, W, H):
    """even-odd raster of the mesh's cross-section at height zm"""
    d = tri[:, :, 2] - zm; d[d == 0] = 1e-9
    s = np.sign(d); m = ~((s[:, 0] == s[:, 1]) & (s[:, 1] == s[:, 2])); t, d = tri[m], d[m]
    pts = []
    for a, b in ((0, 1), (1, 2), (2, 0)):
        c = d[:, a] * d[:, b] < 0; f = (d[:, a] / (d[:, a] - d[:, b]))[:, None]
        p = t[:, a, :2] + f * (t[:, b, :2] - t[:, a, :2]); pts.append(np.where(c[:, None], p, np.nan))
    P = np.stack(pts, 1)                                   # (n, 3 edges, 2); exactly two edges are real
    ok = ~np.isnan(P[:, :, 0]); order = np.argsort(~ok, axis=1, kind='stable')[:, :2]
    seg = np.take_along_axis(P, order[:, :, None], 1)       # (n, 2, 2)
    ya, yb = seg[:, 0, 1], seg[:, 1, 1]; xa, xb = seg[:, 0, 0], seg[:, 1, 0]
    ylo, yhi = np.minimum(ya, yb), np.maximum(ya, yb)
    r0 = np.ceil((ylo - y0) / RES - 0.5).astype(int); r1 = np.ceil((yhi - y0) / RES - 0.5).astype(int)
    r0 = np.clip(r0, 0, H); r1 = np.clip(r1, 0, H); n = r1 - r0
    idx = np.repeat(np.arange(len(n)), n); rows = np.concatenate([np.arange(a, b) for a, b in zip(r0, r1)]) if n.sum() else np.zeros(0, int)
    yc = y0 + (rows + 0.5) * RES
    xc = xa[idx] + (yc - ya[idx]) * (xb[idx] - xa[idx]) / (yb[idx] - ya[idx])
    cols = np.clip(np.ceil((xc - x0) / RES - 0.5).astype(int), 0, W)
    Tg = np.zeros((H, W + 1), np.int32); np.add.at(Tg, (rows, cols), 1)
    return (np.cumsum(Tg, 1)[:, :W] % 2).astype(bool)

def gcode_layers(g):
    """per layer: (z_top, layer_h, [(x0, y0, x1, y1, width, feature)])"""
    layers = []; x = y = 0.0; zt = h = None; feat = ''; cur = None; rel = True
    for ln in g.splitlines():
        if ln.startswith('; Z_HEIGHT:'): zt = float(ln.split(':')[1])
        elif ln.startswith('; LAYER_HEIGHT:'): h = float(ln.split(':')[1])
        elif ln.startswith('; CHANGE_LAYER'): cur = None
        elif ln.startswith('; FEATURE:'): feat = ln.split(':', 1)[1].strip()
        elif ln.startswith('M83'): rel = True
        elif ln.startswith('M82'): rel = False
        if not ln.startswith(('G0 ', 'G1 ', 'G2 ', 'G3 ')): continue
        w = {t[0]: float(t[1:]) for t in ln.split(';')[0].split()[1:] if t[0] in 'XYZEIJ'}
        nx, ny, e = w.get('X', x), w.get('Y', y), w.get('E', 0.0)
        if e > 0 and not ln.startswith('G0') and zt is not None and h:
            assert rel, 'absolute E not handled'
            if cur is None or cur[0] != zt: cur = (zt, h, []); layers.append(cur)
            if ln.startswith(('G2', 'G3')) and ('I' in w or 'J' in w):
                cx, cy = x + w.get('I', 0), y + w.get('J', 0); r = math.hypot(x - cx, y - cy)
                a0, a1 = math.atan2(y - cy, x - cx), math.atan2(ny - cy, nx - cx)
                if ln.startswith('G2'):
                    while a1 >= a0: a1 -= 2 * math.pi
                else:
                    while a1 <= a0: a1 += 2 * math.pi
                L = abs(a1 - a0) * r; k = max(2, int(L / 0.3) + 1)
                pts = [(cx + r * math.cos(a0 + (a1 - a0) * i / k), cy + r * math.sin(a0 + (a1 - a0) * i / k)) for i in range(k + 1)]
            else:
                pts = [(x, y), (nx, ny)]; L = math.hypot(nx - x, ny - y)
            if L > 1e-6:
                wd = e * FIL_AREA / (L * h)
                for (p, q) in zip(pts, pts[1:]): cur[2].append((p[0], p[1], q[0], q[1], wd, feat))
        x, y = nx, ny
    return layers

def check(path, work):
    name = os.path.basename(path); d = os.path.join(work, name.replace('.3mf', ''))
    shutil.rmtree(d, ignore_errors=True); os.makedirs(d); shutil.copy(path, os.path.join(d, 'in.3mf'))
    r = subprocess.run([BS, '--slice', '0', '--orient', '0', '--export-3mf', 'c.3mf', '--outputdir', '.', 'in.3mf'], cwd=d, capture_output=True, text=True)
    res = json.load(open(os.path.join(d, 'result.json')))
    print(f'\n=== {name}: slice return {res.get("return_code")} {res.get("error_string", "")}')
    for p in res.get('sliced_plates', []):
        for w in p.get('warning_message', []) or []: print('   slicer warning:', w)
    g = zipfile.ZipFile(os.path.join(d, 'c.3mf')).read('Metadata/plate_1.gcode').decode('utf8', 'ignore')
    hdr = dict(re.findall(r'^; ([^:=\n]+?) ?[:=] (.+)$', g, re.M))
    for k in ('printer_model', 'filament_type', 'filament_settings_id', 'print_settings_id', 'curr_bed_type', 'layer_height', 'wall_loops',
              'enable_support', 'brim_type', 'elefant_foot_compensation', 'nozzle_temperature', 'textured_plate_temp', 'total estimated time',
              'model printing time', 'total filament weight [g]', 'total layer number', 'max_z_height'):
        if k in hdr: print(f'   {k}: {hdr[k]}')
    temps = collections.Counter(re.findall(r'^(M10[49]|M1[49]0) S(\d+)', g, re.M)); print('   temperature commands:', dict(temps))
    from profiles import resolve
    cfg = json.loads(zipfile.ZipFile(path).read('Metadata/project_settings.config')); fil = cfg['filament_type'][0]
    start = resolve(cfg['printer_settings_id'])['machine_start_gcode']
    assert cfg['machine_start_gcode'] == start and ';===== machine: A1' in g, 'not the A1 system start G-code'
    nt, bt = int(cfg['nozzle_temperature'][0]), int(cfg['textured_plate_temp'][0])
    assert temps[('M109', str(nt))] + temps[('M104', str(nt))] > 0 and temps[('M190', str(bt))] + temps[('M140', str(bt))] > 0, f'{fil}: no {nt} C nozzle / {bt} C bed command'
    assert not any(int(t) not in (0, nt, bt) and int(t) > nt for (c, t) in temps), 'a temperature above the filament profile'
    print(f'   OK: the A1 system start G-code; {fil} nozzle {nt} C and bed {bt} C commanded')
    feats = collections.Counter(re.findall(r'^; FEATURE: (.+)$', g, re.M)); print('   features:', dict(feats))
    objs = meshes(path); layers = gcode_layers(g)
    for on, tri in objs.items():
        lo, hi = tri.reshape(-1, 3).min(0), tri.reshape(-1, 3).max(0)
        x0, y0 = lo[0] - 1.5, lo[1] - 1.5; W, H = int((hi[0] - lo[0] + 3) / RES) + 1, int((hi[1] - lo[1] + 3) / RES) + 1
        spill_max, spill_where, fused, n_l, seen = 0.0, None, [], 0, 0.0; walls = collections.Counter()
        for zt, h, segs in layers:
            zm = zt - h / 2
            if zm > hi[2]: continue
            S = [s for s in segs if lo[0] - 1 < s[0] < hi[0] + 1 and lo[1] - 1 < s[1] < hi[1] + 1]
            if not S: continue
            n_l += 1; seen += sum(math.hypot(s[2] - s[0], s[3] - s[1]) for s in S)
            M = np.zeros((H, W), bool)       # every part on the plate: another part's lines can fall inside this one's box
            for t2 in objs.values():
                M |= section(t2, zm - 0.02, x0, y0, W, H) | section(t2, zm + 0.02, x0, y0, W, H)   # a flat face exactly mid-layer can go either way
            im = Image.new('1', (W, H), 0); dr = ImageDraw.Draw(im)
            for (a, b, c, e, wd, f) in S:
                rp = wd / 2 / RES; p = ((a - x0) / RES - 0.5, (b - y0) / RES - 0.5); q = ((c - x0) / RES - 0.5, (e - y0) / RES - 0.5)
                dr.line([p, q], fill=1, width=max(1, int(round(wd / RES))))
                for (u, v) in (p, q): dr.ellipse([u - rp, v - rp, u + rp, v + rp], fill=1)
            P = np.array(im, bool)
            air = ~M; dist = ndimage.distance_transform_edt(air) * RES
            sp = P & air
            if sp.any():
                k = np.argmax(np.where(sp, dist, 0)); v = dist.flat[k]
                if v > spill_max: spill_max, spill_where = v, (round(zt, 2), round(x0 + (k % W + 0.5) * RES, 2), round(y0 + (k // W + 0.5) * RES, 2))
            st = np.ones((3, 3), int)
            L0, n0 = ndimage.label(air, st); L1, n1 = ndimage.label(air & ~P, st)
            sz0 = np.bincount(L0.ravel());
            for kk in range(1, n0 + 1):
                if sz0[kk] < 25: continue                     # < 0.04 mm2: raster noise
                inside = L1[L0 == kk]; c = np.bincount(inside[inside > 0])
                parts = int((c >= 6).sum())
                if parts != 1:
                    ys, xs = np.nonzero(L0 == kk)
                    fused.append((round(zt, 2), parts, round(x0 + xs.mean() * RES, 1), round(y0 + ys.mean() * RES, 1), round(sz0[kk] * RES * RES, 2)))
            if 'knob' in on:   # walls crossed on a ray from the middle outward, most common count over the layers
                cx, cy = (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2
                walls[sum(1 for (a, b, c, e, wd, f) in S if 'wall' in f.lower() and (b - cy) * (e - cy) < 0
                            and a + (cy - b) * (c - a) / (e - b) > cx)] += 1
        print(f'   {on}: {n_l} layers, {seen / 1000:.1f} m of lines; deepest plastic outside the part {spill_max:.2f} mm at {spill_where} (z, x, y)'
              + (f'; knob walls (count: layers): {dict(walls.most_common(3))}' if walls else ''))
        print(f'      air gaps split or filled by printed lines: {len(fused)}' + (f' -> {fused[:12]}' if fused else ''))

if __name__ == '__main__':
    import tempfile; work = os.path.join(tempfile.gettempdir(), 'chk3mf')      # slices go to the temp folder, not the repo
    for p in sys.argv[1:]: check(p, work)
