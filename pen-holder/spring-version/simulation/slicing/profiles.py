# Bambu Studio's system profiles resolved as the app does: the inherits chain, then the files in 'include' (the A1 keeps its
# start, end, layer-change and filament-change G-code in such templates), then the profile's own keys.
# python profiles.py file.3mf ... : every setting in each project that differs from the resolved system profiles it names
import json, os, sys, zipfile, ast
BBL = 'C:/Program Files/Bambu Studio/resources/profiles/BBL/'
INDEX = json.load(open(BBL[:-1] + '.json', encoding='utf8'))
PATHS = {e['name']: e['sub_path'] for k, v in INDEX.items() if isinstance(v, list) for e in v if isinstance(e, dict) and 'sub_path' in e}
META = {'name', 'inherits', 'include', 'from', 'instantiation', 'setting_id', 'type', 'filament_id', 'description', 'renamed_from', 'compatible_printers',
        'compatible_printers_condition', 'compatible_prints', 'compatible_prints_condition', 'upward_compatible_machine'}

def resolve(name):
    j = json.load(open(BBL + PATHS[name], encoding='utf8'))
    out = resolve(j['inherits']) if j.get('inherits') else {}
    inc = j.get('include', [])
    if isinstance(inc, str): inc = ast.literal_eval(inc)
    for t in inc: out.update({k: v for k, v in resolve(t).items()})
    out.update({k: v for k, v in j.items() if k not in META})
    return out

def norm(v):
    if isinstance(v, list): return [str(x) for x in v]
    return str(v)

def diff(path):
    c = json.loads(zipfile.ZipFile(path).read('Metadata/project_settings.config'))
    ref = {}
    ref.update(resolve(c['printer_settings_id'])); ref.update(resolve(c['print_settings_id']))
    fil = resolve(c['filament_settings_id'][0]); ref.update(fil)
    out = []
    for k, v in sorted(ref.items()):
        if k in META or k not in c: continue
        a, b = norm(c[k]), norm(v)
        if isinstance(a, list) and not isinstance(b, list): b = [b]
        if isinstance(b, list) and not isinstance(a, list): a = [a]
        if isinstance(a, list) and isinstance(b, list) and len(a) != len(b) and len(set(b)) == 1 and len(set(a)) == 1: a, b = a[:1], b[:1]
        if a != b: out.append((k, a, b))
    return out

if __name__ == '__main__':
    for p in sys.argv[1:]:
        d = diff(p); print(f'\n{os.path.basename(p)}: {len(d)} settings differ from the system profiles')
        for k, a, b in d: print(f'   {k}: project {str(a)[:70]!r}  system {str(b)[:70]!r}')
