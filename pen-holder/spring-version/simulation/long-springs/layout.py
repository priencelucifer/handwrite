# Long S-spring pen holder: dimensions (holder frame, mm) and a 2D front-view clearance check over the whole travel.
# Holder frame: x sideways (pen at 0; backplate x = x + 0.24), y depth from the back face (front at D), z up (pen block
# centre at 0; backplate y = z - 23.5). Pure Python so Fusion can exec() it too.
# spring thickness t (two 0.42 mm lines in Bambu Studio), precurve dm, up stop, spring depth W (front layer y D-W..D)
MATS = {'PETG': dict(t=0.85, dm=4.0, up=8.0, W=10.0), 'PLA': dict(t=0.85, dm=2.0, up=4.0, W=7.5)}
DOWN = 2.0                      # down stop; the block sags ~1 mm under its own and the pen's weight
D, X0, X1 = 31.65, -26.74, 26.26
ZT = 19.0                       # spring centre lines at the fixed end: +-ZT
XA = -23.74                     # anchor column face (fixed spring ends)
XR = 24.66                      # right wall's inner face
XM = XR - 1.0 - 2.5             # spring ends = moving column's inner face (column 2.5 wide, 1 mm from the wall)
L = XM - XA
BW = 1.2                        # back wall
YB = BW + 3.0                   # back of the pen block: 3 mm of air under the back wall's bridge in print
YARM = 15.65                    # bars and moving column: y YARM..D
CX, CZ0, CZ1, CH = 11.6, -16.0, 10.5, 2.0   # clamp half width, bottom, top, corner chamfer (front view)
SUP = (-15.6, -12.6, -16.5, 16.3)           # support column under the back wall's bridge: x0 x1 z0 z1
PIL = (12.6, XM - 1.0, -4.0, 6.0)           # stop pillar x0 x1 z0 z1 (fixed); key slot = gap above it
BAR = 2.5                       # bar thickness (z)
GAP = 1.0                       # minimum design gap between moving and fixed parts


def S(s):
    s = min(1.0, max(0.0, s)); return 3 * s * s - 2 * s ** 3


def parts(m):
    """Front-view rectangles: moving [(x0,x1,z0,z1)], fixed [...] (z at rest)."""
    p = MATS[m]; up = p['up']
    zt = ZT - p['dm'] + p['t'] / 2 + 1.5; zb = -ZT - p['dm'] - p['t'] / 2 - 1.5
    moving = [('top bar', CX, XM, PIL[3] + DOWN, PIL[3] + DOWN + BAR),
              ('bottom bar', CX, XM, PIL[2] - up - BAR, PIL[2] - up),
              ('column', XM, XM + 2.5, zb, zt)]
    fixed = [('support', *SUP), ('pillar', *PIL)]
    return moving, fixed


def clamp_top(x): return CZ1 - max(0.0, abs(x) - (CX - CH))
def clamp_bot(x): return CZ0 + max(0.0, abs(x) - (CX - CH))


def check(m):
    p = MATS[m]; t, dm, up = p['t'], p['dm'], p['up']
    moving, fixed = parts(m)
    worst = {}
    def note(k, g, d, x):
        if k not in worst or g < worst[k][0]: worst[k] = (round(g, 2), d, round(x, 1))
    zmax_hole = -99
    for i in range(int((DOWN + up) * 4) + 1):
        d = -DOWN + i * 0.25
        for j in range(0, 901):
            x = XA + L * j / 900; sh = S((x - XA) / L)
            top_lo = ZT - t / 2 + (d - dm) * sh; top_hi = ZT + t / 2 + (d - dm) * sh
            bot_hi = -ZT + t / 2 + (d - dm) * sh
            if -17.94 < x < 5.16: zmax_hole = max(zmax_hole, top_hi)
            if abs(x) <= CX:
                note('top spring / clamp', top_lo - (clamp_top(x) + d), d, x)
                note('bottom spring / clamp', (clamp_bot(x) + d) - bot_hi, d, x)
            for nm, a, b, z0, z1 in moving:
                if a <= x <= b and nm != 'column':
                    note('top spring / ' + nm, top_lo - (z1 + d), d, x)
                    note('bottom spring / ' + nm, (z0 + d) - bot_hi, d, x)
            for nm, a, b, z0, z1 in fixed:
                if a <= x <= b:
                    note('top spring / ' + nm, top_lo - z1, d, x)
                    note('bottom spring / ' + nm, z0 - bot_hi, d, x)
    # stops: the bars land on the pillar at -DOWN and +up
    print(f'{m}: L {L:.2f}  t {t}  precurve {dm}  stops -{DOWN} / +{up}  '
          f'rate {2 * (2000 if m == "PETG" else 3500) * p["W"] * t ** 3 / L ** 3 / 9.81 * 1000:.1f} g/mm (beam formula)')
    for k, v in sorted(worst.items(), key=lambda kv: kv[1][0]):
        print(f'   {k:28s} min gap {v[0]:5.2f} at give {v[1]:+.2f}, x {v[2]}')
    print(f'   top spring highest point in front of the backplate hole: z {zmax_hole:.2f} (holder top 20)')
    return min(v[0] for v in worst.values())


if __name__ == '__main__':
    for m in MATS:
        g = check(m)
        assert g >= GAP - 1e-6, f'{m}: gap {g} < {GAP}'
    print('layout ok')
