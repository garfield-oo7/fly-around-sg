"""Shipyards at work, TYPICAL and not surveyed: vessels under repair along the quays, some two abreast, a jib crane every hundred metres or so,
and steel, hull blocks, boxes and staff cars in the open yard. The quay lines and what stands on the ground come from the tiles.
The yards round the basins of Tuas, Gul and Benoi get theirs from every straight edge of the drawn land with works behind and water before it.
Called by plots.py after ports.py. Each yard: quays (start, end, water to starboard; ships as (class, length %, abreast)), and the open ground."""
import random
from common import *
from ports import tiles
from shapely.geometry import LineString, Point
from shapely.ops import unary_union
SIZE = {6: (78, 14), 1: (172, 27), 2: (250, 44), 3: (144, 23), 4: (190, 32), 5: (199, 32), 7: (30, 10), 9: (84, 24), 11: (75, 17)}      # ships.ts
YARDS = dict(
    sembawang=dict(box=(-3950, -20600, -2050, -19000), quays=[
        ((-2410, -19873), (-3163, -20300), [(2, 92, 1), (11, 100, 2), (5, 100, 1), (9, 100, 2), (4, 98, 1)]),
        ((-3163, -20300), (-3500, -19720), [(3, 100, 2), (11, 95, 1), (1, 100, 1), (7, 100, 2)]),
        ((-2672, -19410), (-2410, -19873), [(4, 95, 1), (3, 96, 1)]),
        ((-3729, -19473), (-3572, -19758), [(3, 96, 0)])],                                    # 0: in the dock, on its centre line
        ground=[[(-3163, -20300), (-2410, -19873), (-2672, -19410), (-2790, -19440), (-3270, -19710), (-3440, -19660), (-3500, -19720)], [(-3560, -19955), (-3640, -19800), (-3780, -19560), (-3890, -19620), (-3700, -20000)]]))
SHAPE = {2: (5.4, 13.6), 3: (6, 13.5), 4: (6, 7.5), 5: (4.2, 9), 6: (2.6, 5.3), 7: (17, 15)}
BASINS = dict(gul=(-24700, -4300, -22300, -900), benoi=(-22300, -3300, -16600, -900))
def roads_in(x0, z0, x1, z1):
    out = []
    for f in (OUT / 't').glob('*.gz'):
        i, j = map(int, f.stem.split('_'))
        if x0 - TILE < i * TILE < x1 and z0 - TILE < j * TILE < z1:
            for q in json.loads(gzip.open(f).read()).get('r', []): out.append(LineString([(i * TILE + q['p'][k] / 10, j * TILE + q['p'][k + 1] / 10) for k in range(0, len(q['p']), 2)]).buffer(q['w'] / 2 + 2))
    return out
def block(o, u, l, wd): s = np.array([-u[1], u[0]]); return Polygon([o + u * a * l / 2 + s * b * wd / 2 for a, b in ((1, 1), (1, -1), (-1, -1), (-1, 1))])
def basins(w, n, dm, hd):
    for name, bx in BASINS.items():
        r = random.Random(name); land, blds = tiles(*bx); roads = roads_in(*bx); T = shapely.STRtree(blds); frame = shapely.box(*bx); wall = land.buffer(1.5); piers = unary_union([v.difference(land) for v in roads if not land.contains(v)] or [Polygon()])
        ships = [block(np.array(v[1:3]) / 10, np.array([math.sin(math.radians(v[3] / 10)), -math.cos(math.radians(v[3] / 10))]), 200, 40) for v in w['ships'] if bx[0] < v[1] / 10 < bx[2] and bx[1] < v[2] / 10 < bx[3]]; water = unary_union([wall, piers.buffer(6), *[v.buffer(25) for v in ships]])
        for g in polys(land):
            e = np.array(g.simplify(9).exterior.coords)[::-1]
            if Polygon(e).exterior.is_ccw: e = e[::-1]
            for a, b in zip(e[:-1], e[1:]):
                l = math.dist(a, b)
                if l < 70: continue
                u = (b - a) / l; s = np.array([-u[1], u[0]])
                if land.contains(Point((a + b) / 2 + s * 6)): u, s, a, b = -u, -s, b, a                # water to starboard
                at = r.uniform(4, 30)
                while at < l - 30:
                    c, p = r.choice(((3, 100), (3, 90), (11, 100), (11, 90), (6, 100), (6, 95), (9, 100), (7, 100), (4, 90), (1, 90))); L, B = SIZE[c][0] * p / 100, SIZE[c][1]; o = a + u * (at + L / 2) + s * (2.5 + B / 2); q = block(o, u, L + 6, B + 1)
                    works = len(T.query(Point(o - s * (B / 2 + 45)).buffer(45))) > 0
                    if at + L > l + 12 or not works or not frame.contains(q) or q.intersects(water) or r.random() < .22: at += 24; continue
                    w['ships'].append([c, *dm(*o), (hd(u) + (1800 if r.random() < .5 else 0)) % 3600, p, r.randrange(1000), 1]); n['ships'] += 1; water = unary_union([water, q.buffer(4)]); t = a + u * (at + L * r.uniform(.3, .7)) - s * 12; at += L + r.uniform(8, 40)
                    if L > 60 and r.random() < .75 and land.contains(Point(t).buffer(8)) and not len(T.query(Point(t).buffer(9), 'intersects')): w['cranes'].append([1, *dm(*t), (hd(s) + r.randrange(-600, 600)) % 3600, r.randrange(5), 0]); n['cranes'] += 1
