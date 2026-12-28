"""Bus interchanges and terminals in the open air -> src/island/yards.ts. The map gives the stations, the ways only buses may use, and the
buildings round them. The ground those ways enclose is the yard. Buses park between the ways and stop along the buildings that face them.
Yards under a building or a roof are left out: nobody sees them from outside. Bays come from the survey's lines where it has them.
    uv run --with numpy --with shapely --with osmium --no-project python scripts/street/yards.py [plan.png]"""
import gzip, json, math, sys
from collections import defaultdict
from pathlib import Path
import osmium
from shapely.geometry import LineString, MultiLineString, Point, Polygon, box
from shapely.ops import linemerge, polygonize, unary_union
from shapely.strtree import STRtree
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'island'))
from common import ROOT, raw, to_xz

HW, LONG, WIDE = 3.7, 12.6, 3.6                          # half a way's width, and a parking bay
stations, ways = [], []
class Map(osmium.SimpleHandler):
    def node(self, n):
        if n.tags.get('amenity') == 'bus_station': stations.append((n.tags.get('name') or '', Point(*map(float, to_xz(n.location.lat, n.location.lon))).buffer(120)))
    def way(self, w):
        t = w.tags; bus = t.get('bus') in ('yes', 'designated') or t.get('psv') in ('yes', 'designated')
        if not (t.get('amenity') == 'bus_station' or t.get('highway') == 'busway' or t.get('highway') == 'service' and bus): return
        try: p = [tuple(map(float, to_xz(n.lat, n.lon))) for n in w.nodes]
        except osmium.InvalidLocationError: return
        if t.get('amenity') == 'bus_station':
            if len(p) > 3: stations.append((t.get('name') or '', Polygon(p).buffer(12)))
        elif t.get('covered') != 'yes' and not t.get('tunnel') and not t.get('bridge') and (t.get('access') in ('no', 'private') or t.get('highway') == 'busway' or any(k in (t.get('name') or '') for k in ('nterchange', 'erminal'))):
            ways.append((f'w{w.id}', LineString(p), t.get('oneway') == 'yes'))
Map().apply_file(str(raw('sg-bbbike.osm.pbf')), locations=True)
ways = [w for w in ways if any(w[1].intersects(g) for _, g in stations)]

tiles = {}
def tile(i, j):
    if (i, j) not in tiles:
        f = ROOT / f'public/island/t/{i}_{j}.gz'; tiles[i, j] = json.loads(gzip.open(f).read()) if f.exists() else {}
    return tiles[i, j]
