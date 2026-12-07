"""S-spring blades in Bambu Studio G-code: at several points along each spring, on every spring layer, how many lines
cross it and how wide they are in total (from E, layer height and filament area).
usage: blades_s.py slicedir gcode stl t dm depth   (stl in the print frame: x = holder x + 0.24, y = holder z - 23.5)"""
import sys, json, re, math, struct, collections
d, gc, stl, t, dm, W = sys.argv[1], sys.argv[2], sys.argv[3], float(sys.argv[4]), float(sys.argv[5]), float(sys.argv[6])
XA, L, ZT = -23.74, 44.9, 19.0
res = json.load(open(d + '/result.json'))
ob = res['sliced_plates'][0]['objects'][0]['bbox']
raw = open(stl, 'rb').read(); n = struct.unpack('<I', raw[80:84])[0]
mnx = mny = 1e9
for i in range(n):
    f = struct.unpack('<12f', raw[84 + 50*i:84 + 50*i + 48]); mnx = min(mnx, *f[3::3]); mny = min(mny, *f[4::3])
ox, oy = ob['x'] - mnx, ob['y'] - mny                      # bed = stl + offset
A = math.pi * 1.75**2 / 4
S = lambda s: 3*s*s - 2*s**3
segs = collections.defaultdict(list); z = 0; h = 0.2; x = y = 0; lw = 0
for line in open(gc, encoding='utf8', errors='ignore'):
    if line.startswith('; Z_HEIGHT:'): z = round(float(line.split(':')[1]), 2)
    elif line.startswith('; LAYER_HEIGHT:'): h = float(line.split(':')[1])
    elif line.startswith('; LINE_WIDTH:'): lw = float(line.split(':')[1])
    elif line[:3] in ('G1 ', 'G0 ', 'G2 ', 'G3 '):
        m = dict((k, float(v)) for k, v in re.findall(r'([XYE])(-?[\d.]+)', line))
        nx, ny = m.get('X', x), m.get('Y', y); e = m.get('E', 0)
        if e > 0 and (nx, ny) != (x, y) and 0.1 < z <= W + 0.05:      # arcs taken as chords: the springs bend gently
            segs[z].append((x - ox, y - oy, nx - ox, ny - oy, e, h, lw))
        x, y = nx, ny
fails = []
for name, z0 in (('top', ZT), ('bottom', -ZT)):
    print(f'{name} spring (t {t}):')
    for hx in (-18, -9, 0, 9, 18):
        X = hx + 0.24; yc = z0 - dm * S((hx - XA) / L) - 23.5
        counts, widths = [], []
        for zz in sorted(segs):
            cr = []
            for (x1, y1, x2, y2, e, hh, w) in segs[zz]:
                if (x1 - X) * (x2 - X) <= 0 and x1 != x2:
                    yy = y1 + (y2 - y1) * (X - x1) / (x2 - x1)
                    if abs(yy - yc) < 1.2: cr.append((e * A / (math.hypot(x2 - x1, y2 - y1) * hh) + hh * (1 - math.pi / 4), w))
            counts.append(len(cr)); widths.append(sum(c[0] for c in cr)); lws = locals().setdefault('lws', []); lws.append(sum(c[1] for c in cr))
        layers = len(counts); ok = all(c >= 2 for c in counts)
        if not ok: fails.append((name, hx))
        wl = sorted(widths[1:]); ll = sorted(lws[-len(widths)+1:])
        print(f'   x {hx:+4d}: {layers} layers, lines per layer {min(counts)}..{max(counts)}, '
              f'total width from E {wl[0]:.2f}..{wl[-1]:.2f} (median {wl[len(wl)//2]:.2f}); slicer LINE_WIDTH sum {ll[0]:.2f}..{ll[-1]:.2f} mm (first layer left out)')
print('every layer has at least two lines across both springs' if not fails else f'FEWER THAN 2 LINES at {fails}')
