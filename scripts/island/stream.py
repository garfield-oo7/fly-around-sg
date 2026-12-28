"""The Kallang River in Bishan-Ang Mo Kio Park. The map draws the whole planted channel, 14 to 39 m wide, as water. In photos of 2012 to 2025 an
ankle-deep stream runs in it: 2 to 4 m wide between dense beds west of Marymount Road, with wide pools between lawns east of it. Patches `land`, the
river and the planted ground in the tiles there. The stream gets a level of its own, a hand below the flood plain. The outlines come from the map's
own centre line. Run after tiles.py; running it again changes nothing.   python scripts/island/stream.py [--dry]
SITE=<file> also writes the line that src/landmarks/bishan.ts sets its stones and beds along."""
import sys
import shapely.affinity, shapely.prepared
from shapely.geometry import LineString, Point
from shapely.ops import unary_union
from common import *
RIVER, LINES, PARKS = 'r12497711', (546423875, 725367432, 725367431), (37408875, 37408625)
MARK, BEDS, STREAM, LEVEL = 'kallang-reeds', 'kallang-beds', 'kallang-stream', 4.5   # decimetres above the sea
# Backwaters that open into the stream lie as low as it does.
ARMS = {'w585918878', 'w585918876', 'w586707184', 'w585918895'}
EAST = -1500                                          # the lawns begin east of Marymount Road
POOLS = ((-1262, -8537, 45, 3.2), (-1215, -8495, 40, 2.2), (-716, -8074, 34, 3), (-880, -8316, 45, 2.6), (-690, -8045, 40, 2))   # x, z, reach, metres wider each side
# A brook the map leaves out: it comes out from under a small bridge on the south bank, 20 m below the first footbridge (photo of 12 May 2022).
BROOK = ((-2285.2, -8790.6), (-2282.6, -8796), (-2277, -8805.5)); BROOK_HALF = 1.5
def shape(c): return poly_dm(c, 0, 0) or {}
def half(x, z, t):
    if x < EAST: return 1.45 + .45 * math.sin(t / 23 + 2) + .3 * math.sin(t / 9)
    return 2.5 + .8 * math.sin(t / 29) + .5 * math.sin(t / 11 + 1) + sum(w * max(0, 1 - math.hypot(x - a, z - b) / r) ** .7 for a, b, r, w in POOLS)
