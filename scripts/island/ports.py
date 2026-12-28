"""Container terminals laid out the way they work, for plots.py. TYPICAL, not surveyed, inside a real frame: the port outlines, wharf lines,
yard lanes and buildings are the map's. Each cell between lanes is packed with rows six boxes wide on the pitch of a rubber-tyred gantry
(15.6 m of boxes and its truck lane, 24.7 m), in whichever direction holds most. 60 m behind a wharf stays free for the quay cranes.
Berths with room get a ship and cranes over her. Where the wharf really is comes from the drawn land, so walls and water meet."""
import glob, random
from shapely.geometry import LineString, Point, box as sbox
from shapely.ops import unary_union
from common import *
BAY, PITCH = 12.6, 19                                                                  # metres; steps of 1.3 m
axis = lambda d: np.array([math.sin(math.radians(d)), -math.cos(math.radians(d))])
head = lambda u: math.degrees(math.atan2(u[0], -u[1])) % 360
side = lambda u: np.array([-u[1], u[0]])                                               # to starboard of a heading
dm = lambda *v: [round(float(q) * 10) for q in v]
def rect(x, z, u, wd, l):
    n = side(u); return Polygon([(x + u[0] * i * l / 2 + n[0] * j * wd / 2, z + u[1] * i * l / 2 + n[1] * j * wd / 2) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
def tiles(x0, z0, x1, z1):
    land, blds = [], []
    for f in glob.glob(str(OUT / 't/*.gz')):
        i, j = map(int, Path(f).stem.split('_')); ox, oz = i * TILE, j * TILE
        if not (x0 - TILE < ox < x1 and z0 - TILE < oz < z1): continue
        d = json.loads(gzip.open(f).read()); l = d['land']; R = lambda p: [(ox + p[k] / 10, oz + p[k + 1] / 10) for k in range(0, len(p), 2)]
        if l == 1: land.append(sbox(ox, oz, ox + TILE, oz + TILE))
        elif l: land += [Polygon(R(a['p']), [R(h) for h in a.get('H', [])]).buffer(.05) for a in l]
        blds += [Polygon(R(b['p'])).buffer(0) for b in d.get('b', []) if not b['id'].startswith('x')]
    return unary_union(land), blds
def wharves(zone, land, least=200):
    """Straight edges of the outline with water beyond: start, heading (water to starboard) and length."""
    out = []; e = np.array(zone.simplify(12).exterior.coords)
    for a, b in zip(e[:-1], e[1:]):
        l = math.dist(a, b)
        if l < least: continue
        u = (b - a) / l
        for v, o in ((u, a), (-u, b)):
            n = side(v)
            if np.mean([not land.contains(Point(*(o + v * s + n * 60))) for s in np.linspace(20, l - 20, 14)]) < .85: continue
            m = []
            for s in np.arange(8, l - 8, 8):
                g = LineString([o + v * s - n * 40, o + v * s + n * 58]).intersection(land); m.append(max((float((np.array(p) - o) @ n) for q in polys_or_lines(g) for p in q.coords), default=0))
            if np.median(m) >= 20 and np.median(m) - np.percentile(m, 10) < 6: break                 # sheds stand between this edge and the water
            off = float(np.percentile(m, 88) if np.percentile(m, 88) - np.median(m) < 8 else np.median(m)); at = np.arange(4, l, 8.); wet = np.r_[False, [not land.contains(Point(*(o + v * s + n * (off + 30)))) for s in at], False]
            d = np.flatnonzero(np.diff(wet.astype(int))); a0, a1 = max(zip(d[::2], d[1::2]), key=lambda q: q[1] - q[0])        # the stretch with water in front
            s0, s1 = (0 if a0 == 0 else a0 * 8.), (l if a1 == len(at) else a1 * 8.)
            if s1 - s0 >= least: out.append((o + v * s0 + n * off, v, s1 - s0))
            break
    return out
polys_or_lines = lambda g: [g] if g.geom_type == 'LineString' and not g.is_empty else [q for q in getattr(g, 'geoms', []) if q.geom_type == 'LineString']
def pack(cell, us):
    """Rows for one cell: the direction, pattern and phase that hold most bays. A row is x, z, heading and its number of bays. Either every row has
    its truck lane beside it, or, where the lanes are roads of the map about 41 m apart, two rows stand back to back and use those."""
    best = (0, [])
    for u in us:
        n = side(u); P = np.array(cell.exterior.coords); s0, s1, t0, t1 = (P @ u).min(), (P @ u).max(), (P @ n).min(), (P @ n).max()
        S, T = np.arange(s0, s1, 2.1), np.arange(t0, t1, 1.3)
        if len(T) < 12 or len(S) < 18: continue
        ss, tt = np.meshgrid(S, T); ok = shapely.contains_xy(cell, ss * u[0] + tt * n[0], ss * u[1] + tt * n[1])
        for step, pairs, phases in ((PITCH, ((0, 1),), range(PITCH)), (42, ((0, -1), (14, 1)), range(0, max(1, min(42, len(T) - 26)), 1))):
            for ph in phases:
                rows, tot = [], 0
                for r0 in range(ph, len(T) - 12, step):
                    for off, w_ in pairs:
                        r = r0 + off
                        if r + 13 > len(T): continue
                        f = np.r_[False, ok[r:r + 13].all(0), False]; d = np.flatnonzero(np.diff(f.astype(int)))
                        for a, b in zip(d[::2], d[1::2]):
                            k = int(b - a) // 6
                            if k < 3: continue
                            parts = max(1, math.ceil(k / 24)); k -= (parts - 1) * 2; at = S[a] + ((b - a) * 2.1 - (k + (parts - 1) * 2) * BAY) / 2
                            for q in range(parts):
                                m = k // parts + (q < k % parts); c = at + m * BAY / 2; t = T[r] + 7.8; rows.append((*(u * c + n * t), head(u * w_), m)); at += (m + 2) * BAY; tot += m
                if rows and tot / len(rows) < 7: tot *= .7                                  # short rows across the lanes only where nothing else goes
                if tot > best[0]: best = (tot, rows)
    return best[1]
# name: outline (None: the yards of the data), paint of the quay cranes, of the yard cranes, tiers, share of berths taken
TANJONG = Polygon([(-1480, 1560), (-1120, 1390), (-900, 1420), (-690, 1392), (-484, 1350), (-484, 2368), (-590, 2436), (-412, 2620), (-532, 2692), (-1124, 1994), (-1130, 1890)])
PASIR = Polygon([(-8330, 565), (-7740, 1372), (-6900, 1475), (-6960, 1310), (-7190, 1165), (-7650, 905), (-8110, 655)])      # paved with lanes on the map, missing from the yards
PORTS = {'keppel': dict(box=(-3600, 1350, -1000, 2620), cut=TANJONG, quay=(3, 2), yard=(3,), tiers=(5, 5, 4, 4, 3), full=.8),
         'brani': dict(box=(-3560, 2320, -1480, 3220), quay=(3,), yard=(2,), tiers=(5, 4, 4, 3), full=1),
         'tanjong': dict(poly=TANJONG, quay=(2, 3), yard=(2, 3), tiers=(5, 5, 4, 4, 3), full=.8),
         'pasir north': dict(box=(-11800, -900, -7700, 1900), quay=(1,), yard=(1,), tiers=(5, 5, 4, 4, 3), full=.8),
         'pasir south': dict(box=(-8650, 1350, -6700, 3350), quay=(1,), yard=(1,), tiers=(5, 5, 4, 4, 3), full=.8, more=PASIR),
         'tuas north': dict(box=(-26900, 3400, -23500, 4450), quay=(0,), yard=(0,), tiers=(5, 5, 5, 4, 4), full=.8, along=1, use=.9),
         'tuas south': dict(box=(-26900, 5150, -24800, 6200), quay=(0,), yard=(0,), tiers=(5, 4, 4, 3, 2), full=.6, along=1, use=.72)}
def lay(w, take_out, typ, roads, kinds):
    roads = [r.buffer(-2.2) if k == 'service' else r for r, k in zip(roads, kinds)]
    rnd = random.Random(20261224); RT = shapely.STRtree(roads); Y = [z.buffer(-.6, join_style=2) for z in polys(unary_union([Polygon(list(zip(y[::2], y[1::2]))).buffer(.6, join_style=2) for y in w['yards']]))]
    zones = {}; land, blds = [], []
    for b in ((-3700, 1100, -300, 3400), (-12100, -1200, -6500, 3650), (-27200, 3100, -23200, 6500)): l_, b_ = tiles(*b); land.append(l_); blds += b_
    land = unary_union(land); BT = shapely.STRtree(blds)
    for k, p in PORTS.items():
        if 'poly' in p: zones[k] = max(polys(p['poly'].intersection(land.buffer(-1))), key=lambda q: q.area); continue
        b = sbox(*p['box']); g = max((q for y in Y for q in polys(y.intersection(b))), key=lambda q: q.area)
        if 'more' in p: g = max(polys(unary_union([g.buffer(.5), p['more'].intersection(land.buffer(-1)).difference(unary_union(list(zones.values())).buffer(1))])), key=lambda q: q.area)
        if 'cut' in p: g = max(polys(g.difference(p['cut'].buffer(2))), key=lambda q: q.area)
        zones[k] = g
    all_ = unary_union(list(zones.values())).buffer(30); shapely.prepare(all_); mine = lambda v: all_.contains(Point(v[1] / 10, v[2] / 10))
    for kind, test in (('stacks', mine), ('cranes', lambda v: v[0] in (0, 3) and mine(v)), ('masts', lambda v: v[3] == 0 and all_.contains(Point(v[0], v[1]))), ('yards', lambda y: all_.contains(Polygon(list(zip(y[::2], y[1::2]))).centroid))):
        old = [v for v in w[kind] if test(v)]; cut = take_out(kind, test); typ[kind] = [len(w[kind]), cut]
        if kind == 'cranes': cranes = [v for v in old if v[0] == 0]
    typ['ships'] = [len(w['ships']), []]; w['rows'], w['quays'], w['boxes'] = [], [], []; SHIP = {0: (350, 48), 1: (172, 27)}; seen = [rect(s[1] / 10, s[2] / 10, axis(s[3] / 10), 50, 350 * s[4] / 100 if s[0] == 0 else 180) for s in w['ships'] if all_.dwithin(Point(s[1] / 10, s[2] / 10), 600)]
    n = {}
    def count(k, v=1): n[k] = n.get(k, 0) + v
    for port, (name, zone) in enumerate(zones.items()):
        p = PORTS[name]; Q = wharves(zone, land); keep = []
        for i in range(math.floor(zone.bounds[0] / TILE), math.floor(zone.bounds[2] / TILE) + 1):       # paving, cut at tile edges as working.py does
            for j in range(math.floor(zone.bounds[1] / TILE), math.floor(zone.bounds[3] / TILE) + 1):
                w['yards'] += [[round(v) for c in np.array(q.simplify(1).exterior.coords)[:-1] for v in c] for q in polys(zone.intersection(sbox(i * TILE, j * TILE, (i + 1) * TILE, (j + 1) * TILE))) if q.area > 60]
        for o, u, l in Q:
            s_ = side(u); keep.append(rect(*(o + u * l / 2 - s_ * 24), u, 76, l + 20)); w['quays'].append([*dm(*o), round(head(u) * 10), round(l * 10), port])
            # berths: ships that lie there already, then more where one fits; cranes over each, the rest parked with the boom up
            here = sorted(float((np.array([c[1], c[2]]) / 10 - o) @ u) for c in cranes if abs(float((np.array([c[1], c[2]]) / 10 - o) @ s_) + 19) < 30 and -10 < (np.array([c[1], c[2]]) / 10 - o) @ u < l + 10); used = []
            for c in w['ships']:
                r = np.array([c[1], c[2]]) / 10 - o; L_ = (350 if c[0] == 0 else 172 if c[0] == 1 else 0) * c[4] / 100
                if L_ and 0 < r @ s_ < 60 and -40 < r @ u < l + 40: used.append((float(r @ u), L_))
            at = 24.
            while at < l - 120:
                c = 0 if l - at > 380 and rnd.random() < .55 else 1; k = rnd.uniform(.86, 1.08); L_, b = SHIP[c][0] * k, SHIP[c][1] * k ** .8
                if at + L_ > l - 8: c, k = 1, rnd.uniform(.72, .95); L_, b = 172 * k, 27 * k ** .8
                if at + L_ > l - 4: break
                m = at + L_ / 2
                hit = [q for q in used if abs(q[0] - m) < (q[1] + L_) / 2 + 16]
                if hit: at = max(q[0] + q[1] / 2 for q in hit) + 20; continue
                if rnd.random() < p['full']:
                    for off in (2.5, 5, 8, 12):
                        x, z = o + u * m + s_ * (b / 2 + off); R_ = rect(x, z, u, b + 1, L_ + 8)
                        if land.intersects(R_) or any(R_.intersects(q) for q in seen): continue
                        d = head(u if rnd.random() < .5 else -u); w['ships'].append([c, *dm(x, z), round(d * 10) % 3600, round(k * 100), rnd.randrange(1000), 1]); seen.append(R_); used.append((m, L_)); count('ships at city berths'); break
                at += L_ + rnd.uniform(18, 36)
            spots = []
            for m, L_ in used:
                q = 4 if L_ > 250 else 2; spots += [(m + L_ * (-.33 + .62 * e / (q - 1)) + rnd.uniform(-5, 5), 0) for e in range(q)]
            for s in [*here, *np.arange(50, l - 30, 95)]:
                if all(abs(s - t) > 34 for t, _ in spots) and not any(abs(s - m) < L_ * .4 for m, L_ in used): spots.append((float(s), 1))
            for s, up in sorted(spots):
                if 12 < s < l - 12: w['cranes'].append([0, *dm(*(o + u * s - s_ * 19)), round(head(s_) * 10) % 3600, p['quay'][round(s / 160) % len(p['quay'])], up]); count('quay cranes at city berths')
        R = [roads[i] for i in RT.query(zone, 'intersects')]; H = [blds[i].buffer(7) for i in BT.query(zone, 'intersects')]
        free = zone.buffer(-5).difference(unary_union([*R, *H, *keep])).buffer(-.8).buffer(.8); rows = []
        for cell in polys(free):
            if cell.area < 900: continue
            e = np.array(cell.simplify(4).exterior.coords); d = sorted(zip(e[:-1], e[1:]), key=lambda q: -math.dist(*q))[:3]; us = [(b - a) / math.dist(a, b) for a, b in d]; us = us[:1] if 'along' in p else [*us, side(us[0])]
            rows += [r for r in pack(cell, us) if rnd.random() < p.get('use', 1)]; count('yard cells')
        boxes = [rect(x, z, axis(d), 17, m * BAY + 2) for x, z, d, m in rows]; count('container bays', sum(r[3] for r in rows))
        # the game stacks the boxes and sets the gantries from these; the last number is ten times the port plus the gantries' paint
        w['rows'] += [[*dm(x, z), round(d * 10) % 3600, m, port * 10 + p['yard'][round(abs(x) / 300) % len(p['yard'])]] for x, z, d, m in rows]
        T = shapely.STRtree(boxes); put = []                                                 # floodlight masts at the corners of the cells
        for cell in polys(free):
            if cell.area < 2500: continue
            for c in np.array(cell.minimum_rotated_rectangle.exterior.coords)[:4]:
                q = cell.exterior.interpolate(cell.exterior.project(Point(*c)))
                if all(math.dist((q.x, q.y), v) > 85 for v in put) and not len(T.query(q.buffer(1.5), 'intersects')): put.append((q.x, q.y)); w['masts'].append([round(q.x), round(q.y), 36, 0])
        count('floodlight masts', len(put)); print(name, 'wharves', [round(q[2]) for q in Q], 'rows', len(rows), 'bays', sum(r[3] for r in rows), 'masts', len(put), flush=True)
    for k, v in n.items(): w['est'][f'typical {k}'] = v
    # the goods sheds between Keppel Road and the yards: lorries at the doors, boxes and trailers left on the hardstanding round them
    out = []; busy = [*seen]; narrow = [r.buffer(-2.4) for r in roads]; core = all_.buffer(-28); near_ = [i for i, b in enumerate(blds) if b.area > 1400 and sbox(-3500, 1150, -1650, 1640).contains(b.centroid)]
    for i in near_:
        b = blds[i]; c = np.array(b.minimum_rotated_rectangle.exterior.coords)[:4]
        for e in range(4):
            p, q = c[e], c[(e + 1) % 4]; l = math.dist(p, q)
            if l < 36: continue
            u = (q - p) / l; v = np.array([u[1], -u[0]])
            if b.contains(Point(*((p + q) / 2 + v * 3))): v = -v
            for deep, turn, share in ((10.5, v, .42), (32, u, .5), (38, u, .3), (52, u, .4), (72, v, .3)):
                for s in np.arange(9, l - 9, 5.2 if turn is v else 15):
                    if rnd.random() > share: continue
                    at = p + u * s + v * deep; R_ = rect(*at, turn, 3.4 if turn is v else 5.6, 18.6 if turn is v else 13.4)
                    if not land.contains(R_) or any(R_.intersects(blds[j]) for j in BT.query(R_)) or any(R_.intersects(narrow[j]) for j in RT.query(R_)) or any(R_.intersects(k) for k in busy) or core.intersects(R_): continue
                    busy.append(R_)
                    if turn is v or rnd.random() < .3: out.append([*dm(*at), round(head(turn) * 10) % 3600])
                    else: w['boxes'].append([*dm(*at), round(head(turn) * 10) % 3600, rnd.choice((1, 1, 2, 2, 3)), rnd.randrange(1000)])
    print('goods sheds', len(near_), 'lorries', len(out), 'loose boxes', len(w['boxes'])); w['est']['typical loose boxes by sheds'] = len(w['boxes']); return out, all_
