# python fix3mf.py file.3mf ... : set every setting in the project that really differs from the system profiles it names
# (resolved with includes, see profiles.py) to the system value. Models, placement and per-object settings are untouched;
# the other files in the 3MF are copied byte for byte. Values that only differ in format (1 vs 1.0, 100% vs 100) are kept.
import json, sys, zipfile, shutil, os
from profiles import resolve, META

def canon(v):
    v = [v] if not isinstance(v, list) else v
    out = []
    for x in v:
        s = str(x).strip().rstrip('%').replace('x', ',')
        try: out.append(tuple(float(t) for t in s.split(',')))
        except ValueError: out.append(str(x))
    if len(set(map(str, out))) == 1: out = out[:1]          # ['60'] vs ['60', '60'] is the same setting
    return out

def fix(path):
    z = zipfile.ZipFile(path); c = json.loads(z.read('Metadata/project_settings.config'))
    ref = {}
    for n in (c['printer_settings_id'], c['print_settings_id'], c['filament_settings_id'][0]): ref.update(resolve(n))
    changed = []
    for k, v in ref.items():
        if k in META or k not in c or k.endswith('_settings_id'): continue
        if canon(c[k]) != canon(v):
            nv = v if isinstance(c[k], list) == isinstance(v, list) else ([v] if isinstance(c[k], list) else v)
            changed.append(k); c[k] = nv
    tmp = os.path.join(__import__('tempfile').gettempdir(), 'fix3mf.tmp')        # the 3MF's own path can be near Windows' limit
    with zipfile.ZipFile(tmp, 'w') as o:
        for i in z.infolist():
            data = (json.dumps(c, indent=4, sort_keys=True, ensure_ascii=False).replace('\n', '\r\n') + '\r\n').encode() if i.filename == 'Metadata/project_settings.config' else z.read(i.filename)
            o.writestr(i, data)
    z.close(); shutil.move(tmp, path)
    print(os.path.basename(path), 'set to the system value:', changed)

if __name__ == '__main__':
    for p in sys.argv[1:]: fix(p)
