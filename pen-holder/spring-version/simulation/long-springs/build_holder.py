import adsk.core, adsk.fusion, math, os, tempfile, shutil
# Builds 'LS holder PETG' / 'LS holder PLA': the long S-spring pen holder in the holder frame of layout.py.
P = adsk.core.Point3D.create; V3 = adsk.core.Vector3D.create; OBB = adsk.core.OrientedBoundingBox3D
C = 0.1
OUTDIR = r'springs/'
LAYOUT = r'springs/layout.py'
OLD_SHIFT = (0.0, -11.42, -16.0)   # old Kobra one-piece frame -> holder frame
STRAIGHT = globals().get('STRAIGHT', False)   # test model: straight springs, block raised by the precurve (working point)


def run(_context: str):
    L_ = {'__name__': 'layout'}; exec(open(LAYOUT).read(), L_)
    D, X0, X1, ZT, XA, XR, XM, L = (L_[k] for k in ('D', 'X0', 'X1', 'ZT', 'XA', 'XR', 'XM', 'L'))
    BW, YB, YARM, CX, CZ0, CZ1, CH = (L_[k] for k in ('BW', 'YB', 'YARM', 'CX', 'CZ0', 'CZ1', 'CH'))
    SUP, PIL, BAR, DOWN, S = L_['SUP'], L_['PIL'], L_['BAR'], L_['DOWN'], L_['S']
    app = adsk.core.Application.get(); d = adsk.fusion.Design.cast(app.activeProduct); root = d.rootComponent
    T = adsk.fusion.TemporaryBRepManager.get()
    U, DI, IN = (adsk.fusion.BooleanTypes.UnionBooleanType, adsk.fusion.BooleanTypes.DifferenceBooleanType,
                 adsk.fusion.BooleanTypes.IntersectionBooleanType)
    def box(x0, x1, y0, y1, z0, z1):
        return T.createBox(OBB.create(P((x0+x1)/2*C, (y0+y1)/2*C, (z0+z1)/2*C), V3(1, 0, 0), V3(0, 1, 0),
                                      (x1-x0)*C, (y1-y0)*C, (z1-z0)*C))
    def ycyl(x, z, y0, y1, r): return T.createCylinderOrCone(P(x*C, y0*C, z*C), r*C, P(x*C, y1*C, z*C), r*C)
    def half(nx, ny, nz, c):
        """Solid half-space n.p <= c (mm), as a 200 mm box."""
        n = math.sqrt(nx*nx + ny*ny + nz*nz); u = (nx/n, ny/n, nz/n); dd = c/n
        a = (1.0, 0.0, 0.0) if abs(u[0]) < 0.9 else (0.0, 1.0, 0.0)
        k = sum(a[i]*u[i] for i in range(3)); v1 = [a[i] - k*u[i] for i in range(3)]
        m1 = math.sqrt(sum(v*v for v in v1)); v1 = [v/m1 for v in v1]
        v2 = [u[1]*v1[2] - u[2]*v1[1], u[2]*v1[0] - u[0]*v1[2], u[0]*v1[1] - u[1]*v1[0]]
        c0 = [(dd - 100)*u[i]*C for i in range(3)]
        return T.createBox(OBB.create(P(*c0), V3(*v1), V3(*v2), 200*C, 200*C, 200*C))
    def B(a, b, op): T.booleanOperation(a, b, op); return a
    def U_all(parts):
        out = parts[0]
        for p in parts[1:]: B(out, p, U)
        return out
    def bbs(b):
        bb = b.boundingBox
        return [round(v*10, 2) for v in (bb.minPoint.x, bb.maxPoint.x, bb.minPoint.y, bb.maxPoint.y, bb.minPoint.z, bb.maxPoint.z)]
    src = {}
    for o in root.allOccurrences:
        if o.bRepBodies.count: src[o.fullPathName.split(':')[0]] = o.bRepBodies.item(0)
    # knob thread with its entrance cone and relief groove, taken from the existing knob holder
    old = T.copy(src['onepiece']); mv = adsk.core.Matrix3D.create(); mv.translation = V3(*[v*C for v in OLD_SHIFT]); T.transform(old, mv)
    thread_void = B(ycyl(0, 0, 19.0, 32.0, 9.6), old, DI)
    print('thread void', thread_void.lumps.count, 'lumps', round(thread_void.volume*1000), 'mm3', bbs(thread_void))
    tmp_occ = root.occurrences.addNewComponent(adsk.core.Matrix3D.create()); tmp = tmp_occ.component; tmp.name = 'tmp sketches'

    def spring(zc, dm, t, W):
        """S-shaped spring in the front layer: centre line zc at the fixed end, zc - dm at the block end, so it's
        straight when the block is dm up. Thickness t square to the centre line; 0.5 mm rounded roots."""
        sk = tmp.sketches.add(tmp.xZConstructionPlane)
        def edge(side):
            c = adsk.core.ObjectCollection.create()
            for k in range(41):
                x = XA - 0.3 + (L + 0.6) * k / 40; s = (x - XA) / L
                z = zc - dm * S(s); sl = -dm * (6*s - 6*s*s) / L if 0 < s < 1 else 0.0
                nn = math.sqrt(1 + sl*sl)
                c.add(sk.modelToSketchSpace(P((x - side*t/2*sl/nn)*C, 0, (z + side*t/2/nn)*C)))
            return sk.sketchCurves.sketchFittedSplines.add(c)
        a, b = edge(1), edge(-1)
        sk.sketchCurves.sketchLines.addByTwoPoints(a.startSketchPoint, b.startSketchPoint)
        sk.sketchCurves.sketchLines.addByTwoPoints(a.endSketchPoint, b.endSketchPoint)
        assert sk.profiles.count == 1, sk.profiles.count
        ext = tmp.features.extrudeFeatures.addSimple(sk.profiles.item(0), adsk.core.ValueInput.createByReal(W*C),
                                                     adsk.fusion.FeatureOperations.NewBodyFeatureOperation)
        body = T.copy(ext.bodies.item(0)); bb = body.boundingBox
        m = adsk.core.Matrix3D.create(); m.translation = V3(0, YF*C - bb.minPoint.y, 0); T.transform(body, m)
        for xr, sx, zm in ((XA, 1, zc), (XM, -1, zc - dm)):
            for sz in (1, -1):
                zf = zm + sz*t/2
                f = box(min(xr, xr + sx*0.5), max(xr, xr + sx*0.5), YF, D, min(zf, zf + sz*0.5), max(zf, zf + sz*0.5))
                B(f, ycyl(xr + sx*0.5, zf + sz*0.5, YF - 1, D + 1, 0.5), DI); B(body, f, U)
        return body

    out = {}
    for mat, p in L_['MATS'].items():
        t, dm, up, W = p['t'], p['dm'], p['up'], p['W']; YF = D - W
        # ---- fixed frame
        sup_core = box(SUP[0], SUP[1], 0, D, SUP[2], SUP[3])
        sup_flare = box(SUP[0], SUP[1], 0, YF - 1, -20, 20)            # behind the springs: grows at 45 deg to full height
        B(sup_flare, half(0, 1, 1, SUP[3] + YF - 1), IN); B(sup_flare, half(0, 1, -1, -SUP[2] + YF - 1), IN)
        pil_core = box(PIL[0], PIL[1], 0, D, PIL[2], PIL[3])
        yb = YARM - 1                                                  # behind the bars: grows at 45 deg up, down and right
        pil_flare = box(PIL[0], X1, 0, yb, -20, 20)
        B(pil_flare, half(0, 1, 1, PIL[3] + yb), IN); B(pil_flare, half(0, 1, -1, -PIL[2] + yb), IN)
        B(pil_flare, half(1, 1, 0, PIL[1] + yb), IN)
        frame = U_all([box(X0, X1, 0, BW, -20, 20),                    # back wall
                       box(X0, XA, 0, D, -20, 20),                     # anchor column: fixed spring ends
                       box(XR, X1, 0, D, -20, 20),                     # right wall
                       sup_core, sup_flare, pil_core, pil_flare])
        for xe in (X0 - 4.6, X1 + 4.6):                                # mouse ears, 0.4 mm, on the bed
            for ze in (-14.0, 14.0): B(frame, ycyl(xe, ze, D - 0.4, D, 6.0), U)
        # ---- moving pen block
        clamp = box(-CX, CX, YB, D, CZ0, CZ1)
        for nx, nz, c in ((-1, 1, CX + CZ1 - CH), (1, 1, CX + CZ1 - CH), (-1, -1, CX - CZ0 - CH), (1, -1, CX - CZ0 - CH)):
            B(clamp, half(nx, 0, nz, c), IN)                           # chamfered corners, seen from the front
        wall = 3.0 * math.sqrt(2)
        B(clamp, half(1, -1, 0, -5.8 + wall), IN); B(clamp, half(-1, -1, 0, -5.8 + wall), IN)   # back follows the V, 3 mm wall
        vee = box(-8.57, 8.57, 5.8, 19.8, -40, 40)                     # 90 deg V (apex y 5.8) and the pen channel
        B(vee, half(1, -1, 0, -5.8), IN); B(vee, half(-1, -1, 0, -5.8), IN)
        B(clamp, vee, DI); B(clamp, thread_void, DI)
        top_bar = box(CX - 3.0, XM + 0.3, YARM, D, PIL[3] + DOWN, PIL[3] + DOWN + BAR)
        bot_bar = box(CX - 3.0, XM + 0.3, YARM, D, PIL[2] - up - BAR, PIL[2] - up)
        zt, zb = ZT - dm + t/2 + 1.5, -ZT - dm - t/2 - 1.5
        column = box(XM, XM + 2.5, YARM, D, zb, zt)
        block = U_all([clamp, top_bar, bot_bar, column])
        if STRAIGHT:
            mv = adsk.core.Matrix3D.create(); mv.translation = V3(0, 0, dm*C); T.transform(block, mv)
        print(mat, 'block', bbs(block), 'vol', round(block.volume*1000), 'mm3, lumps', block.lumps.count)
        sdm = 0.0 if STRAIGHT else dm
        holder = U_all([frame, T.copy(block), spring(ZT, sdm, t, W), spring(-ZT, sdm, t, W)])
        chk = T.copy(holder)
        B(chk, box(-1, 0, YF - 1, D + 1, 12, 25), DI); B(chk, box(-1, 0, YF - 1, D + 1, -27, -18), DI)
        print(mat, 'holder lumps', holder.lumps.count, 'vol', round(holder.volume*1000), 'mm3', bbs(holder),
              '| springs cut:', chk.lumps.count, 'pieces', sorted(round(chk.lumps.item(i).volume*1000) for i in range(chk.lumps.count)))
        nm = ('LS straight ' if STRAIGHT else 'LS holder ') + mat
        for o in list(root.occurrences):
            if o.component.name == nm: o.deleteMe()
        occ = root.occurrences.addNewComponent(adsk.core.Matrix3D.create()); comp = occ.component; comp.name = nm
        bf = comp.features.baseFeatures.add(); bf.startEdit(); comp.bRepBodies.add(holder, bf); bf.finishEdit()
        out[mat] = occ
    tmp_occ.deleteMe()
    out['PLA'].isLightBulbOn = False
    for mat, occ in out.items():   # standalone print-orientation STL (front face down), for the 3D tests
        h = T.copy(occ.component.bRepBodies.item(0)); m = adsk.core.Matrix3D.create()
        m.setWithArray([1,0,0,0, 0,0,1,0, 0,-1,0,D*C, 0,0,0,1]); T.transform(h, m)
        nm = occ.component.name + ' print'
        for o in list(root.occurrences):
            if o.component.name == nm: o.deleteMe()
        po = root.occurrences.addNewComponent(adsk.core.Matrix3D.create()); pc = po.component; pc.name = nm
        bf = pc.features.baseFeatures.add(); bf.startEdit(); pc.bRepBodies.add(h, bf); bf.finishEdit()
        f = os.path.join(tempfile.mkdtemp(), nm.replace(' ', '-') + '.stl')
        o2 = d.exportManager.createSTLExportOptions(pc.bRepBodies.item(0).createForAssemblyContext(po), f)
        o2.meshRefinement = adsk.fusion.MeshRefinementSettings.MeshRefinementHigh
        d.exportManager.execute(o2); shutil.copy(f, OUTDIR); po.isLightBulbOn = False; print('wrote', os.path.basename(f))
