"""Works estates the map says nothing about: public/island/zones.bin, gzip JSON {"i_j": [ring, ...]}, decimetres from the tile's corner.
OpenStreetMap has every factory of Tuas and Pioneer but no land use round most of them, so they came out as shops on lawns. The Master Plan
2019 land use layer (URA, data.gov.sg, Singapore Open Data Licence) says which parcels are Business 1 and 2. A parcel counts here if
it is built on, is not green in the satellite picture, and the map has no land use of its own there. The city and its fringe are left alone.
Needs data/raw/island/ura-landuse.geojson: dataset d_90d86daa5bfaa371668b84fa5f01424f.   python scripts/island/zones.py"""
import glob, sys, time
from common import *
from PIL import Image
from shapely import STRtree
from shapely.geometry import box, shape
from shapely.ops import unary_union
T0 = time.time(); keep = BUILD / 'ura-business-xz.pkl'
if keep.exists(): P = pickle.loads(keep.read_bytes())
else:
    P = []
    for f in json.load(open(raw('ura-landuse.geojson')))['features']:
        if not f['properties']['LU_DESC'].startswith(('BUSINESS 1', 'BUSINESS 2')): continue
        g = shapely.transform(shapely.force_2d(shape(f['geometry'])), lambda c: np.column_stack(to_xz(c[:, 1], c[:, 0]))); P += polys(g if g.is_valid else g.buffer(0))
    keep.write_bytes(pickle.dumps(P, -1))
print('parcels', len(P), round(sum(p.area for p in P) / 1e6, 1), 'km2', round(time.time() - T0), 's', flush=True)
def ring(p, o): return Polygon([(o[0] + p[k] / 10, o[1] + p[k + 1] / 10) for k in range(0, len(p), 2)]).buffer(0)
used, built, tiles = [], [], set()
for f in glob.glob(str(OUT / 't/*.gz')):
    i, j = map(int, Path(f).stem.split('_')); o = (i * TILE, j * TILE); d = json.loads(gzip.open(f).read()); tiles.add((i, j))
    used += [ring(a['p'], o) for a in d.get('a', []) if a['k'] not in ('bridge_deck', 'parking')]; built += [ring(b['p'], o) for b in d.get('b', []) if not b.get('pr')]
print('tiles', len(tiles), 'areas', len(used), 'buildings', len(built), round(time.time() - T0), 's', flush=True)
U, B = STRtree(used), STRtree(built); im = Image.open(OUT / 'base.webp').convert('RGB'); sat = np.array(im).astype(np.int16); green = (sat[..., 1] - (sat[..., 0] + sat[..., 2]) / 2 > 7) & (sat[..., 1] - sat[..., 0] > 1)
def lawn(p):
    x0, z0, x1, z1 = p.bounds; a, b, c, e = int((x0 + 28170) / 54390 * im.width), int((z0 + 20940) / 35250 * im.height), int((x1 + 28170) / 54390 * im.width) + 1, int((z1 + 20940) / 35250 * im.height) + 1
    v = green[max(0, b):e, max(0, a):c]; return v.mean() if v.size else 1
out = []; CITY = box(-6500, -6500, 7500, 4500)
for p in P:
    if p.intersects(CITY): continue
    q = p; near = [used[k] for k in U.query(p, 'intersects')]
    if near: q = p.difference(unary_union(near))
    for r in polys(q):
        if r.area < 400: continue
        s = sum(built[k].intersection(r).area for k in B.query(r, 'intersects')) / r.area
        if s > .06 and lawn(r) < .7: out.append(r)
g = unary_union([r.buffer(.6, join_style=2) for r in out]).buffer(-.6, join_style=2); G = [r.simplify(1.6) for r in polys(g) if r.area > 500]; T = STRtree(G); res = {}
for i, j in sorted(tiles):
    w = box(i * TILE - 24, j * TILE - 24, i * TILE + TILE + 24, j * TILE + TILE + 24); l = []
    for k in T.query(w, 'intersects'):
        for r in polys(G[k].intersection(w)):
            if r.area < 200: continue
            if r.interiors: r = Polygon(r.exterior)                                        # holes are roads and yards inside one estate: those paint themselves
            l.append([round(v - o) * 10 for c in np.array(r.exterior.coords)[:-1] for v, o in zip(c, (i * TILE, j * TILE))])
    if l: res[f'{i}_{j}'] = l
b = gzip.compress(json.dumps(res, separators=(',', ':')).encode(), 9, mtime=0); (OUT / 'zones.bin').write_bytes(b)
print('kept', len(out), 'parcels', round(sum(r.area for r in out) / 1e6, 1), 'km2 in', len(res), 'tiles', len(b) // 1024, 'KB', round(time.time() - T0), 's')
