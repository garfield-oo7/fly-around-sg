"""Ships, ports, tanks, masts and airfields from the OpenStreetMap extract -> public/island/working.bin (gzip JSON).
Run after tiles.py. Reads the published tiles for land, buildings, roads and tank heights, so nothing here can stand in a building or a ship on land.
What the map does not hold is estimated and counted under `est`. Layout of each list: see `Data` in src/island/working/data.ts."""
import glob, math, random, sys, time
import re as re_
from PIL import Image, ImageDraw
import osmium
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from common import *
T0 = time.time(); log = lambda *a: print(f'{time.time()-T0:5.1f}s', *a, flush=True)
X0, Z0, NX, NZ, C = -28672, -21504, 13824, 9088, 4
KEYS = ('man_made', 'aeroway', 'power', 'seamark:type')
def extract():
    c = BUILD / 'working-osm.pkl'
    if c.exists(): return pickle.loads(c.read_bytes())
    S, W, N, E = BBOX; nodes, ways = [], []
    for o in osmium.FileProcessor(str(raw('msb.osm.pbf'))).with_locations('sparse_mem_array').with_filter(osmium.filter.EmptyTagFilter()):
        t = o.tags
        if o.is_relation() or not (any(k in t for k in KEYS) or t.get('route') == 'ferry' or t.get('industrial') == 'port' or t.get('building') in ('storage_tank', 'silo') or 'port' in (t.get('industrial') or '')): continue
        if o.is_node():
            if S <= o.location.lat <= N and W <= o.location.lon <= E: nodes.append((o.id, dict(t), *map(float, to_xz(o.location.lat, o.location.lon))))
        else:
            g = np.array([(n.location.lat, n.location.lon) for n in o.nodes if n.location.valid()])
            if len(g) and ((g[:, 0] > S) & (g[:, 0] < N) & (g[:, 1] > W) & (g[:, 1] < E)).any(): ways.append((o.id, dict(t), np.c_[to_xz(g[:, 0], g[:, 1])]))
    c.write_bytes(pickle.dumps((nodes, ways))); return nodes, ways
nodes, ways = extract(); log('map objects', len(nodes), len(ways))