def lay(w):
    goods = []; n = dict(ships=0, cranes=0); dm = lambda *v: [round(c * 10) for c in v]; hd = lambda u: round(math.degrees(math.atan2(u[0], -u[1])) % 360 * 10) % 3600
    basins(w, n, dm, hd)
    for name, y in YARDS.items():
        r = random.Random(name); land, blds = tiles(*y['box']); taken = []; roads = roads_in(*y['box'])
        for a, b, ships in y['quays']:
            a, b = np.array(a, float), np.array(b, float); l = math.dist(a, b); u = (b - a) / l; s = np.array([-u[1], u[0]]); room = l - sum(SIZE[c][0] * p / 100 for c, p, _ in ships); gap = room / (len(ships) + 1); at = gap
            for c, p, k in ships:
                L, B = SIZE[c]; L = L * p / 100; mid = a + u * (at + L / 2); off = 2.5 + B / 2; at += L + gap
                for e in range(max(1, k)):
                    o = mid + s * (off + e * (B + 1.5)) if k else mid; w['ships'].append([c, *dm(*o), (hd(u) + (1800 if r.random() < .4 else 0)) % 3600, p, r.randrange(1000), 1]); n['ships'] += 1
            m = max(1, round(l / 105))
            for e in range(m):
                q = a + u * l * (e + .5) / m - s * (13 if ships[0][2] else 30); g = Point(q).buffer(9)
                if any(g.intersects(v) for v in blds): continue
                w['cranes'].append([1, *dm(*q), (hd(s) + r.randrange(-500, 500)) % 3600, r.randrange(5), 0]); taken.append(Point(q).buffer(16)); n['cranes'] += 1
        ground = unary_union([Polygon(g).buffer(0) for g in y['ground']]).intersection(land.buffer(-22)); no = unary_union([v.buffer(3.5) for v in blds] + roads + taken); free = ground.difference(no)
        a, b = np.array(y['quays'][0][0], float), np.array(y['quays'][0][1], float); u = (b - a) / math.dist(a, b); s = np.array([-u[1], u[0]]); put = []
        for i in range(-60, 60):
            for j in range(-60, 60):
                c = a + u * i * 27 + s * j * 25 + np.array([r.uniform(-4, 4), r.uniform(-4, 4)])
                if not free.contains(Point(c)) or r.random() < .16: continue
                kind = r.choice((7, 7, 7, 7, 3, 3, 3, 2, 4, 5, 6)); turn = r.random() < .5; ax = u if turn else s; wd, dp = SHAPE[kind]
                for rows, cols in {7: ((1, 2), (1, 1)), 6: ((2, 9), (1, 9), (1, 5))}.get(kind, ((2, 3), (1, 4), (1, 2), (1, 1))):
                    nn = np.array([-ax[1], ax[0]]); q = Polygon([c + ax * p * rows * dp / 2 + nn * v * cols * wd / 2 for p, v in ((1, 1), (1, -1), (-1, -1), (-1, 1))])
                    if free.contains(q) and not any(q.intersects(t) for t in put): put.append(q.buffer(2.5)); goods.append([*dm(*c), hd(ax), kind, rows, cols]); break
    w['est'].update({'typical ships under repair in yards': n['ships'], 'typical yard jib cranes': n['cranes'], 'typical groups of goods in shipyards': len(goods)}); print('shipyards', n, 'goods', len(goods), flush=True)
    return goods
