"""What the map knows about the ground between the blocks and the tiles leave out: covered walkways, and benches, bins, racks, pavilions.
Reads the cached extract (build/raw_ways.pkl, raw_nodes.pkl, osm.pkl) and the finished tiles, writes public/island/estate/<i>_<j>.json:
{v:1, w:[[half width, x,z, x,z, ...], ...], p:[kind, x, z, heading, ...], c:[ids of courts under a roof], a:[[id, x,z, ...], ...] whole
outlines of courts, playgrounds and pools that the tile only holds a clipped part of}, whole decimetres from the tile's corner,
headings in degrees or -1 when the map does not say. index.json lists the tiles that have a file. ODbL, like the rest of the map."""
import shutil
from collections import Counter, defaultdict
import numpy as np, shapely
from shapely import STRtree
from shapely.geometry import LineString, Polygon, box
from shapely.ops import linemerge
from common import *

KIND = dict(bench=0, waste_basket=1, bicycle_parking=2, shelter=3, picnic_table=4, bbq=5, playground=6, fitness_station=7, recycling=8, drinking_water=9, lift_gate=10)
if not (BUILD / 'raw_ways.pkl').exists(): BUILD = SHARED / 'build'
def load_(n): return pickle.load(open(BUILD / f'{n}.pkl', 'rb'))
def num(v):
    try: return float(str(v).split(';')[0])
    except ValueError: return 0
_, ways = load_('raw_ways'); osm = load_('osm')
blocks = [b['g'] for b in osm['b'] if b['m'] < 3 and not b['part']]; tb = STRtree(blocks)

# Roofs the road survey already has.
have = []
for f in (OUT / 't').glob('*.gz'):
    t = json.loads(gzip.decompress(f.read_bytes())); ox, oz = t['i'] * TILE, t['j'] * TILE
    for q in t.get('link', []) + [o['p'] for o in t.get('over', [])]:
        a = np.asarray(q, float).reshape(-1, 2) / 10 + (ox, oz)
        if len(a) > 2: have += polys(Polygon(a).buffer(.8))
th = STRtree(have)

lines_, n = [], Counter()
for wid, (t, _, pts) in ways.items():
    if t.get('covered') not in ('yes', 'roof', 'shelter') or t.get('highway') not in ('footway', 'steps', 'path', 'cycleway', 'pedestrian'): continue
    if t.get('tunnel') or t.get('bridge') or t.get('indoor') == 'yes' or num(t.get('layer', 0)) != 0 or num(t.get('level', 0)) != 0 or t.get('area') == 'yes': n['above, below or inside'] += 1; continue
    g = LineString(pts); n['ways'] += 1; n['metres'] += g.length
    for tree, src in ((tb, blocks), (th, have)):
        hit = tree.query(g, predicate='intersects')
        if len(hit): g = g.difference(shapely.union_all([src[k] for k in hit]))
    w = num(t.get('width', 0)); w = w if 1.5 <= w <= 6 else 3 if t['highway'] == 'pedestrian' else 2.4
    lines_ += [(w, s) for s in lines(g) if s.length > 1.5]
n['open metres'] = sum(s.length for _, s in lines_)

T = defaultdict(lambda: dict(v=1, w=[], p=[], c=[], a=[]))
for w in sorted({w for w, _ in lines_}):
    m = linemerge([s for q, s in lines_ if q == w])
    for s in lines(m):
        if s.length < 3: continue
        s = s.simplify(.12); x0, z0, x1, z1 = s.bounds
        for i in range(math.floor(x0 / TILE), math.floor(x1 / TILE) + 1):
            for j in range(math.floor(z0 / TILE), math.floor(z1 / TILE) + 1):
                for q in lines(shapely.clip_by_rect(s, i * TILE, j * TILE, (i + 1) * TILE, (j + 1) * TILE)):
                    p = line_dm(q.coords, i * TILE, j * TILE)
                    if p and q.length > .4: T[i, j]['w'].append([round(w * 5)] + p); n['kept metres'] += q.length

# w749001558 is covered by the Millenia Walk podium beyond its east edge.
# Another roof at pavement height intersects the spiral stair and its landing.
for path in T[0, -2]['w']:
    if path[-6:] == [3737, 3022, 3457, 2999, 3462, 2948]:
        path[-6:] = [3760, 3013]


