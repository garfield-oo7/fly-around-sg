"""Wetland beside a boardwalk where photos show pools and reeds and the map only has park, or a bare outline of the wetland. Adds to the tiles, for each walk `<id>`:
`<id>-reeds`, closed beds; `<id>-pool`, shallow water under and beside the walk; `<id>-sedge` or `<id>-lilies`, the same outline as the pool: what grows out of that water
(src/kit/planting.ts). Lays the walk level over its pool, and takes out trees that stood in the water or hung over the walk. Running it again changes nothing. Run after walks.py and lift.py.
    python scripts/island/reeds.py"""
import shapely.affinity, shapely.prepared
from shapely.geometry import LineString, Point
from shapely.ops import unary_union
from common import *
# half: metres of reeds on each side. pool: metres of water on each side. level, deck: decimetres above the sea. inside: the map's own outline of the wetland.
WALKS = {
    'w722269765': dict(half=11, pool=7.5, level=15, deck=21, ends=(20, 20), plants='sedge'),                          # Rasau Walk, Jurong Lake Gardens, a hand above the lake
    'w266999623': dict(half=0, pool=14, level=60, deck=66, ends=(67, 66), plants='lilies', inside='w585597650')}      # Cleansing Biotope, Bishan-Ang Mo Kio Park
FOOT = {'footway', 'path', 'cycleway', 'pedestrian', 'track'}
for wid, W in WALKS.items():
    T = {}
    for f in sorted((OUT / 't').glob('*.gz')):
        b = gzip.decompress(f.read_bytes())
        if wid.encode() in b: T[f] = json.loads(b)
    at = lambda f, p: [(int(f.stem.split('_')[0]) * TILE + p[k] / 10, int(f.stem.split('_')[1]) * TILE + p[k + 1] / 10) for k in range(0, len(p), 2)]
    walk = unary_union([LineString(at(f, r['p'])) for f, t in T.items() for r in t['r'] if r['id'] == wid])
    keep = [LineString(at(f, r['p'])).buffer((r.get('w') or 2) / 2 + 1.5) for f, t in T.items() for r in t['r'] if r['id'] != wid and r['k'] in FOOT and not r.get('br') and len(r['p']) > 3]
    wet = [Polygon(at(f, a['p'])).buffer(1) for f, t in T.items() for a in t['a'] if a['k'] in ('water', 'lake', 'basin') and not a['id'].startswith(wid)]
    lies = [Polygon(at(f, a['p'])).buffer(-.6) for f, t in T.items() for a in t['a'] if a['id'] == W.get('inside')]
    near = lambda m: unary_union([p for p in polys((walk.buffer(m).intersection(unary_union(lies)) if lies else walk.buffer(m)).difference(unary_union(keep + wet)).simplify(.4)) if p.area > 60])
    pool = near(W['pool']); F = near(W['half']).difference(pool.buffer(.3)) if W['half'] else Polygon(); clear = shapely.prepared.prep(pool.buffer(1))
    ends = [q for t in [walk] for q in (t.boundary.geoms if t.geom_type == 'LineString' else shapely.line_merge(t).boundary.geoms)]; whole = unary_union([pool, F, walk.buffer(4)])
    print(wid, 'pool', round(pool.area), 'm2, reeds', round(F.area), 'm2'); i0, j0, i1, j1 = [math.floor(v / TILE) for v in whole.bounds]
    for i in range(i0, i1 + 1):
        for j in range(j0, j1 + 1):
            f = OUT / 't' / f'{i}_{j}.gz'; t = T.get(f) or json.loads(gzip.decompress(f.read_bytes())); old = dumps(t)
            cut = lambda g: [p for p in polys(shapely.affinity.translate(g, -i * TILE, -j * TILE).intersection(shapely.box(-24, -24, TILE + 24, TILE + 24))) if p.area > 4]
            t['a'] = [a for a in t['a'] if not a['id'].startswith(wid + '-')] + [dict(id=wid + '-reeds', k='wetland', **poly_dm(p, 0, 0)) for p in cut(F)] \
                + [dict(id=wid + '-' + W['plants'], k='wetland', **poly_dm(p, 0, 0)) for p in cut(pool)] + [dict(id=wid + '-pool', k='water', y=W['level'], **poly_dm(p, 0, 0)) for p in cut(pool)]
            for r in t['r']:
                # From its two ends the walk comes down, or up, to its level at one in twelve.
                if r['id'] == wid: r['y'] = [round(W['deck'] + max((s * max(0, abs(e - W['deck']) - Point(p).distance(q) / 1.2) for q, e in zip(ends, W['ends']) for s in [1 if e > W['deck'] else -1]), key=abs)) for p in at(f, r['p'])]
            n, n0 = t.get('t', []), t.get('t0'); left = [k for k in range(0, len(n), 5) if not clear.contains(q := Point(i * TILE + n[k] / 10, j * TILE + n[k + 1] / 10)) and walk.distance(q) > max(3, n[k + 3] / 10 + 1)]
            if len(left) * 5 < len(n):
                t['t'] = [v for k in left for v in n[k:k + 5]]
                if n0 is not None: t['t0'] = sum(k < n0 for k in left) * 5; t['tt'] = len(left) - t['t0'] // 5
            new = dumps(t)
            if new != old: write_gz(f, new); print(f.stem, len(old), len(new))
