"""ERP gantries that stand on open roads -> src/island/gantries.ts. Two open sources have to agree:
the Land Transport Authority's DataMall layer "ERP Gantry" (type P is the road pricing kind) gives the exact line of each frame, and
OpenStreetMap's toll points say which places have only a virtual point by now, with road markings and no frame. Those are left out.
    uv run --with pyshp --with pyproj --with numpy --with shapely --with osmium --no-project python scripts/street/gantries.py"""
import io, sys, urllib.request, zipfile
from pathlib import Path
import numpy as np, osmium, shapefile
from pyproj import Transformer
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'island'))
from common import RAW, ROOT, raw, to_xz

URL = 'https://datamall.lta.gov.sg/content/dam/datamall/datasets/Geospatial/ERPGantry_Sep2026.zip'
src = raw('lta/ERPGantry.zip')
if not src.exists():
    src = RAW / 'lta/ERPGantry.zip'; src.parent.mkdir(parents=True, exist_ok=True)
    src.write_bytes(urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read())
z = zipfile.ZipFile(src); g = lambda e: io.BytesIO(z.read(next(n for n in z.namelist() if n.endswith('Gantry' + e))))
r = shapefile.Reader(shp=g('.shp'), dbf=g('.dbf')); TF = Transformer.from_crs(3414, 4326, always_xy=True)

toll = []
class Toll(osmium.SimpleHandler):
    def node(self, n):
        if n.tags.get('highway') == 'toll_gantry':
            x, z = to_xz(n.location.lat, n.location.lon); toll.append((float(x), float(z), 'irtual' in (n.tags.get('note') or '')))
pbf = next(p for p in (raw('msb.osm.pbf'), raw('sg-bbbike.osm.pbf')) if p.exists()); Toll().apply_file(str(pbf))
at = np.array([t[:2] for t in toll]); virtual = np.array([t[2] for t in toll])

out, why = [], dict(kept=0, virtual=0, unmapped=0, level=0)
for s in r.iterShapeRecords():
    a = s.record.as_dict()
    if a['TYP_CD'] != 'P': continue
    lon, lat = TF.transform(*zip(*s.shape.points)); x, zz = to_xz(lat, lon); p = np.c_[x, zz]; d = np.hypot(*(at - p.mean(0)).T); k = int(d.argmin())
    if a['LVL_NUM'] != 2: why['level'] += 1; continue
    if d[k] > 40: why['unmapped'] += 1; continue
    if virtual[k]: why['virtual'] += 1; continue
    h = a['MIN_HT_NUM'] or 0; h = h / 1000 if h > 100 else h
    if any(np.hypot((q[0] + q[2]) / 2 - p[:, 0].mean(), (q[1] + q[3]) / 2 - p[:, 1].mean()) < 1.5 for q in out): why['twice'] = why.get('twice', 0) + 1; continue
    why['kept'] += 1; out.append([round(float(v), 1) for v in (*p[0], *p[-1])] + [round(h, 1) if 4.6 <= h <= 8 else 5.6])
out.sort(); print(len(toll), 'toll points,', int(virtual.sum()), 'virtual;', why, pbf.name)
(ROOT / 'src/island/gantries.ts').write_text(
    '/* Made by scripts/street/gantries.py. ERP gantries: x and z of both posts in island metres, then the clearance under the beam (5.6 where the\n'
    '   survey only has its default). Contains information from the Land Transport Authority\'s DataMall, September 2026, and © OpenStreetMap contributors. */\n'
    'export const ERP: [number, number, number, number, number][] = [\n' + ''.join('  ' + str(q) + ',\n' for q in out) + '];\n')