# ---- what is already there: land 1, pier 2; building 1, service road 2, green or water 3, road 4
have, height, terminals = set(), {}, []
land, busy = Image.new('L', (NX, NZ)), Image.new('L', (NX, NZ)); dl, db = ImageDraw.Draw(land), ImageDraw.Draw(busy)
def ring(p, ox=0, oz=0): return [((ox + p[k] / 10 - X0) / C, (oz + p[k + 1] / 10 - Z0) / C) for k in range(0, len(p), 2)]
tiles = [(tuple(map(int, Path(f).stem.split('_'))), json.loads(gzip.open(f).read())) for f in glob.glob(str(OUT / 't/*.gz'))]
for (i, j), d in tiles:
    have.add((i, j)); at = ((i * TILE - X0) // C, (j * TILE - Z0) // C); l = d['land']
    if l == 1: dl.rectangle([at, (at[0] + 127, at[1] + 127)], 1)
    elif l:
        t = Image.new('L', (128, 128)); q = ImageDraw.Draw(t)
        for a in l:
            q.polygon([(a['p'][k] / 40, a['p'][k + 1] / 40) for k in range(0, len(a['p']), 2)], 1)
            for h in a.get('H', []): q.polygon([(h[k] / 40, h[k + 1] / 40) for k in range(0, len(h), 2)], 0)
        land.paste(t, at)
for (i, j), d in tiles:
    o = (i * TILE, j * TILE)
    for a in d.get('a', []):
        if a['k'] in ('pier', 'breakwater', 'groyne'): dl.polygon(ring(a['p'], *o), 2)
        elif a['k'] in ('water', 'wood', 'scrub', 'park', 'pool', 'mangrove'): db.polygon(ring(a['p'], *o), 3)
    for r in d.get('r', []):
        if not r.get('tn'): db.line(ring(r['p'], *o), 2 if r['k'] == 'service' else 4, max(1, round(r['w'] / C)))
    for b in d.get('b', []): db.polygon(ring(b['p'], *o), 1); height[b['id']] = b['h']
for i, t, g in ways:
    if t.get('man_made') == 'pier' and len(g) > 1: dl.line([((x - X0) / C, (z - Z0) / C) for x, z in g], 2, 2)
L, B = np.array(land), np.array(busy); O = np.zeros_like(L); log('ground', len(tiles), 'tiles')
def cell(x, z): return np.clip(((np.asarray(x) - X0) / C).astype(int), 0, NX - 1), np.clip(((np.asarray(z) - Z0) / C).astype(int), 0, NZ - 1)
def look(A, x, z): i, j = cell(x, z); return A[j, i]
tile = lambda x, z: (math.floor(x / TILE), math.floor(z / TILE)) in have
ours = lambda x, z: tile(x, z) and look(L, x, z) > 0
def block(x, z, ax, az, w, l, step=3.):
    """Points of a rectangle, `l` along the axis (ax, az) and `w` across."""
    u, v = np.meshgrid(np.arange(-l / 2, l / 2 + step, step), np.arange(-w / 2, w / 2 + step, step))
    return (x + u * ax - v * az).ravel(), (z + u * az + v * ax).ravel()
axis = lambda deg: (math.sin(math.radians(deg)), -math.cos(math.radians(deg)))
head = lambda ax, az: math.degrees(math.atan2(ax, -az)) % 360
rnd = random.Random(20261223); est = {}
def count(k, n=1): est[k] = est.get(k, 0) + n

# ---- ships: class -> usual length and beam, metres
SHIP = {'box': (350, 48), 'feeder': (172, 27), 'tanker': (250, 44), 'product': (144, 23), 'bulk': (190, 32), 'car': (199, 32), 'bunker': (78, 14), 'tug': (30, 10), 'ferry': (42, 9), 'barge': (84, 24), 'cruise': (330, 40), 'osv': (75, 17)}
CLS = list(SHIP); ships = []; TIDE = 248          # every bow at anchor looks into the same stream, down the strait
def berth(cls, x, z, deg, k=1., state=0, gap=9, clear=0):
    """Puts a ship down if all of it floats clear of land, piers and other ships."""
    l, b = SHIP[cls][0] * k, SHIP[cls][1] * k ** .8; a = axis(deg); px, pz = block(x, z, *a, b + gap, l + gap)
    if look(L, px, pz).any() or look(O, px, pz).any(): return False
    if clear:
        cx, cz = block(x, z, *a, b + clear, l + clear, 12)
        if look(L, cx, cz).any() or look(O, cx, cz).any(): return False
    i, j = cell(px, pz); O[j, i] = 1; ships.append([CLS.index(cls), round(x * 10), round(z * 10), round(deg * 10) % 3600, round(k * 100), rnd.randrange(1000), state]); return True

# Under way: the charted lanes joined end to end, and the mapped ferry routes.
WEST = [(29500, 700), (22012, 1842), (14440, 3107), (6955, 6095), (4649, 7191), (1565, 8782), (-2002, 10470), (-4206, 11307), (-7056, 12447), (-13331, 16913), (-20860, 21500)]
EAST = [(-22495, 27115), (-15696, 22780), (-9898, 16882), (-5535, 13613), (-3657, 12634), (-1474, 11823), (2207, 10140), (5134, 8349), (12665, 5418), (22198, 4404), (29500, 3900)]
HARBOUR = [(-10541, 3150), (-10296, 4753), (-7868, 5077), (-7241, 6039), (-5444, 7940), (-4045, 9227), (-1966, 9478), (61, 8671), (1248, 8032)]
routes = [WEST, EAST, HARBOUR]; lanes = [LineString(r) for r in routes]
for i, t, g in sorted(ways, key=lambda w: w[0]):
    if t.get('route') != 'ferry' or len(g) < 3: continue
    l = LineString(g).simplify(12); inside = [bool(p[1] > 1500 and -30000 < p[0] < 28000) for p in l.coords]
    if 3500 < l.length < 60000 and all(inside) and len(routes) < 10: routes.append([(round(x), round(z)) for x, z in l.coords])
movers = []
def under_way(r, cls, n, kn):
    for k in range(n): movers.append([CLS.index(cls[k % len(cls)]), r, round((k + rnd.uniform(.15, .85)) / n * 1000), round(kn * (0.9 + .2 * rnd.random()) * 5.144), round(100 * rnd.uniform(.85, 1.1)), rnd.randrange(1000)])
under_way(0, ['box', 'tanker', 'bulk', 'feeder', 'car', 'product', 'box'], 9, 13); under_way(1, ['tanker', 'box', 'feeder', 'bulk', 'product', 'tanker', 'car'], 9, 13); under_way(2, ['bunker', 'tug', 'product'], 5, 7)
for r in range(3, len(routes)): under_way(r, ['ferry'], 1, 22)
count('ships under way', len(movers))

# Alongside: quays are the port outlines' long edges that touch deep water.
PORTS = {325897191: 'ppt', 868420646: 'ppt', 75483216: 'keppel', 428878457: 'brani', 1004233257: 'tuas', 564173176: 'jurong', 1386577251: 'jit', 745166870: 'sembawang'}
port = {i: Polygon(g).buffer(0) for i, t, g in ways if i in PORTS}
port[1] = Polygon([(-1480, 1560), (-1120, 1390), (-900, 1420), (-560, 1360), (-560, 2360), (-1120, 1990), (-1130, 1890)]).buffer(0); PORTS[1] = 'tanjong'
port[2] = Polygon([(-7750, 1356), (-8629, 2872), (-7836, 3322), (-6763, 1532)]).buffer(0); PORTS[2] = 'ppt'
quays = []
for i, p in port.items():
    c = np.array(max(polys(p), key=lambda q: q.area).simplify(12).exterior.coords)
    for a, b in zip(c[:-1], c[1:]):
        l = math.dist(a, b)
        if l < 150: continue
        u = (b - a) / l; n = np.array([-u[1], u[0]]); s = np.linspace(20, l - 20, 12)[:, None]
        for sg in (1, -1):
            if (look(L, *(a + u * s + n * sg * 55).T) == 0).mean() > .85 and (look(L, *(a + u * s - n * sg * 40).T) > 0).mean() > .8:
                m = [next((d for d in np.arange(-60, 60, 1.) if look(L, *(a + u * q + n * sg * d)) == 0 and look(L, *(a + u * q + n * sg * (d + 8))) == 0), 0) for q in s[:, 0]]
                quays.append((PORTS[i], a + n * sg * np.median(m), u, n * sg, l))
crane_nodes = [(x, z) for i, t, x, z in nodes if t.get('man_made') == 'crane' and ours(x, z)]
cranes = []                                                                   # [kind, x, z, heading of the boom, style, boom up]
KEEP = {'ppt': 1, 'keppel': .55, 'brani': .45}                                # the city terminals are emptying into Tuas; the map's cranes there date from 2016
def crane(kind, x, z, n, style, up): cranes.append([kind, round(x * 10), round(z * 10), round(head(*n) * 10) % 3600, style, int(up)])
tuas_berths = 0
for name, a, u, n, l in quays:
    mid = a + u * l / 2
    if name == 'tuas' and not (mid[1] < 5300 and l > 1200): continue          # Finger 1, both sides, and the start of Finger 2: 14 berths in August 2026
    if name == 'tuas' and u[0] < 0: a, u = a + u * l, -u                      # count from the landward end
    end = l if name != 'tuas' or mid[1] < 5000 else 900
    spots = sorted(float(np.dot(np.array(c) - a, u)) for c in crane_nodes if abs(np.dot(np.array(c) - a, n)) < 75 and 0 < np.dot(np.array(c) - a, u) < l)
    spots = [s for s in spots if rnd.random() < KEEP.get(name, 1)]
    est_c = name in ('tuas',) or (name == 'ppt' and len(spots) < 2 and l > 500)
    big = {'tuas': ['box', 'box', 'box', 'feeder'], 'ppt': ['box', 'box', 'feeder'], 'keppel': ['feeder', 'feeder', 'box'], 'brani': ['feeder'], 'tanjong': [], 'jurong': ['bulk', 'bulk', 'feeder', 'barge', 'product'], 'jit': ['feeder'], 'sembawang': ['car', 'bulk']}[name]
    full = {'tuas': .85, 'ppt': .8, 'keppel': .45, 'brani': .4, 'jurong': .6}.get(name, .5); at = 25.
    while big and at < end - 60:
        cls = rnd.choice(big); k = rnd.uniform(.84, 1.1); ln = SHIP[cls][0] * k
        if at + ln > end - 10: cls = 'feeder' if cls != 'barge' else cls; k = rnd.uniform(.7, 1); ln = SHIP[cls][0] * k
        if at + ln > end - 10: break
        d = head(*(u if rnd.random() < .5 else -u)); here = rnd.random() < full and any(berth(cls, *(a + u * (at + ln / 2) + n * (SHIP[cls][1] * k ** .8 / 2 + q)), d, k, 1, 1) for q in (3, 5, 7, 10, 14))
        if est_c:
            m = (4 if ln > 250 else 2) if name == 'tuas' else 3
            for q in range(m): s = at + ln * (.2 + .62 * q / max(1, m - 1)) + rnd.uniform(-6, 6); crane(0, *(a + u * s - n * 19), n, 0 if name == 'tuas' else 1, not here); count('quay cranes')
        at += ln + rnd.uniform(28, 60)
    for s in spots: crane(0, *(a + u * s - n * 19), n, {'ppt': 1, 'keppel': 2 + (round(s) % 2), 'brani': 3}.get(name, 1), rnd.random() < .45)
    if name in ('jurong', 'sembawang', 'jit') and l > 300:
        for s in np.arange(90, l - 60, 170): crane(1, *(a + u * s - n * 13), n, 4, 0); count('jetty cranes')
log('quays', len(quays), 'cranes', len(cranes), 'alongside', len(ships))
# Shipyards: mapped gantries over the docks, plus jib cranes along the finger piers.
for i, t, g in ways:
    if t.get('man_made') != 'crane' or not ours(*g.mean(0)) or len(g) < 4: continue
    e = [(math.dist(g[k], g[k + 1]), g[k + 1] - g[k]) for k in range(3)]; w, v = max(e, key=lambda q: q[0]); c = (g[:4]).mean(0)
    if w > 45 and min(e[0][0], e[1][0]) < 20: cranes.append([2, round(c[0] * 10), round(c[1] * 10), round(head(*(v / w)) * 10) % 3600, 5, round(min(w, 400) if w < 160 else 110)])
for x, z in crane_nodes:
    if not any(abs(c[1] / 10 - x) + abs(c[2] / 10 - z) < 90 for c in cranes) and x < -26000: crane(1, x, z, (0, -1), 4, 0)

# Oil and chemical jetties.
jet = [(i, g) for i, t, g in ways if t.get('man_made') == 'pier' and len(g) > 1 and tile(*g.mean(0)) and g[:, 1].mean() > -3500 and g[:, 0].mean() < -5400]
n0 = len(ships)
for i, g in sorted(jet):
    seg = sorted(((math.dist(a, b), a, b) for a, b in zip(g[:-1], g[1:]) if math.dist(a, b) > 24), key=lambda q: -q[0])[:6]; done = 0
    for l, a, b in seg:
        if done > 1 or rnd.random() > .72: continue
        u = (b - a) / l; n = np.array([-u[1], u[0]])
        for sg in rnd.sample((1, -1), 2):
            d = rnd.choice((0, 180))
            for cls, k in (('tanker', 1), ('product', 1.25), ('product', .95), ('bunker', 1.1)):
                if l < SHIP[cls][0] * k * .22: continue
                if any(berth(cls, *((a + b) / 2 + n * sg * (SHIP[cls][1] * k ** .8 / 2 + q)), head(*u) + d, k, 1, 3) for q in (7, 10, 14, 20)): done += 1; break
            if done: break
log('jetties', len(jet), 'ships', len(ships) - n0)
# At anchor: one spread over all charted anchorages, thinned by swinging room.
anch = sorted(((Polygon(g).area, t.get('seamark:name') or t.get('name') or '', Polygon(g).buffer(0)) for i, t, g in ways if t.get('seamark:type') == 'anchorage' and len(g) > 3 and g[:, 0].min() > -28000 and g[:, 1].min() > -8000), key=lambda q: q[0])
MIX = [('Petroleum', ['tanker', 'product', 'tanker', 'product', 'bunker'], 1.0), ('Bunkering', ['bulk', 'box', 'tanker', 'feeder', 'bulk', 'car', 'product'], 1.05), ('Small Craft', ['tug', 'bunker', 'barge', 'osv', 'bunker', 'product', 'bunker'], .85), ('Lighters', ['barge', 'tug'], .8), ('Barge', ['barge', 'tug'], .8), ('Holding', ['bulk', 'feeder', 'bulk', 'tanker', 'product', 'feeder'], 1), ('Laid-Up', ['bulk', 'osv', 'feeder', 'osv', 'tanker'], 1.1), ('Quarantine', ['bulk', 'product', 'feeder'], 1.2), ('General', ['bulk', 'feeder', 'barge', 'osv', 'bunker'], 1.1), ('Explosive', [], 9), ('War', [], 9), ('Reserved', ['bulk'], 2), ('Special', ['bulk', 'feeder', 'product'], 1.3), ('', ['bulk', 'product', 'feeder', 'bunker', 'bulk', 'tanker'], 1)]
put = []; n0 = len(ships)
for tr in range(26000):
    # Half the tries go to the water south of the city, which is what most views look over.
    ar, nm, p = rnd.choice(anch); x0, z0, x1, z1 = p.bounds; x, z = rnd.uniform(x0, x1), rnd.uniform(z0, z1); P = Point(x, z)
    if not p.contains(P): continue
    nm = next(n for _, n, q in anch if q.contains(P)); _, mix, room = next(m for m in MIX if m[0] in nm)
    if not mix: continue
    cls = rnd.choice(mix); k = rnd.uniform(.78, 1.12); r = (SHIP[cls][0] * k * .62 + 70) * room
    if any((x - a) ** 2 + (z - b) ** 2 < (r + s) ** 2 for a, b, s in put) or min(l.distance(P) for l in lanes) < 330: continue
    if berth(cls, x, z, TIDE + rnd.gauss(0, 4), k, 0, 9, 90):
        put.append((x, z, r))
        if SHIP[cls][0] > 140 and rnd.random() < .22:                         # a bunker barge alongside
            a = axis(TIDE); off = (SHIP[cls][1] * k ** .8 + 15) / 2; berth('bunker', x - a[1] * off + a[0] * 20, z + a[0] * off + a[1] * 20, TIDE, 1, 0, 0)
count('ships at anchor', len(ships) - n0); count('ships alongside', n0); log('at anchor', len(ships) - n0)
next((1 for s in range(20, 260, 12) for q in (24, 28, 34, 42) if berth('cruise', 528 + .587 * s + .81 * q, 2024 + .81 * s - .587 * q, 144.1, .95, 1, 1)), 0)   # along the outer face of the Marina Bay Cruise Centre pier
mix = {c: sum(s[0] == k for s in ships) for k, c in enumerate(CLS)}; log(mix)
out = dict(v=1, date='2026-12-21', ships=ships, routes=routes, movers=movers, cranes=cranes)
# ---- container rows: packed between the mapped yard lanes, along the quay, six boxes wide
TIERS = {'tuas': (5, .92), 'ppt': (5, .86), 'keppel': (4, .5), 'brani': (3, .4), 'tanjong': (3, .3), 'jurong': (3, .35), 'jit': (3, .7)}
stacks, masts, bays = [], [], 0; W, BAY = 15.6, 12.6
def yards(i, p, name, u, box_=None):
    global bays
    top, fill = TIERS[name]; n = np.array([-u[1], u[0]]); q = p if box_ is None else p.intersection(box_); c = np.array(q.exterior.coords); a = c @ u; b = c @ n
    U = np.arange(a.min(), a.max(), BAY / 3); V = np.arange(b.min(), b.max(), 1.3); uu, vv = np.meshgrid(U, V); x, z = uu * u[0] + vv * n[0], uu * u[1] + vv * n[1]
    ok = shapely.contains_xy(q, x, z) & (look(L, x, z) == 1) & (look(B, x, z) == 0) & (look(O, x, z) == 0)
    for dx, dz in ((55, 0), (-55, 0), (0, 55), (0, -55), (40, 40), (-40, 40), (40, -40), (-40, -40)): ok &= look(L, x + dx, z + dz) > 0
    r = 0; h = int(W / 1.3) + 1
    while r + h < len(V):
        free = ok[r:r + h].all(0); k = 0; best = 0
        while k + 18 <= len(U):
            if not free[k:k + 18].all(): k += 1; continue
            e = k + 18
            while e < len(U) and free[e]: e += 1
            m = (e - k) // 3; best = max(best, m); f = 0
            while f < m:
                g = min(m - f, 6) if m - f >= 3 else 1
                g = 6 if g >= 6 else 3 if g >= 3 else 1
                if rnd.random() < fill:
                    s0 = U[k] + (f + g / 2) * BAY; v0 = V[r] + W / 2; cx, cz = s0 * u[0] + v0 * n[0], s0 * u[1] + v0 * n[1]
                    stacks.append([g, round(cx * 10), round(cz * 10), round(head(*u) * 10) % 3600, max(1, top - (rnd.random() < .35) - (rnd.random() < .2) - 2 * (rnd.random() < .14)), rnd.randrange(1000)]); bays += g
                    if rnd.random() < .17 * g / 6: cranes.append([3, round(cx * 10), round(cz * 10), round(head(*u) * 10) % 3600, {'tuas': 0, 'ppt': 1, 'jurong': 2}.get(name, 1 + (r % 2)), 0])
                    j_, i_ = cell(*block(cx, cz, *u, W, g * BAY)); O[i_, j_] = 1
                f += g
                if f % 18 == 0: f += 1 if rnd.random() < .8 else 0
            k = e
        r += h + 3 if best else 1
for i, p in port.items():
    name = PORTS[i]; mine = [q for q in quays if q[0] == name and p.distance(Point(q[1] + q[2] * q[4] / 2)) < 60]
    if name not in TIERS: continue
    us = []                                                                   # rows follow the longest quay, then the others where room is left
    for q in sorted(mine, key=lambda q: -q[4]):
        if all(abs(q[2] @ v) < .985 for v in us): us.append(q[2])
    if not us: c = np.array(p.exterior.coords); a, b = max(zip(c[:-1], c[1:]), key=lambda e: math.dist(*e)); us = [(b - a) / math.dist(a, b)]
    u = us[0]
    if name == 'tuas':
        for bx in ((-26550, 3500, -23700, 4330), (-26550, 5250, -24900, 6100)): yards(i, p, name, u, shapely.box(*bx))
    else:
        for u in us: yards(i, p, name, u)
    x0, z0, x1, z1 = p.bounds; pts = []
    for x in np.arange(x0, x1, 45):
        for z in np.arange(z0, z1, 45):
            if (name != 'tuas' or z < 4330 or (z < 6100 and x < -24900 and z > 5200)) and p.contains(Point(x, z)) and look(L, x, z) == 1 and look(B, x, z) != 1 and look(O, x, z) == 0 and look(L, x + 60 * np.array([1, -1, 0, 0]), z + 60 * np.array([0, 0, 1, -1])).all() and all((x - a) ** 2 + (z - b) ** 2 > 190 ** 2 for a, b in pts): pts.append((x, z)); masts.append([round(x), round(z), 36, 0])
count('container bays', bays); count('port light masts', len(masts)); log('stacks', len(stacks), 'bays', bays, 'masts', len(masts))

# ---- tanks, silos, stacks, flares, plant
tanks, skip = [], []; known = 0
for i, t, g in ways:
    mm = t.get('man_made')
    if not (mm in ('storage_tank', 'gasometer', 'silo') or t.get('building') in ('storage_tank', 'silo')) or len(g) < 5: continue
    q = Polygon(g).buffer(0); x, z = q.centroid.x, q.centroid.y; r = math.sqrt(q.area / math.pi)
    if q.area < 6 or not ours(x, z) or q.length ** 2 / q.area > 15.2: continue        # only round ones: a square tank stays a building
    bid = f'w{i}'; h = height.get(bid)
    if h is None and look(B, x, z) == 1: continue
    if h is not None: skip.append(i)
    src = t.get('height'); gas = t.get('content') in ('gas', 'lpg', 'lng', 'natural_gas') or mm == 'gasometer'
    if src: h = float(str(src).split()[0]); known += 1
    elif h is None or h < 4: h = 8 + min(r, 12) * .8 + (4 if r > 12 else 0) if mm != 'silo' else 5 + r * 4; count('tank heights')
    h = min(h, 26 if mm != 'silo' else 60); rr = random.Random(i)
    kind = 4 if mm == 'silo' else 3 if gas and 4 < r < 14 and rr.random() < .5 else 0 if r > 17 and rr.random() < .62 else 2 if r < 9 and rr.random() < .4 else 1
    if t.get('content') in ('water', 'wastewater', 'sewage'): kind = 5
    tanks.append([kind, round(x * 10), round(z * 10), round(r * 10), round(h * 10)])
    j_, i_ = cell(*block(x, z, 1, 0, 2 * r + 6, 2 * r + 6)); O[i_, j_] = 1
log('tanks', len(tanks), 'replace buildings', len(skip), 'height tagged', known)
TALL = [(-26091, -1269, 150), (-26085, -1377, 150), (-26123, -1179, 150), (-24539, -4300, 100), (-6853, -19590, 100), (-6820, -19545, 100), (-24060, -564, 120)]
stackz = []                                                                            # x, z, height, 0 chimney 1 flare
C_ = [(t, x, z, 0) for i, t, x, z in nodes if t.get('man_made') in ('chimney', 'flare')]
for i, t, g in ways:                                                                   # a chimney drawn as a building in the tiles gives way to a real one of its width
    if t.get('man_made') != 'chimney' or len(g) < 4: continue
    if f'w{i}' in height: skip.append(i)
    C_.append((t, *Polygon(g).centroid.coords[0], math.sqrt(Polygon(g).area / math.pi)))
for t, x, z, wide in C_:
    if not ours(x, z): continue
    fl = t['man_made'] == 'flare'; h = float(t['height']) if t.get('height') else next((c for a, b, c in TALL if math.hypot(a - x, b - z) < 40), 0)
    if not h: h = 95 if fl else 32 if t.get('building') else 62; count('chimney and flare heights')
    stackz.append([round(x * 10), round(z * 10), round(h), int(fl), round(wide * 10)])
# Refinery structures that Google Open Buildings measured in June 2023 and the map lacks (units.json, written by fill.py). A plot gives way to
# buildings, roads and tanks by shrinking a little, and is left out when that is not enough.
units = []; lost = 0; SEEN = []
for x, z, d, w, l, h in sorted(json.loads((Path(__file__).parent / 'units.json').read_text()), key=lambda u: -u[3] * u[4]):
    for k in (1, .88, .76, .64):
        px, pz = block(x, z, *axis(d), w * k, l * k, 2.)
        if (look(L, px, pz) == 1).all() and not np.isin(look(B, px, pz), (1, 4)).any() and not look(O, px, pz).any(): break
    else: lost += 1; continue
    j_, i_ = cell(px, pz); O[i_, j_] = 1; SEEN.append((x, z)); units.append([round(v * 10) for v in (x, z, d, w * k, l * k, h)])
log('surveyed units', len(units), 'no room', lost); SEEN = np.array(SEEN)
plant = []
for x, z, h, fl, _ in sorted(stackz):
    x /= 10; z /= 10
    if x > -9000 or x < -22500 or z < -900: continue
    if np.hypot(*(SEEN - (x, z)).T).min() < 250: continue                                # the survey shows what stands here
    got = 0
    for tr in range(60):
        r, a = rnd.uniform(45, 190), rnd.uniform(0, 6.283); cx, cz = x + r * math.cos(a), z + r * math.sin(a); d = {True: 152., False: 125.}[x < -15000]; px, pz = block(cx, cz, *axis(d), 46, 68)
        if (look(L, px, pz) != 1).any() or (look(B, px, pz) != 0).any() or look(O, px, pz).any(): continue
        j_, i_ = cell(px, pz); O[i_, j_] = 1; plant.append([round(cx * 10), round(cz * 10), round(d * 10), rnd.randrange(3)]); got += 1
        if got == 3: break
count('process units', len(plant)); log('chimneys', len(stackz), 'units', len(plant))
pipes = []
for i, t, g in ways:
    if t.get('man_made') != 'pipeline' or t.get('location') in ('underground', 'underwater') or not (t.get('location') or t.get('substance') or t.get('layer')): continue
    g = np.array(LineString(g).simplify(1).coords)
    for a, b in zip(g[:-1], g[1:]):
        l = math.dist(a, b)
        if l < 12 or l > 2500: continue
        s = np.linspace(0, 1, max(3, int(l / 8)))[:, None]; q = a + (b - a) * s
        if (look(L, *q.T) == 1).all() and (look(B, *q.T) != 1).all() and tile(*a): pipes.append([round(v * 10) for v in (*a, *b)])
mapped = len(pipes)
# Pipe racks between neighbouring structures: the map draws only a few. Each runs square to the plots, and stops short of what it joins.
PL = [u for u in units if u[5] >= 75 and not (u[3] * u[4] > 180000 and u[5] < 180)]             # not the sheds, see unitFor in units.ts
P_ = np.array([u[:2] for u in PL]) / 10; link = set()
for k, (x, z) in enumerate(P_):
    e = np.hypot(*(P_ - (x, z)).T); link |= {(min(k, int(q)), max(k, int(q))) for q in np.argsort(e)[1:3] if 18 < e[q] < 150}
for a, b in sorted(link):
    d = axis(PL[a][2] / 10); v = P_[b] - P_[a]; t = v[0] * d[0] + v[1] * d[1]
    for c in (P_[a] + t * np.array(d), P_[b] - t * np.array(d)):
        run = []
        for p, q in ((P_[a], c), (c, P_[b])):
            l = math.dist(p, q)
            if l < 10: continue
            s = np.arange(0, l, 2.)[:, None] / l; g = p + (q - p) * s; free = (look(L, *g.T) == 1) & ~np.isin(look(B, *g.T), (1, 4)) & (look(O, *g.T) == 0); f = np.flatnonzero(free)
            if len(f) and f[-1] - f[0] + 1 == len(f) and len(f) * 2 >= 10: run.append((g[f[0]], g[f[-1]]))
            elif len(f): run = None; break
        if run: break
    for p, q in run or []:
        pipes.append([round(v * 10) for v in (*p, *q)]); j_, i_ = cell(*block(*(p + q) / 2, *((q - p) / math.dist(p, q)), 5, math.dist(p, q))); O[i_, j_] = 1
count('pipe racks between structures', len(pipes) - mapped); log('pipe runs', mapped, 'and', len(pipes) - mapped)

# ---- masts
pylons = sum(t.get('power') == 'tower' and tile(x, z) for i, t, x, z in nodes); log('pylons inside Singapore', pylons)   # none: the grid here runs in cables under ground
for t, x, z in [(t, x, z) for i, t, x, z in nodes] + [(t, *g.mean(0)) for i, t, g in ways if not t.get('building')]:
    com = t.get('tower:type') == 'communication'
    if not (t.get('man_made') in ('mast', 'communications_tower') or t.get('man_made') == 'tower' and com) or not ours(x, z) or look(B, x, z) == 1: continue
    li = t.get('tower:type') == 'lighting'; h = float(t['height']) if 'height' in t else 30 if li else 48; masts.append([round(x), round(z), round(h), 0 if li else 1]); 'height' in t or count('mast heights')
log('masts', len(masts))
buoys = [[round(x), round(z), {'buoy_lateral': 0 if 'port' in str(t) else 1, 'buoy_cardinal': 2, 'buoy_special_purpose': 3}.get(t['seamark:type'], 4)] for i, t, x, z in nodes if t.get('seamark:type', '').startswith(('buoy', 'beacon')) and -28000 < x < 27000 and z > -9000 and look(L, x, z) == 0]

# ---- airfields
ends = {}
for i, t, g in ways:
    if t.get('aeroway') == 'runway' and t.get('surface') != 'grass' and ours(*g[len(g) // 2]):
        k = t.get('ref', '?') + ('T' if g[0][0] < -17200 else 'E' if g[0][0] > 17000 else ''); e = ends.setdefault(k, dict(p=[], w=0)); e['p'] += list(map(tuple, g)); e['w'] = max(e['w'], float(str(t.get('width', 0)).split()[0] or 0))
runways = []
for k, e in ends.items():
    p = np.array(e['p']); d = p[np.argmax(((p - p[0]) ** 2).sum(1))]; f = p[np.argmax(((p - d) ** 2).sum(1))]
    if f[1] < d[1]: f, d = d, f                                                        # from the southern end
    l = math.dist(f, d); log('runway', k, round(l), 'm', e['w'], [round(v) for v in f])
    if l > 700: runways.append([k.rstrip('TE'), *[round(v * 10) for v in (*f, *d)], round(e['w'] or 45)])
def run_of(g):
    q = np.rint(np.array(LineString(g).simplify(.35).coords) * 10).astype(int); return [*map(int, q[0]), *map(int, np.diff(q, axis=0).ravel())]
taxi = [run_of(g) for i, t, g in ways if t.get('aeroway') in ('taxiway', 'taxilane') and len(g) > 1 and not (len(g) > 3 and math.dist(g[0], g[-1]) < 1) and ours(*g[len(g) // 2])]
hold = [[round(x * 10), round(z * 10)] for i, t, x, z in nodes if t.get('aeroway') == 'holding_position' and ours(x, z)]
ol = json.loads((ROOT / 'src/landmarks/outlines.json').read_text()); term = unary_union([Polygon(ol[k]['p']).buffer(0) for k in ('w744653030', 'w173010412', 'w173010413', 'w409015814')]).buffer(175)
planes, used = [], []; blds = B == 1
def park(kind, x, z, deg, l, w):
    if any(math.hypot(x - a, z - b) < (l + c) * .48 for a, b, c in used): return False
    px, pz = block(x, z, *axis(deg), w, l)
    if (look(L, px, pz) != 1).any() or (look(B, px, pz) == 1).any(): return False
    used.append((x, z, l)); planes.append([kind, round(x * 10), round(z * 10), round(deg * 10) % 3600, rnd.randrange(1000)]); return True
for i, t, g in ways:                                                                   # stands away from the terminals, whose aircraft are in src/landmarks
    if t.get('aeroway') != 'parking_position' or not ours(*g[-1]) or term.contains(Point(g[-1])) or math.dist(g[-1], g[-2]) < 1: continue
    x, z = g[-1]; a = g[-1] - g[-2]; a = a / np.linalg.norm(a); d = head(*a)
    if rnd.random() > .8: continue
    if x > 12000: k = 0 if z < -9000 and rnd.random() < .85 else rnd.choice((0, 1)); l, w = ((66, 62), (39, 35))[k]
    else: k, l, w = 2, 24, 22
    park(k, x - a[0] * l * .42, z - a[1] * l * .42, d, l, w)
n_map = len(planes)
for i, t, g in ways:                                                                   # bare aprons at the other fields get a few parked aircraft in a row
    if t.get('aeroway') != 'apron' or len(g) < 4: continue
    q = Polygon(g).buffer(0); c = q.centroid
    if q.is_empty or q.area < 6000 or not ours(c.x, c.y) or term.intersects(q) or c.x > 12000: continue
    k, l, w, gap = (2, 24, 22, 27) if -500 < c.x < 3000 and c.y < -13000 else (4, 19, 15, 24) if c.x < -3000 and c.y < -14000 else (5, 17, 11, 22) if c.x < -14000 else (3, 41, 41, 52)
    m = np.array(q.minimum_rotated_rectangle.exterior.coords); e0, e1 = m[1] - m[0], m[2] - m[1]; e, o = (e0, e1) if np.linalg.norm(e0) > np.linalg.norm(e1) else (e1, e0); e = e / np.linalg.norm(e); o = o / np.linalg.norm(o); made = 0
    for s in np.arange(-600, 600, gap):
        P = np.array([c.x, c.y]) + e * s
        if made < 7 and q.buffer(-l * .5).contains(Point(P)) and rnd.random() < .7: made += park(k, *P, head(*o), l, w)
count('parked aircraft off mapped stands', len(planes) - n_map); log('taxi', len(taxi), 'hold', len(hold), 'planes', len(planes), 'buoys', len(buoys))
zone = [p for i, p in port.items() if PORTS[i] not in ('tuas', 'sembawang')] + [Polygon([(-26870, 3420), (-23560, 3420), (-23560, 4090), (-24280, 4410), (-26870, 4410)]), shapely.box(-26870, 5180, -24850, 6150)]
yard = []                                                                              # cut at tile edges, because a tile only looks at paint with a corner near it
for p in zone:
    x0, z0, x1, z1 = p.bounds
    for i in range(math.floor(x0 / TILE), math.floor(x1 / TILE) + 1):
        for j in range(math.floor(z0 / TILE), math.floor(z1 / TILE) + 1): yard += [[round(v) for c in np.array(q.simplify(2).exterior.coords)[:-1] for v in c] for q in polys(p.intersection(shapely.box(i * TILE, j * TILE, (i + 1) * TILE, (j + 1) * TILE))) if q.area > 200]
out.update(yards=yard, stacks=stacks, masts=masts, tanks=tanks, skip=skip, chimneys=stackz, plant=plant, units=units, pipes=pipes, buoys=buoys, runways=runways, taxi=taxi, hold=hold, planes=planes)
out['est'] = est
b = gzip.compress(dumps(out), 9, mtime=0); (OUT / 'working.bin').write_bytes(b); log('working.bin', len(b) // 1024, 'KB', est)
if '--map' in sys.argv:
    s = np.zeros((NZ, NX, 3), np.uint8); s[:] = (90, 130, 170); s[L == 1] = (205, 200, 190); s[L == 2] = (230, 150, 60); s[(B == 1) & (L > 0)] = (150, 100, 100); im = Image.fromarray(s).resize((NX // 2, NZ // 2)); d = ImageDraw.Draw(im); q = lambda x, z: ((x - X0) / 8, (z - Z0) / 8)
    for c, x, z, h, k, _, st in ships:
        a = axis(h / 10); l, w = [v * k / 200 for v in SHIP[CLS[c]]]; x /= 10; z /= 10; d.polygon([q(x + a[0] * l * e - a[1] * w * f, z + a[1] * l * e + a[0] * w * f) for e, f in ((1, 0), (.8, 1), (-1, 1), (-1, -1), (.8, -1))], (20, 20, 60) if st else (120, 20, 20))
    for r in routes: d.line([q(*p) for p in r], (255, 255, 255))
    for c in cranes: x, z = q(c[1] / 10, c[2] / 10); d.ellipse([x - 2, z - 2, x + 2, z + 2], (255, 0, 0))
    for g, x, z, h, *_ in stacks:
        a = axis(h / 10); d.line([q(x / 10 - a[0] * g * 6, z / 10 - a[1] * g * 6), q(x / 10 + a[0] * g * 6, z / 10 + a[1] * g * 6)], (160, 40, 160), 2)
    for _, x, z, r, h in tanks: x, z = q(x / 10, z / 10); r /= 80; d.ellipse([x - r, z - r, x + r, z + r], (0, 0, 0))
    for x, z, *_ in plant + units: x, z = q(x / 10, z / 10); d.rectangle([x - 3, z - 3, x + 3, z + 3], (0, 90, 0))
    for a in pipes: d.line([q(a[0] / 10, a[1] / 10), q(a[2] / 10, a[3] / 10)], (0, 130, 0), 1)
    for _, x, z, h, _ in planes: x, z = q(x / 10, z / 10); d.ellipse([x - 3, z - 3, x + 3, z + 3], (0, 0, 255))
    for r in runways: d.line([q(r[1] / 10, r[2] / 10), q(r[3] / 10, r[4] / 10)], (0, 0, 0), 5)
    im.save(sys.argv[sys.argv.index('--map') + 1])