def kind(t): return next((KIND[t[k]] for k in ('amenity', 'leisure', 'barrier') if t.get(k) in KIND), None)
def heading(t):
    d = t.get('direction'); names = dict(N=0, NE=45, E=90, SE=135, S=180, SW=225, W=270, NW=315)
    if d in names: return names[d]
    try: return round(float(d)) % 360
    except (TypeError, ValueError): return -1
# East Coast Park and Labrador promenade place their own furniture. Bedok
# Jetty also knows the deck height, which the ground furniture lacks.
# Allow a decimetre for the two map extracts rounding independently.
south = json.loads((ROOT / 'src/areas/south/data.json').read_text())
fixtures = [p for p in south['ecp']['points'] if p['k'] in ('shelter', 'bbq', 'waste_basket')]
fixtures += [p for p in south['labrador']['points']
             if -6110 < p['x'] < -5440 and p['k'] in ('shelter', 'bbq', 'waste_basket', 'bench')]
custom = {(KIND[p['k']], round(p['x'] * 10) + dx, round(p['z'] * 10) + dz)
          for p in fixtures
          for dx in (-1, 0, 1) for dz in (-1, 0, 1)}
def put(k, x, z, h):
    if (k, round(x * 10), round(z * 10)) in custom: return
    i, j = math.floor(x / TILE), math.floor(z / TILE); T[i, j]['p'] += [k, round((x - i * TILE) * 10), round((z - j * TILE) * 10), h]; n[f'point {k}'] += 1
def ground(t): return num(t.get('layer', 0)) == 0 and num(t.get('level', 0)) == 0 and t.get('indoor') != 'yes' and t.get('location') != 'underground'
for _, t, x, z in load_('raw_nodes'):
    k = kind(t)
    if k is None or not ground(t) or len(tb.query(shapely.Point(x, z), predicate='intersects')) or t.get('shelter_type') == 'public_transport': continue
    put(k, x, z, heading(t))
for wid, (t, _, pts) in ways.items():
    if not ground(t): continue
    # Racks and pavilions drawn as shapes. Those that are also buildings are drawn as buildings.
    if t.get('amenity') in ('bicycle_parking', 'shelter') and 'building' not in t and t.get('shelter_type') != 'public_transport' and len(pts) > 3:
        g = Polygon(pts)
        if not g.is_valid or g.area > 400 or len(tb.query(g.centroid, predicate='intersects')): continue
        r = np.asarray(g.minimum_rotated_rectangle.exterior.coords); a, b = r[1] - r[0], r[2] - r[1]; u = a if np.hypot(*a) > np.hypot(*b) else b
        put(KIND[t['amenity']], g.centroid.x, g.centroid.y, round(math.degrees(math.atan2(u[0], -u[1])) + 90) % 180)

for wid, (t, _, pts) in ways.items():
    if t.get('leisure') == 'pitch' and len(pts) > 3:
        g = Polygon(pts)
        if t.get('covered') == 'yes' or g.is_valid and any(blocks[k].intersection(g).area > .6 * g.area for k in tb.query(g, predicate='intersects')):
            c = g.centroid; T[math.floor(c.x / TILE), math.floor(c.y / TILE)]['c'].append(f'w{wid}'); n['roofed courts'] += 1

M = 24
for a in osm['a']:
    if a['k'] not in ('pitch', 'playground', 'pool', 'fitness_station') or a['under'] or a['g'].area > 40000: continue
    x0, z0, x1, z1 = a['g'].bounds
    for i in range(math.floor((x0 - M) / TILE), math.floor((x1 + M) / TILE) + 1):
        for j in range(math.floor((z0 - M) / TILE), math.floor((z1 + M) / TILE) + 1):
            if a['g'].within(box(i * TILE - M, j * TILE - M, (i + 1) * TILE + M, (j + 1) * TILE + M)): continue
            p = ring_dm(a['g'].exterior.coords, i * TILE, j * TILE, True)
            if p: T[i, j]['a'].append([a['id']] + p); n['whole outlines'] += 1

out = OUT / 'estate'; shutil.rmtree(out, ignore_errors=True); out.mkdir(parents=True); size = 0; keep = []
for (i, j), t in sorted(T.items()):
    if not (OUT / f't/{i}_{j}.gz').exists(): continue
    b = dumps({k: v for k, v in t.items() if v}); (out / f'{i}_{j}.json').write_bytes(b); size += len(b); keep.append(f'{i}_{j}')
(out / 'index.json').write_bytes(dumps(keep)); print(dict(n), len(keep), 'tiles', size // 1000, 'KB')
