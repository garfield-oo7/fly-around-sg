"""Traffic signs and words painted on the road, where they really are -> public/island/signs.bin (gzip).
Source: Land Transport Authority, DataMall, layers TrafficSign and WordMarking. Only plain designs are kept: what a sign with place names
says is not in the data, so those are left out rather than made up. Signs on bridges, gantries and signal posts are left out too.
    uv run --with pyshp --with pyproj --with numpy --with shapely --no-project python scripts/street/signs.py
File, little-endian after unzipping: u16 tiles, then per tile i16 i, i16 j, u16 signs, u16 words, then for every tile its signs and words, six
bytes each: u16 x, u16 z (decimetres from the tile's corner), u8 bearing (256 to the circle), u8 kind (signs: + 64 on a lamp post, + 128 on two poles)."""
import gzip, io, math, struct, sys, urllib.request, zipfile
from collections import Counter, defaultdict
from pathlib import Path
import numpy as np, shapefile
from pyproj import Transformer
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'island'))
from common import OUT, RAW, TILE, raw, to_xz

BASE = 'https://datamall.lta.gov.sg/content/dam/datamall/datasets/Geospatial/'
# The order is the order of the drawings in src/island/signs.ts.
SIGNS = [(1014,), (4006,), (5001,), (2043,), (3113,), (5007,), (2036,), (5011,), (1003,), (5002,), (1007,), (3005, 3439), (5005,), (3012,), (3008,), (3002,),
         (1004,), (1017,), (1029,), (1019,), (1018,), (1021,), (1008,), (4004,), (2025,), (2056,), (2026,), (2035,), (4028,), (2007,), (2006,), (3064,),
         (1011,), (1001,), (1002,), (2053,), (2024,), (2048,), (3006,), (3080,), (5006,), (3134,), (3027,), (2051,), (2031,), (3030,), (3386, 3157, 3158), (5008,),
         (3029,), (2054,), (1009,), (3015,), (3016,), (2023,), (2016,)]
WORDS = ['SLOW', 'AHEAD', 'HUMP', 'BUS', 'X-ING', 'STRIPS', 'SCHOOL', 'STOP', 'TRIANGLE', 'HUMPS', 'TAXI', 'ONLY', 'BAY', '40', '50']
TF = Transformer.from_crs(3414, 4326, always_xy=True)
def layer(name, file):
    p = raw(f'lta/{name}.zip')
    if not p.exists():
        p = RAW / f'lta/{name}.zip'; p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(urllib.request.urlopen(urllib.request.Request(BASE + file, headers={'User-Agent': 'Mozilla/5.0'}), timeout=100).read())
    z = zipfile.ZipFile(p); g = lambda e: io.BytesIO(z.read(next(n for n in z.namelist() if n.lower().endswith(e))))
    r = shapefile.Reader(shp=g('.shp'), dbf=g('.dbf'), encoding='utf-8', encodingErrors='replace')
    xy = np.array([s.points[0] if s.points else (0, 0) for s in r.iterShapes()]); lon, lat = TF.transform(xy[:, 0], xy[:, 1]); x, zz = to_xz(lat, lon)
    return [q.as_dict() for q in r.iterRecords()], x, zz

kind = {str(c): i for i, s in enumerate(SIGNS) for c in s}; tiles = defaultdict(lambda: ([], [])); left = Counter(); n = Counter()
def put(k, x, z, bearing, code):
    if not math.isfinite(x) or abs(x) > 60000: return
    i, j = math.floor(x / TILE), math.floor(z / TILE)
    tiles[i, j][k].append((min(5119, round((x - i * TILE) * 10)), min(5119, round((z - j * TILE) * 10)), round(float(bearing or 0) / 360 * 256) & 255, code)); n[k] += 1
a, x, z = layer('TrafficSign', 'TrafficSign_Nov.zip')
for r, X, Z in zip(a, x, z):
    c = kind.get(str(r['TYP_CD'])); m = r['MOUNT_MTD_']
    if c is None: left['kind'] += 1; continue
    if str(r['LVL_NUM']) != '2': left['level'] += 1; continue
    if m not in ('P', 'L', 'Q'): left['mount'] += 1; continue
    put(0, X, Z, r['BEARG_NUM'], c | (64 if m == 'L' else 128 if m == 'Q' else 0))
a, x, z = layer('WordMarking', 'WordMarking_Sep2026.zip')
for r, X, Z in zip(a, x, z):
    if r['DESC_TXT'] in WORDS and r['LVL_NUM'] == 2: put(1, X, Z, r['BEARG_NUM'], WORDS.index(r['DESC_TXT']))
    else: left['word'] += 1
ks = sorted(tiles); b = struct.pack('<H', len(ks)) + b''.join(struct.pack('<hhHH', *k, len(tiles[k][0]), len(tiles[k][1])) for k in ks) + b''.join(struct.pack('<HHBB', *q) for k in ks for l in tiles[k] for q in sorted(l))
out = gzip.compress(b, 9, mtime=0); (OUT / 'signs.bin').write_bytes(out); print(n[0], 'signs,', n[1], 'words,', len(ks), 'tiles; left out', dict(left), len(b), '->', len(out), 'bytes; most on a tile', max(len(v[0]) for v in tiles.values()))
