import adsk.core, adsk.fusion, math, os, tempfile, shutil
# A1 one piece with the long S-springs: 'LS holder <mat>' joined to the A1 backplate (screw holes filled), plus the
# snap-off rib grid. Stores 'LSa1 <mat>' (backplate frame) and 'LSa1 print <mat>' (front face down, z up), exports
# print STLs (whole, and with the springs cut) to the scratchpad.
P = adsk.core.Point3D.create; V3 = adsk.core.Vector3D.create
C = 0.1
OUT = r'springs/'


def run(_context: str):
    app = adsk.core.Application.get(); d = adsk.fusion.Design.cast(app.activeProduct); root = d.rootComponent
    T = adsk.fusion.TemporaryBRepManager.get(); U, D, I = (adsk.fusion.BooleanTypes.UnionBooleanType,
        adsk.fusion.BooleanTypes.DifferenceBooleanType, adsk.fusion.BooleanTypes.IntersectionBooleanType)
    def box(x0, x1, y0, y1, z0, z1):
        return T.createBox(adsk.core.OrientedBoundingBox3D.create(P((x0+x1)/2*C, (y0+y1)/2*C, (z0+z1)/2*C), V3(1,0,0), V3(0,1,0), (x1-x0)*C, (y1-y0)*C, (z1-z0)*C))
    def zc(x, y, z0, z1, r): return T.createCylinderOrCone(P(x*C, y*C, z0*C), r*C, P(x*C, y*C, z1*C), r*C)
    def B(a, b, op): T.booleanOperation(a, b, op); return a
    def bbs(b):
        bb = b.boundingBox; return [round(v*10, 2) for v in (bb.minPoint.x, bb.maxPoint.x, bb.minPoint.y, bb.maxPoint.y, bb.minPoint.z, bb.maxPoint.z)]
    src = {}
    for o in root.allOccurrences:
        if o.bRepBodies.count: src[o.fullPathName.split(':')[0]] = o.bRepBodies.item(0)
    bp0 = src['backplate']
    to_bp = adsk.core.Matrix3D.create(); to_bp.setWithArray([1,0,0,0.24*C, 0,0,1,-23.5*C, 0,-1,0,-1.8*C, 0,0,0,1])
    to_print = adsk.core.Matrix3D.create(); to_print.translation = V3(0, 0, 33.45*C)
    em = d.exportManager
    for m in ('PETG', 'PLA'):
        h = T.copy(src['LS holder ' + m]); T.transform(h, to_bp)
        cut = T.copy(src['LS holder ' + m])     # springs cut through (holder frame), for the gap check
        B(cut, box(-1, 0, 20, 33, 12, 25), D); B(cut, box(-1, 0, 20, 33, -27, -18), D); T.transform(cut, to_bp)
        bp = T.copy(bp0)
        for (x, y) in ((-18.76, -13.5), (-18.76, -30.5), (13.99, -25.5)): B(bp, zc(x, y, -2, 2, 1.75), U)
        ov = T.copy(bp); B(ov, T.copy(h), I); print(m, 'overlap holder/backplate', bbs(ov), round(ov.volume*1000, 1), 'mm3')
        parts = {}
        for key, body in (('part', h), ('cut', cut)):
            p = T.copy(bp); B(p, body, U)
            B(p, zc(-6.145, 2.925, -2.0, 0, 11.55), D)   # keep the backplate's clearance hole open to its outer face
            parts[key] = p
        part = parts['part']
        print(m, 'part', bbs(part), 'lumps', part.lumps.count, 'vol', round(part.volume*1000), '| springs cut: lumps', parts['cut'].lumps.count)
        z0, z1, w = -33.45, -2.2, 0.8                     # rib grid, as on the first A1 one piece
        xs = [-24.4 + i*48.8/6 for i in range(7)]; ys = [-2.7 + i*(36.4+2.7)/5 for i in range(6)]
        rib = None
        for x in xs:
            r = box(max(x - w/2, -24.4), min(x + w/2, 24.4), ys[0], ys[-1], z0, z1)
            rib = r if rib is None else B(rib, r, U)
        for y in ys:
            B(rib, box(-24.4, 24.4, max(y - w/2, ys[0]), min(y + w/2, ys[-1]), z0, z1), U)
        clash = T.copy(rib); B(clash, T.copy(part), I)
        print(m, 'ribs', bbs(rib), 'lumps', rib.lumps.count, 'vol', round(rib.volume*1000), 'clash with part mm3',
              round(clash.volume*1000, 3) if clash.lumps.count else 0)
        prn = T.copy(part); B(prn, T.copy(rib), U); T.transform(prn, to_print)
        pcut = T.copy(parts['cut']); B(pcut, T.copy(rib), U); T.transform(pcut, to_print)
        print(m, 'print body', bbs(prn), 'lumps', prn.lumps.count)
        for nm, body, fn in (('LSa1 ' + m, part, None), ('LSa1 print ' + m, prn, 'LSa1-%s.stl' % m),
                             ('LSa1 cut ' + m, pcut, 'LSa1-cut-%s.stl' % m)):
            for o in list(root.occurrences):
                if o.component.name == nm: o.deleteMe()
            occ = root.occurrences.addNewComponent(adsk.core.Matrix3D.create()); comp = occ.component; comp.name = nm
            bf = comp.features.baseFeatures.add(); bf.startEdit(); comp.bRepBodies.add(body, bf); bf.finishEdit()
            if fn:
                tmp = tempfile.mkdtemp(); f = os.path.join(tmp, fn)
                o2 = em.createSTLExportOptions(comp.bRepBodies.item(0).createForAssemblyContext(occ), f)
                o2.meshRefinement = adsk.fusion.MeshRefinementSettings.MeshRefinementHigh
                em.execute(o2); shutil.copy(f, OUT); print('  wrote', fn, os.path.getsize(f))
            occ.isLightBulbOn = False