def around(g, key):
    """Everything of one kind in the tiles round a shape, in island metres."""
    x0, z0, x1, z1 = g.bounds; out = {}
    for i in range(int(x0 // 512), int(x1 // 512) + 1):
        for j in range(int(z0 // 512), int(z1 // 512) + 1):
            for n, q in enumerate(tile(i, j).get(key, [])):
                a = q['p'] if isinstance(q, dict) else q[1:] if key == 'lane' else q
                p = [(i * 512 + a[k] / 10, j * 512 + a[k + 1] / 10) for k in range(0, len(a) - 1, 2)]
                if len(p) > 1: out[q['id'] if isinstance(q, dict) and 'id' in q else (i, j, n)] = (q, p)
    return out
def parts(g, kind): return [q for q in getattr(g, 'geoms', [g]) if q.geom_type == kind and not q.is_empty]
def hashed(x, z): return abs(math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1
def deg(dx, dz): return math.degrees(math.atan2(dx, -dz)) % 360
def bay(x, z, h, l=LONG, w=WIDE):
    s, c = math.sin(h), -math.cos(h); return Polygon([(x + s * a * l / 2 - c * b * w / 2, z + c * a * l / 2 + s * b * w / 2) for a, b in ((1, -1), (1, 1), (-1, 1), (-1, -1))])

def rows(free, want):
    """The best way to fill a shape with rows of bays: along its longest sides, straight or slanted."""
    best = []
    for part in parts(free, 'Polygon'):
        if part.area < 55: continue
        r = list(part.minimum_rotated_rectangle.exterior.coords); a, b = sorted((LineString(r[:2]), LineString(r[1:3])), key=lambda l: -l.length)
        h = math.atan2(a.coords[1][0] - a.coords[0][0], -(a.coords[1][1] - a.coords[0][1])); u = (math.sin(h), -math.cos(h)); v = (-u[1], u[0]); m = Point(sum(p[0] for p in r[:4]) / 4, sum(p[1] for p in r[:4]) / 4); D, L = b.length, a.length; top = []
        for slant in (90, 60, 45, 0):
            q = math.radians(slant); deep = LONG * math.sin(q) + WIDE * math.cos(q); step = WIDE / math.sin(q) if slant else LONG + 1.6
            if deep > D + .5: continue
            n = 2 if D > 2 * deep + .4 else 1
            for shift in (0, .25, .5, .75):
                got = []
                for side in range(n):
                    t0 = 0 if n == 1 else (side - .5) * (deep + .2)
                    for k in range(int(L / step) + 2):
                        s = -L / 2 + (k + shift) * step; x, z = m.x + u[0] * s + v[0] * t0, m.y + u[1] * s + v[1] * t0; hh = h + (q if side == 0 else math.pi + q if slant == 90 else q)
                        if part.buffer(.25).contains(bay(x, z, hh)): got.append((x, z, hh))
                if len(got) > len(top) * (1.15 if slant < 60 else 1): top = got
        best += top
    return best

def surveyed(lines):
    """Bays the survey drew: short lines side by side, 3 to 5 m apart."""
    S = [max((LineString(c) for c in zip(l.coords, l.coords[1:])), key=lambda s: s.length) for l in lines if len(l.coords) < 5]; S = [l for l in S if 6.5 < l.length < 15]; out = []
    for a in S:
        (ax, az), (bx, bz) = a.coords[0], a.coords[-1]; l = a.length; d = ((bx - ax) / l, (bz - az) / l); c = a.interpolate(.5, True); near = None
        for b in S:
            if b is a: continue
            e = b.interpolate(.5, True); ox, oz = e.x - c.x, e.y - c.y; side = ox * -d[1] + oz * d[0]; on = abs(ox * d[0] + oz * d[1]); (px, pz), (qx, qz) = b.coords[0], b.coords[-1]
            if 2.9 < side < 5.4 and on < 7 and abs(((qx - px) * d[0] + (qz - pz) * d[1]) / b.length) > .985 and (near is None or side < near[0]): near = side, e
        if near: out.append(((c.x + near[1].x) / 2, (c.y + near[1].y) / 2, math.atan2(d[0], -d[1])))
    return out

groups = []
for w in ways:
    hit = [g for g in groups if any(w[1].distance(o[1]) < 25 for o in g)]; groups = [g for g in groups if g not in hit] + [[w] + [o for g in hit for o in g]]
out = defaultdict(lambda: dict(ways=[], yard=[], kerb=[], lane=[], link=[], rail=[], bus=[])); report = []; plans = []
def put(line_or_poly, key, code=None):
    x0, z0, x1, z1 = line_or_poly.bounds
    for i in range(int(x0 // 512), int(x1 // 512) + 1):
        for j in range(int(z0 // 512), int(z1 // 512) + 1):
            c = line_or_poly.intersection(box(i * 512, j * 512, i * 512 + 512, j * 512 + 512))
            for q in parts(c, 'Polygon' if line_or_poly.geom_type == 'Polygon' else 'LineString'):
                p = list(q.exterior.coords)[:-1] if q.geom_type == 'Polygon' else list(q.coords)
                if q.geom_type == 'LineString' and q.length < .3: continue
                n = [round((v - o * 512) * 10) for a in p for v, o in zip(a, (i, j))]; out[f'{i}_{j}'][key].append(([code] if code else []) + n)
for g in groups:
    net = unary_union([w[1] for w in g]); area = net.buffer(60); B = around(area, 'b'); K = around(area, 'kerb'); L = around(area, 'lane'); R = around(area, 'r')
    name = next((n for n, s in sorted(stations, key=lambda s: s[1].distance(net)) if n), ''); ids = {w[0] for w in g}
    solid = [(q, Polygon(p).buffer(0)) for q, p in B.values() if len(p) > 2 and (q.get('m') or 0) < 4]; built = unary_union([s for _, s in solid] or [Point(0, 0)])
    outside = net.difference(built)
    if outside.length < 90 or outside.length < net.length * .55: report.append((name, 'indoors', round(net.length))); continue
    # Other roads stay what they are.
    cars = unary_union([LineString(p).buffer(max(3, q.get('w', 6) / 2) + 1) for q, p in R.values() if q['id'] not in ids and not q.get('br') and not q.get('tn') and q['k'] not in ('footway', 'path', 'steps', 'cycleway', 'pedestrian', 'corridor')] or [Point(0, 0)])
    faces = [f for f in polygonize(net) if f.area < 14000 and f.intersection(built).area < .35 * f.area]
    if not faces and outside.length < 160: report.append((name, 'no yard', round(net.length))); continue
    yard = unary_union(faces + [net.buffer(HW, cap_style=2, join_style=1)]).difference(built.buffer(1.6, join_style=2))
    # Pavements along the buildings that face a way, with room for a bus to stand where there is some.
    plat, stand, roof, bars, edge = [], [], [], [], []
    for q, s in solid:
        if s.distance(net) > 18 or s.area < 60: continue
        c = list(s.simplify(.6).exterior.coords); ccw = Polygon(c).exterior.is_ccw
        for a, b in zip(c, c[1:]):
            l = math.dist(a, b)
            if l < 13: continue
            u = ((b[0] - a[0]) / l, (b[1] - a[1]) / l); n = (u[1], -u[0]) if ccw else (-u[1], u[0]); run = []; done = []
            for k in range(int(l // 2) + 1):
                p = Point(a[0] + u[0] * k * 2, a[1] + u[1] * k * 2); ray = LineString([(p.x + n[0] * .6, p.y + n[1] * .6), (p.x + n[0] * 17, p.y + n[1] * 17)]); hit = ray.intersection(net); d = p.distance(hit) if not hit.is_empty else 99
                if d < 17 and d > 5.2 and not LineString([ray.coords[0], (p.x + n[0] * d, p.y + n[1] * d)]).intersects(built): run.append((k * 2, d))
                else: done.append(run); run = []
            for run in done + [run]:
                if len(run) < 7: continue
                near = min(d for _, d in run); room = near > 9.6; deep = min(near - HW - (3 if room else 0), 7); s0, s1 = run[0][0], run[-1][0]; at = lambda s, o: (a[0] + u[0] * s + n[0] * o, a[1] + u[1] * s + n[1] * o)
                plat.append(Polygon([at(s0, -.1), at(s1, -.1), at(s1, deep), at(s0, deep)])); edge.append(LineString([at(s0, .2), at(s0, deep), at(s1, deep), at(s1, .2)]))
                if deep > 2.9: roof.append(Polygon([at(s0 + 1, deep - 2.9), at(s1 - 1, deep - 2.9), at(s1 - 1, deep - .5), at(s0 + 1, deep - .5)]))
                s = s0 + 1
                while s + 14 <= s1 + 1:
                    if deep > 1.4: bars.append(LineString([at(s + 2.2, deep - .45), at(min(s + 13.6, s1), deep - .45)]))
                    if room: stand.append((*at(s + 7, deep + 1.6), math.atan2(u[0], -u[1])))
                    s += 14.6
    pave = unary_union(plat) if plat else Point(0, 0); yard = yard.union(unary_union([p.buffer(3.4, join_style=2) for p in plat] or [Point(0, 0)]).intersection(unary_union(faces + [net.buffer(9)]))).difference(built.buffer(.2)).difference(pave).buffer(-1).buffer(1)
    # Buses drive on the left: turn a standing one to face the way beside it.
    def along(x, z, h):
        w = min(g, key=lambda w: w[1].distance(Point(x, z))); d = w[1].project(Point(x, z)); p, q = w[1].interpolate(max(0, d - 1)), w[1].interpolate(d + 1); f = math.atan2(q.x - p.x, -(q.y - p.y))
        if not w[2] and (x - p.x) * math.cos(f) + (z - p.y) * math.sin(f) > 0: f += math.pi
        return h if math.cos(h - f) > 0 else h + math.pi
    stand = [(x, z, along(x, z, h)) for x, z, h in stand if yard.buffer(.6).contains(bay(x, z, h, 12, 2.5)) and not cars.intersects(bay(x, z, h, 12, 2))]
    lines = [LineString(p) for q, p in L.values()]; known = [l for l in lines if any(f.buffer(-2.5).contains(l) for f in faces)]
    drawn_ = surveyed(known) if sum(l.length for l in known) > 60 else None
    isles = unary_union([q for q in polygonize(unary_union([LineString(p) for _, p in K.values()] or [LineString([(0, 0), (0, 1)])])) if q.area < 2500 and any(f.area > 2 * q.area and f.contains(q.representative_point()) for f in faces)] or [Point(0, 0)])
    kerbs = unary_union([LineString(p) for _, p in K.values()] or [Point(0, 0)])
    if drawn_ is not None: bays = [b for b in drawn_ if not built.intersects(bay(*b, 12, 2.5))]
    if drawn_ is None or len(bays) < 4:
        drawn_ = None
        taken = unary_union([bay(*s, 13, 3) for s in stand] or [Point(0, 0)]).buffer(1); bays = []
        for f in faces: bays += rows(f.buffer(-HW - .3, join_style=2).difference(pave.buffer(5)).difference(built.buffer(4)).difference(cars).difference(kerbs.buffer(.5)).difference(isles).difference(unary_union(lines or [Point(0, 0)]).buffer(.4)).difference(taken), f)
    for y in parts(yard, 'Polygon'):
        put(Polygon(y.exterior).simplify(.15), 'yard')
        rim = y.exterior.difference(cars.buffer(1.5)).difference(kerbs.buffer(5)).difference(pave.buffer(.3)).simplify(.15)
        for l in parts(linemerge(rim) if rim.geom_type == 'MultiLineString' else rim, 'LineString'):
            if l.length > 3: put(l, 'kerb')
    for e in edge: put(e, 'kerb')
    for r in roof: put(r, 'link')
    for r in bars: put(r, 'rail')
    if drawn_ is None:
        for b in bays: c = list(bay(*b).exterior.coords); put(LineString(c[1:3]), 'lane', 'X'); put(LineString([c[3], c[4]]), 'lane', 'X')
    for s in stand: put(LineString(list(bay(*s, 13, 2.9).exterior.coords)), 'lane', 'N')
    n = 0; placed = []
    for k, (x, z, h) in enumerate([*bays, *stand]):
        v = hashed(x, z)
        if v > (.72 if k < len(bays) else .62) or any(bay(x, z, h, 12, 2.5).intersects(o) for o in placed): continue
        placed.append(bay(x, z, h, 12, 2.5))
        n += 1; i, j = int(x // 512), int(z // 512); out[f'{i}_{j}']['bus'] += [round((x - i * 512) * 10), round((z - j * 512) * 10), round(math.degrees(h)) % 360, int(v * 997 % 1 < .5)]
    for w in g:
        x0, z0, x1, z1 = w[1].bounds
        for i in range(int(x0 // 512), int(x1 // 512) + 1):
            for j in range(int(z0 // 512), int(z1 // 512) + 1):
                if any(q['id'] == w[0] for q in tile(i, j).get('r', [])): out[f'{i}_{j}']['ways'].append(w[0])
    c = net.centroid; report.append((name, f'{len(faces)} faces, {len(bays)} bays{" from the survey" if drawn_ is not None else ""}, {len(stand)} stands, {n} buses, {len(roof)} shelters, yard {yard.area:.0f} m2, {1.285 - c.y / 110574.6:.5f},{103.856 + c.x / 111291.6:.5f}')); plans.append((name, net, yard, bays, stand, roof, bars, built, K, L, c))
for r in sorted(report, key=lambda r: str(r)): print(*r)
rows_ = ',\n'.join(json.dumps(k) + ':' + json.dumps({a: b for a, b in v.items() if b}, separators=(',', ':')) for k, v in sorted(out.items()))
(ROOT / 'src/island/yards.ts').write_text('/* Made by scripts/street/yards.py from OpenStreetMap: bus interchanges and terminals in the open air, by tile. Same units as the tile files. */\n'
    'export interface Yard{/** Ways only buses use. */ ways?:string[];yard?:number[][];kerb?:number[][];lane?:(string|number)[][];link?:number[][];rail?:number[][];/** Standing buses: x, z, heading, and 1 for a double-decker. */ bus?:number[]}\n'
    f'export const YARDS:Record<string,Yard>={{\n{rows_}}};\n')
if len(sys.argv) > 1:
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    n = math.ceil(math.sqrt(len(plans))); fig, ax = plt.subplots(n, n, figsize=(6 * n, 6 * n))
    for A, (name, net, yard, bays, stand, roof, bars, built, K, L, c) in zip(ax.flat, plans):
        for y in parts(yard, 'Polygon'): A.fill(*y.exterior.xy, color='#cde')
        for s in parts(built, 'Polygon'): A.fill(*s.exterior.xy, color='#bbb')
        for _, p in K.values(): A.plot(*zip(*p), 'k', lw=.6)
        for _, p in L.values(): A.plot(*zip(*p), color='orange', lw=.6)
        for l in parts(net, 'LineString'): A.plot(*l.xy, 'b', lw=1)
        for b in bays: A.plot(*bay(*b).exterior.xy, 'g', lw=1)
        for b in stand: A.plot(*bay(*b, 12, 2.5).exterior.xy, 'r', lw=1)
        for r in roof: A.fill(*r.exterior.xy, color='m', alpha=.4)
        for r in bars: A.plot(*r.xy, 'k', lw=2)
        A.set_xlim(c.x - 95, c.x + 95); A.set_ylim(c.y + 95, c.y - 95); A.set_aspect('equal'); A.set_title(name)
    plt.tight_layout(); plt.savefig(sys.argv[1], dpi=50)
