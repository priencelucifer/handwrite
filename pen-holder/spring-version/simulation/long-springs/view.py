import adsk.core, adsk.fusion, os
# Saves pictures of one occurrence: VIEW = [(occurrence name, eye (x,y,z), up (x,y,z), file), ...]; others hidden.
OUTDIR = r'springs/'


def run(_context: str):
    app = adsk.core.Application.get(); d = adsk.fusion.Design.cast(app.activeProduct); root = d.rootComponent
    vp = app.activeViewport
    was = {o.name: o.isLightBulbOn for o in root.occurrences}
    for name, eye, up, fn in VIEW:
        for o in root.occurrences: o.isLightBulbOn = (o.component.name == name)
        cam = vp.camera
        cam.cameraType = adsk.core.CameraTypes.OrthographicCameraType
        cam.target = adsk.core.Point3D.create(0, 0, 0)
        cam.eye = adsk.core.Point3D.create(*[v * 30 for v in eye])
        cam.upVector = adsk.core.Vector3D.create(*up)
        cam.isFitView = True
        vp.camera = cam; vp.refresh()
        vp.saveAsImageFile(os.path.join(OUTDIR, fn), 1400, 1000)
        print('saved', fn)
    for o in root.occurrences:
        if o.name in was: o.isLightBulbOn = was[o.name]