def main():
    ways = load('raw_ways')[1]; osm = load('osm'); river = unary_union([a['g'] for a in osm['a'] if a['id'].startswith(RIVER)])
    park = unary_union([Polygon(ways[i][2]).buffer(0) for i in PARKS]).buffer(12); chan = unary_union([river.intersection(park), river.intersection(shapely.box(-1720, -8660, -1470, -8590))]); inner = shapely.prepared.prep(chan)
    pts = [tuple(map(float, p[:2])) for i in LINES for p in ways[i][2]]; line = LineString([p for k, p in enumerate(pts) if not k or p != pts[k - 1]]); n = int(line.length / 4)
    S = []; site = []; beds = []
    for k in range(n):
        t = k * 4; a, b = line.interpolate(t), line.interpolate(t + 4); L = math.hypot(b.x - a.x, b.y - a.y) or 1; nx, nz = -(b.y - a.y) / L, (b.x - a.x) / L
        if not inner.contains(a): continue
        # The water wanders between its banks, as far as they let it.
        across = LineString([(a.x - nx * 40, a.y - nz * 40), (a.x + nx * 40, a.y + nz * 40)]).intersection(chan)
        s = min((g for g in ([across] if across.geom_type == 'LineString' else across.geoms)), key=lambda g: g.distance(a)); e = sorted((c[0] - a.x) * nx + (c[1] - a.y) * nz for c in s.coords)
        w = min(half(a.x, a.y, t), (e[1] - e[0]) / 2 - 2.5); free = (e[1] - e[0]) / 2 - w - 2; o = (e[0] + e[1]) / 2 + max(-free, min(free, 3.4 * math.sin(t / 31) + 1.8 * math.sin(t / 13 + 1)))
        site.append((a.x + nx * o, a.y + nz * o, w, nx, nz, e[0] - o, e[1] - o, t))
    for p, q in zip(site, site[1:]):
        if q[7] - p[7] > 4: continue
        S.append(unary_union([Point(p[0], p[1]).buffer(p[2], 8), Point(q[0], q[1]).buffer(q[2], 8)]).convex_hull)
        # On the lawns tall plants stand in clumps here and there along the water.
        for e in (-1, 1):
            t = p[7]; k = math.sin(t / 17 + e * 2) + .7 * math.sin(t / 7.3 + e); near = p[2] - .2; far = p[2] + 1 + 2.2 * max(0, k)
            if p[0] > EAST and k > .35: beds.append(LineString([(p[0] + p[3] * e * near, p[1] + p[4] * e * near), (p[0] + p[3] * e * far, p[1] + p[4] * e * far)]).buffer(2.1, 4))
    S.append(LineString(BROOK).buffer(BROOK_HALF, cap_style='flat')); stream = unary_union(S).buffer(1.2).buffer(-1.2).simplify(.12); whole = unary_union([chan, stream]); F = unary_union([p for p in polys(chan.difference(stream).buffer(-.4).buffer(.4)) if p.area > 25])
    clumps = unary_union(beds).difference(stream).intersection(F).simplify(.2); west = F.intersection(shapely.box(-1e5, -1e5, EAST, 1e5)); paths = unary_union([r['g'].buffer(2.2) for r in osm['r'] if not r['br'] and r['k'] in ('footway', 'path', 'cycleway', 'track', 'steps') and r['g'].intersects(chan)]); wet = unary_union([west, clumps]).difference(paths); a, b, c, d = F.bounds; done = 0
    print('channel', round(chan.area), 'm2: water', round(stream.area), 'beds', round(wet.area), 'lawn', round(F.area - wet.area))
    if os.environ.get('SITE'): Path(os.environ['SITE']).write_bytes(dumps([[round(float(v), 2) for v in p[:7]] for p in site]))
    for i in range(math.floor(a / TILE), math.floor(c / TILE) + 1):
        for j in range(math.floor(b / TILE), math.floor(d / TILE) + 1):
            f = OUT / 't' / f'{i}_{j}.gz'; t = json.loads(gzip.decompress(f.read_bytes()))
            if isinstance(t['land'], int): continue
            cut = lambda g, m: shapely.affinity.translate(g, -i * TILE, -j * TILE).intersection(shapely.box(-m, -m, TILE + m, TILE + m)); near = cut(whole, 24)
            if near.is_empty: continue
            mine = [dict(id=MARK, k='scrub', **shape(p)) for p in polys(cut(F, 24)) if p.area > 4] + [dict(id=BEDS, k='wetland', **shape(p)) for p in polys(cut(wet, 24)) if p.area > 4] \
                + [dict(id=STREAM, k='water', y=LEVEL, **shape(p)) for p in polys(cut(stream, 24)) if p.area > 1]
            if [o for o in t['a'] if o['id'] in (MARK, BEDS, STREAM)] == mine: continue
            G = lambda o: Polygon(np.array(o['p']).reshape(-1, 2) / 10, [np.array(h).reshape(-1, 2) / 10 for h in o.get('H', [])]).buffer(0)
            t['land'] = [shape(p) for p in polys(unary_union([G(o) for o in t['land']] + [cut(whole, 96).buffer(.15)])) if p.area > 1]
            A = []
            for o in t['a']:
                if o['id'] in (MARK, BEDS, STREAM): continue
                if o['id'] in ARMS: o['y'] = LEVEL
                if not o['id'].startswith(RIVER): A.append(o); continue
                A += [{**{k: v for k, v in o.items() if k not in ('p', 'H')}, **shape(p)} for p in polys(G(o).difference(near.buffer(.15))) if p.area > 1]
            # Trees stand on the slopes, not in the bed of the river or over the water.
            bed = shapely.prepared.prep(cut(unary_union([stream.buffer(1.5), whole, LineString(BROOK).buffer(6)]), 24)); T, n0 = t.get('t', []), t.get('t0'); keep = [k for k in range(0, len(T), 5) if not bed.contains(Point(T[k] / 10, T[k + 1] / 10))]
            if len(keep) * 5 < len(T):
                t['t'] = [v for k in keep for v in T[k:k + 5]]
                if n0 is not None: t['t0'] = sum(k < n0 for k in keep) * 5; t['tt'] = len(keep) - t['t0'] // 5
            t['a'] = A + mine; done += 1; ('--dry' in sys.argv) or write_gz(f, dumps(t))
    print('patched', done, 'tiles')
if __name__ == '__main__': main()
