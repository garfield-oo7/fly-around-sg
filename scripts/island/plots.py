"""Tanks, process structures and pipe racks of the western industry that Google Open Buildings (2.5D Temporal, June 2023, ODbL 1.0 option) measured
and the map and fill.py left out, then the ground of the plots round them: bund walls and floors, plot roads and grass verges.
Tanks, structures and racks are measured (place, size, height). The ground is TYPICAL, not surveyed: Singapore's tank farms stand in bunds,
and its plots are ringed by service roads and grass. Run after working.py and fill.py. Safe to run again: it first removes what it added."""
import glob, pickle, random, sys
from PIL import Image, ImageDraw
from pyproj import Transformer
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from shapely.geometry import LineString, Point, box as sbox
from shapely.ops import unary_union
from common import *
import piers, ports, shipyards
W_ = OUT / 'working.bin'; w = json.loads(gzip.open(W_).read()); rnd = np.random.default_rng(20261223)
# ---- undo an earlier run
def back_in(kind, n, cut):
    a = w[kind][:n]
    for i, v in cut: a.insert(i, v)                                                          # to the places they came from, lowest first
    w[kind] = a
def take_out(kind, test):
    cut = [[i, v] for i, v in enumerate(w[kind]) if test(v)]; w[kind] = [v for v in w[kind] if not test(v)]; return cut
UNDO = ROOT / 'scripts/island/plots-undo.json.gz'                                             # what the last run took out, and which working.bin that was: the game has no use for it
import hashlib
sha = lambda b: hashlib.sha1(b).hexdigest(); t = w.pop('typ', None); u_ = json.loads(gzip.open(UNDO).read()) if UNDO.exists() else {}
if t is None and u_.get('of') == sha(W_.read_bytes()): t = u_['typ']
if t is None and 'goods' in w: sys.exit('working.bin has been through plots.py, but plots-undo.json.gz is not of that run: restore both from the same commit')
if t:
    for k, v in t.items(): back_in(k, *v)
    for k in ('plots', 'gone', 'lorries', 'rows', 'quays', 'boxes', 'goods', 'infill', 'turf', 'piers', 'aprons'): w.pop(k, None)
    for k in list(w['est']):
        if k.startswith('typical') or k.startswith('measured'): w['est'].pop(k)
typ = {k: [len(w[k]), []] for k in ('tanks', 'pipes', 'units')}                                # what each list held before, and what gave way
# ---- what is there: land 1; building 1, service road 2, green or water 3, road 4 (as in working.py), 4 m cells over the west
X0, Z0, C, XE = -28672, -9000, 4, 2048; NX, NZ = (XE - X0) // C, (9000 - Z0) // C
land, busy, works_ = (Image.new('L', (NX, NZ)) for _ in range(3)); dl, db, dw = ImageDraw.Draw(land), ImageDraw.Draw(busy), ImageDraw.Draw(works_)
def ring(p, ox=0, oz=0): return [((ox + p[k] / 10 - X0) / C, (oz + p[k + 1] / 10 - Z0) / C) for k in range(0, len(p), 2)]
# reading all the tiles takes most of the time, so what comes of them is kept in data/raw/ until a tile or this file's reading of them changes
T_ = sorted(glob.glob(str(OUT / 't/*.gz'))); key = (2, len(T_), max(Path(f).stat().st_mtime for f in T_), X0, Z0, C, XE); keep = BUILD / 'plots-tiles.pkl'
try: k_, L, B, works_, roads, kinds, tb = pickle.loads(keep.read_bytes()); assert k_ == key
except Exception:
    roads, kinds, tb = [], [], {}
    for f in glob.glob(str(OUT / 't/*.gz')):
        i, j = map(int, Path(f).stem.split('_'))
        if not (X0 <= i * TILE < XE and Z0 <= j * TILE < 9000): continue
        d = json.loads(gzip.open(f).read()); o = (i * TILE, j * TILE); at = ((i * TILE - X0) // C, (j * TILE - Z0) // C); l = d['land']
        if l == 1: dl.rectangle([at, (at[0] + 127, at[1] + 127)], 1)
        elif l:
            q = Image.new('L', (128, 128)); g = ImageDraw.Draw(q)
            for a in l:
                g.polygon([(a['p'][k] / 40, a['p'][k + 1] / 40) for k in range(0, len(a['p']), 2)], 1)
                for h in a.get('H', []): g.polygon([(h[k] / 40, h[k + 1] / 40) for k in range(0, len(h), 2)], 0)
            land.paste(q, at)
        for a in d.get('a', []):
            if a['k'] in ('water', 'canal', 'river', 'drain', 'dock', 'wood', 'scrub', 'park', 'pool', 'mangrove'): db.polygon(ring(a['p'], *o), 3)
            if a['k'] == 'industrial': dw.polygon(ring(a['p'], *o), 1)
        for a in d.get('a', []):
            if a['k'] in ('grass', 'garden', 'pitch', 'meadow', 'wetland', 'greenfield', 'farmland', 'construction', 'brownfield', 'cemetery'): dw.polygon(ring(a['p'], *o), 0)
        for r in d.get('r', []):
            if r.get('tn'): continue
            db.line(ring(r['p'], *o), 2 if r['k'] == 'service' else 4, max(1, round(r['w'] / C)))
            p = r['p']; kinds.append(r['k']); roads.append(LineString([(o[0] + p[k] / 10, o[1] + p[k + 1] / 10) for k in range(0, len(p), 2)]).buffer(r['w'] / 2 + 1.5, 4))
        for b in d.get('b', []):
            db.polygon(ring(b['p'], *o), 1); tb[b['id']] = (o, b)
    L, B, works_ = (np.array(v) for v in (land, busy, works_)); keep.write_bytes(pickle.dumps((key, L, B, works_, roads, kinds, tb), 5))
# estates the map leaves blank (zones.py): works ground, and their unnamed buildings are factories and stores, as format.ts has it
est_ = Image.new('L', (NX, NZ)); de = ImageDraw.Draw(est_)
for key_, l in json.loads(gzip.open(OUT / 'zones.bin').read()).items():
    i, j = map(int, key_.split('_'))
    for p in l: de.polygon(ring(p, i * TILE, j * TILE), 1)
E = np.array(est_); works_ = np.maximum(works_, E)
def estate(o, p): x, z = o[0] + sum(p[::2]) / len(p) / 5, o[1] + sum(p[1::2]) / len(p) / 5; i, j = int((x - X0) // C), int((z - Z0) // C); return 0 <= i < NX and 0 <= j < NZ and E[j, i] == 1
O = np.zeros_like(L)
sheds, laid = ports.lay(w, take_out, typ, roads, kinds)                                                  # the container ports
for k in ('stacks', 'cranes'): typ.setdefault(k, [len(w[k]), []])
def cell(x, z): return np.clip(((np.asarray(x) - X0) / C).astype(int), 0, NX - 1), np.clip(((np.asarray(z) - Z0) / C).astype(int), 0, NZ - 1)
def look(A, x, z): i, j = cell(x, z); return A[j, i]
def block(x, z, ax, az, w, l, step=2.):
    u, v = np.meshgrid(np.arange(-l / 2, l / 2 + step, step), np.arange(-w / 2, w / 2 + step, step))
    return (x + u * ax - v * az).ravel(), (z + u * az + v * ax).ravel()
axis = lambda deg: (math.sin(math.radians(deg)), -math.cos(math.radians(deg)))
def mark(px, pz, A=O): j_, i_ = cell(px, pz); A[i_, j_] = 1
inside = lambda x, z: X0 < x < XE and Z0 < z < 9000
for k, x, z, r, h in w['tanks']:
    if inside(x / 10, z / 10): mark(*block(x / 10, z / 10, 1, 0, r / 5 + 6, r / 5 + 6))
for x, z, d, a, b, h in w['units']:
    if inside(x / 10, z / 10): mark(*block(x / 10, z / 10, *axis(d / 10), a / 10 + 2, b / 10 + 2))
for x, z, d, k in w['plant']:
    if inside(x / 10, z / 10): mark(*block(x / 10, z / 10, *axis(d / 10), 46, 68))
for a, b, c, e in w['pipes']:
    p, q = np.array([a, b]) / 10, np.array([c, e]) / 10; l = math.dist(p, q)
    if l > 1 and inside(*p): mark(*block(*(p + q) / 2, *((q - p) / l), 6, l))
for g, x, z, h, *_ in w['stacks']:
    if inside(x / 10, z / 10): mark(*block(x / 10, z / 10, *axis(h / 10), 18, g * 12.6 + 4))
for q in polys(laid): im_ = Image.new('L', (NX, NZ)); ImageDraw.Draw(im_).polygon([((x - X0) / C, (z - Z0) / C) for x, z in q.exterior.coords], 1); O[np.array(im_) == 1] = 1      # nothing else in the laid-out ports
print('ground', L.sum(), 'cells of land')
def rect(q):
    c = np.array(q.exterior.coords)[:4]; e0, e1 = c[1] - c[0], c[2] - c[1]; a, b = np.linalg.norm(e0), np.linalg.norm(e1)
    u, l, wd = (e0 / a, a, b) if a >= b else (e1 / b, b, a); return q.centroid.x, q.centroid.y, math.degrees(math.atan2(u[0], -u[1])) % 180, wd, l
# ---- container rows, TYPICAL: blocks of six bays, six boxes wide, laid along the nearby rows where a yard has room the map's lanes leave
for k, x, z, h, *_ in w['cranes']:                                                     # the apron behind each quay crane stays clear
    if k == 0 and inside(x / 10, z / 10): a = axis(h / 10); mark(*block(x / 10 - a[0] * 25, z / 10 - a[1] * 25, *a, 90, 115, 3.))
SK = np.array([(x / 10, z / 10, h / 10) for g, x, z, h, *_ in w['stacks']]); nb = 0; yr = random.Random(7)
for y in w['yards']:
    q = Polygon(list(zip(y[::2], y[1::2]))).buffer(0)
    if q.is_empty or not inside(q.centroid.x, q.centroid.y) or q.area < 4000 or laid.contains(q.centroid): continue
    c = q.centroid
    if not len(SK): continue
    k = np.argmin(np.hypot(SK[:, 0] - c.x, SK[:, 1] - c.y)); d = SK[k, 2] if np.hypot(SK[k, 0] - c.x, SK[k, 1] - c.y) < 1500 else rect(q.minimum_rotated_rectangle)[2]
    u = np.array(axis(d)); n_ = np.array([-u[1], u[0]]); P = np.array(q.exterior.coords); A, Bn = P @ u, P @ n_; top = 5 if c.x < -20000 else 4
    for b in np.arange(Bn.min() + 10, Bn.max() - 10, 23.6):
        for a in np.arange(A.min() + 40, A.max() - 40, 90.6):
            x, z = u * a + n_ * b
            if not q.contains(Point(x, z)): continue
            ok = lambda x, z, l: (lambda px, pz: (look(L, px, pz) == 1).all() and not np.isin(look(B, px, pz), (1, 3, 4)).any() and (look(B, px, pz) == 2).mean() <= .04 and not look(O, px, pz).any())(*block(x, z, *u, 16.5, l))
            put_ = [(6, x, z)] if ok(x, z, 77) else []
            if not put_ or yr.random() > .85: continue
            for g_, x, z in put_:
                w['stacks'].append([g_, round(x * 10), round(z * 10), round(d * 10) % 3600, max(1, top - (yr.random() < .35) - (yr.random() < .2)), yr.randrange(1000)]); mark(*block(x, z, *u, 16.5, g_ * 12.8 + 1)); nb += 1
            if yr.random() < .17: w['cranes'].append([3, round(x * 10), round(z * 10), round(d * 10) % 3600, 0 if c.x < -20000 else 1, 0])
w['est']['typical container blocks'] = nb; print('container blocks', nb, flush=True)
# ---- the measurement, 2 m cells
ob = np.load(raw('openb.npz')); ox, oy = int(ob['x0']), int(ob['y1']); Tf = Transformer.from_crs(4326, 32648, always_xy=True); Ti = Transformer.from_crs(32648, 4326, always_xy=True)
e0, n0 = Tf.transform(*to_ll(X0, 9000)[::-1]); e1, n1 = Tf.transform(*to_ll(XE, Z0)[::-1])
c0, c1, r0, r1 = int((e0 - ox) / 2) - 50, int((e1 - ox) / 2) + 50, int((oy - n1) / 2) - 50, int((oy - n0) / 2) + 50
c0, r0 = max(c0, 0), max(r0, 0)
H = ob["h"][r0:r1, c0:c1] / 10.; P = ob['p'][r0:r1, c0:c1]
def xz(rr, cc):
    e, n = ox + (c0 + np.asarray(cc) + .5) * 2, oy - (r0 + np.asarray(rr) + .5) * 2; lat_lon = Ti.transform(e, n); return to_xz(lat_lon[1], lat_lon[0])
# ---- tanks: round blobs, one tank each
lab, n = nd.label((H >= 5) & (P >= 20)); objs = nd.find_objects(lab); near = [(x / 10, z / 10, r / 10) for _, x, z, r, _ in w['tanks']]; T = np.array(near)
gone, new, cut_units = set(), 0, []
GB = [b for b in tb if b[0] == 'g']; GX = np.array([(sum(tb[b][1]['p'][0::2]) / len(tb[b][1]['p']) * 2 / 10 + tb[b][0][0], sum(tb[b][1]['p'][1::2]) / len(tb[b][1]['p']) * 2 / 10 + tb[b][0][1]) for b in GB]).reshape(-1, 2)
cut = lambda x, z, r: [u for u in w['units'] if u not in cut_units and (u[0] / 10 - x) ** 2 + (u[1] / 10 - z) ** 2 < (r * .9) ** 2]
for k, s in enumerate(objs):
    m = lab[s] == k + 1; a = m.sum() * 4.
    if a < 60 or a > 12000: continue
    rr, cc = np.nonzero(m); cy, cx = rr.mean(), cc.mean(); dm = np.sqrt(((rr - cy) ** 2 + (cc - cx) ** 2).max()) * 2 + 1
    if a / (math.pi * dm * dm) < .74: continue
    x, z = xz(cy + s[0].start, cx + s[1].start); x, z = float(x), float(z); r = math.sqrt(a / math.pi)
    if not inside(x, z) or look(L, x, z) != 1 or look(B, x, z) in (2, 3, 4): continue
    if len(T) and (np.hypot(T[:, 0] - x, T[:, 1] - z) < T[:, 2] + r * .6).any(): continue
    hh = H[s][m]; h = float(np.percentile(hh, 70)); pr = float(P[s][m].mean())
    if h < 5 or h > 40 or pr < 25: continue
    px, pz = block(x, z, 1, 0, 2 * r, 2 * r)
    # a tank fill.py drew as a building or a structure gives way
    c = cut(x, z, r)
    if not c and look(O, px, pz).mean() > .35: continue
    g = [GB[q] for q in np.flatnonzero(np.hypot(GX[:, 0] - x, GX[:, 1] - z) < r)] if len(GX) else []
    if (look(B, px, pz) == 1).mean() > .3 and not g: continue
    cut_units += c
    gone.update(g)
    q = random.Random(k); gas = False
    kind = 0 if r > 17 and q.random() < .62 else 2 if r < 9 and q.random() < .4 else 3 if 5 < r < 12 and h > 1.6 * r and q.random() < .3 else 1
    w['tanks'].append([kind, round(x * 10), round(z * 10), round(r * 10), round(min(h, 26) * 10)]); mark(px, pz); new += 1
c = take_out('units', lambda u: u in cut_units); typ['units'] = [len(w['units']), c]
w['est']['measured tanks'] = new; w['gone'] = sorted(gone); print('tanks', new, 'units cut', len(c), 'buildings gone', len(gone))
# ---- process structures and pipe racks the survey was less sure of (fill.py takes 55% and up): tall, on industrial plots, nothing drawn there yet
lab, n = nd.label(nd.binary_opening((H >= 6) & (P >= 20), iterations=1)); objs = nd.find_objects(lab); nu = nr = 0; F = np.array([[1, 0], [0, -1]])
for k, s in enumerate(objs):
    m = lab[s] == k + 1; a = m.sum() * 4.
    if a < 50: continue
    rr, cc = np.nonzero(m); rr = rr + s[0].start; cc = cc + s[1].start
    if a > 30000: continue
    X, Z = xz(rr, cc); X = np.asarray(X); Z = np.asarray(Z); cx, cz = X.mean(), Z.mean()
    if not inside(cx, cz) or not (-22500 < cx < -9000 and cz > -900): continue                  # Jurong Island only: elsewhere a faint blob is as often a tree
    v = np.c_[X - cx, Z - cz]; ev, vec = np.linalg.eigh(np.cov(v.T)); u = vec[:, 1]; nn = vec[:, 0]
    a_ = v @ u; b_ = v @ nn; l = np.percentile(a_, 98) - np.percentile(a_, 2) + 2; wd = np.percentile(b_, 98) - np.percentile(b_, 2) + 2
    hh = H[rr, cc]; h = float(np.percentile(hh, 75)); d = math.degrees(math.atan2(u[0], -u[1])) % 180
    if wd < 3 or h < 6: continue
    mid = (np.percentile(a_, 98) + np.percentile(a_, 2)) / 2; cx, cz = cx + u[0] * mid + nn[0] * (np.percentile(b_, 98) + np.percentile(b_, 2)) / 2, cz + u[1] * mid + nn[1] * (np.percentile(b_, 98) + np.percentile(b_, 2)) / 2
    if wd < 13 and l / wd > 3.2 and h < 16:                                                # a rack
        p, q = np.array([cx, cz]) - u * l / 2, np.array([cx, cz]) + u * l / 2; px, pz = block(cx, cz, *u, 5, l)
        if (look(L, px, pz) == 1).all() and not np.isin(look(B, px, pz), (1, 4)).any() and look(O, px, pz).mean() < .1:
            w['pipes'].append([round(v * 10) for v in (*p, *q)]); mark(px, pz); nr += 1
        continue
    if a / (l * wd) < .35: continue                                                         # a tangle of several: leave it
    pieces = max(1, round(l / 70)); l_ = l / pieces
    for e in range(pieces):
        ex, ez = cx + u[0] * (e + .5 - pieces / 2) * l_, cz + u[1] * (e + .5 - pieces / 2) * l_
        for f in (1, .85, .7):
            px, pz = block(ex, ez, *u, wd * f, l_ * f)
            if (look(L, px, pz) == 1).all() and not np.isin(look(B, px, pz), (1, 4)).any() and not look(O, px, pz).any(): break
        else: continue
        w['units'].append([round(ex * 10), round(ez * 10), round(d * 10), round(min(wd, l_) * f * 10), round(max(wd, l_) * f * 10), round(min(h, 60) * 10)] if wd <= l_ else [round(ex * 10), round(ez * 10), round((d + 90) % 180 * 10), round(l_ * f * 10), round(wd * f * 10), round(min(h, 60) * 10)]); mark(px, pz); nu += 1
w['est']['measured structures'] = nu; w['est']['measured pipe racks'] = nr; print('structures', nu, 'racks', nr)
# ---- lorries backed up to the long sides of big sheds, TYPICAL
lorries = [*sheds]; lr = random.Random(11)
for bid, (o, b) in sorted(tb.items()):
    p = b['p']; blank = estate(o, p)
    if not (b.get('f') in ('factory', 'warehouse') or b.get('k') in ('industrial', 'warehouse') or blank): continue
    g = Polygon([(o[0] + p[k] / 10, o[1] + p[k + 1] / 10) for k in range(0, len(p), 2)])
    if not g.is_valid or g.area < (800 if blank else 1500) or not inside(g.centroid.x, g.centroid.y): continue
    c = np.array(g.minimum_rotated_rectangle.exterior.coords)[:4]
    for e in range(4):
        a_, b_ = c[e], c[(e + 1) % 4]; l = math.dist(a_, b_)
        if l < (24 if blank else 40) or lr.random() < .45: continue
        u = (b_ - a_) / l; nn = np.array([u[1], -u[0]])
        if g.contains(Point(*((a_ + b_) / 2 + nn * 3))): nn = -nn
        for s_ in np.arange(14, l - 14, 7.5):
            if lr.random() > .22: continue
            q = a_ + u * s_ + nn * 10.5; px, pz = block(*q, *nn, 3.5, 18)
            if (look(L, px, pz) != 1).any() or np.isin(look(B, px, pz), (1, 3, 4)).any() or look(O, px, pz).any(): continue
            lorries.append([round(q[0] * 10), round(q[1] * 10), round(math.degrees(math.atan2(nn[0], -nn[1])) % 360 * 10)]); mark(px, pz)
w['lorries'] = lorries; w['est']['typical parked lorries'] = len(lorries); print('lorries', len(lorries), flush=True)
# ---- turf: ground of works that is green in the satellite picture (Sentinel-2, 13 m), so what the map calls industrial is not all concrete
sat = Image.open(OUT / 'base.webp').convert('RGB'); bx, bz, bw, bh = -28170, -20940, 54390, 35250; g_ = sat.crop([round(v) for v in ((X0 - bx) / bw * sat.width, (Z0 - bz) / bh * sat.height, (X0 + NX * C - bx) / bw * sat.width, (Z0 + NZ * C - bz) / bh * sat.height)])
g_ = np.array(g_.resize((NX, NZ), Image.BILINEAR)).astype(np.int16); green = (g_[..., 1] - (g_[..., 0] + g_[..., 2]) / 2 > 7) & (g_[..., 1] - g_[..., 0] > 1); works_ = works_ == 1; own = nd.binary_dilation(np.isin(B, (1, 2, 4)) | (O == 1), iterations=2)
T3 = (green & works_ & (L == 1) & ~own); hh, ww = NZ // 3 * 3, NX // 3 * 3; T3 = T3[:hh, :ww].reshape(hh // 3, 3, ww // 3, 3).mean((1, 3)) > .5; cells_ = []
for j in np.flatnonzero(T3.any(1)):
    d = np.flatnonzero(np.diff(np.r_[False, T3[j], False].astype(int))); cells_ += [sbox(X0 + a_ * 12, Z0 + j * 12, X0 + b_ * 12, Z0 + j * 12 + 12.01) for a_, b_ in zip(d[::2], d[1::2])]
turf = [q.simplify(5) for q in polys(unary_union(cells_).buffer(7).buffer(-13).buffer(6)) if q.area > 1500]
w['turf'] = [[[round(v) for c in np.array(r_.coords)[:-1] for v in c] for r_ in (q.exterior, *[h for h in q.interiors if Polygon(h).area > 800])] for q in turf]; print('turf', len(turf), 'fields', round(sum(q.area for q in turf) / 1e6, 2), 'km2', flush=True)
# ---- small plant between the measured structures of Jurong Island, TYPICAL: in the satellite picture that ground is built up edge to edge. x, z, heading, kind
free = works_ & (L == 1) & (B == 0) & (O == 0) & ~green; room = nd.distance_transform_edt(free) * C; ir = random.Random(41); FILL = ((12, 16), (12, 16), (13.5, 44), (11, 15), (10, 16), (12, 18), (10, 34), (9, 30)); infill = []
print('plant moved off the canals', piers.dry(w['units']), flush=True)
U_ = np.array([(u[0] / 10, u[1] / 10, u[2] / 10) for u in w['units']]); KU = cKDTree(U_[:, :2])
for j in range(0, NZ - 8, 8):
    for i in range(0, NX - 8, 8):
        x, z = X0 + i * C, Z0 + j * C
        if not (-21000 < x < -13000 and -900 < z < 7200): continue
        c_ = room[j:j + 8, i:i + 8]
        if c_.max() < 10 or ir.random() > .5: continue
        a_, b_ = np.unravel_index(c_.argmax(), c_.shape); x, z = X0 + (i + b_ + .5) * C, Z0 + (j + a_ + .5) * C; dd, k = KU.query((x, z))
        if dd > 420: continue
        kind = ir.choice((0, 0, 0, 1, 1, 2, 3, 4, 5, 6, 6, 7, 7, 7)); h = (U_[k][2] + 90 * (ir.random() < .3)) % 180; wd, l_ = FILL[kind]; px, pz = block(x, z, *axis(h), wd + 5, l_ + 5, 3.)
        if look(free, px, pz).all() and not look(O, px, pz).any(): infill.append([round(x * 10), round(z * 10), round(h * 10), kind]); mark(px, pz)
w['infill'] = infill; w['est']['typical small plant between measured structures'] = len(infill); print('infill', len(infill), flush=True)
# ---- goods in the open yards of works and stores, TYPICAL: lorries and trailers in lines, boxes, pipe and steel, pallets, skips. x, z, heading, kind, rows, columns
SHAPE = ((3.4, 11), (3.3, 15), (5.4, 13.6), (6, 13.5), (6, 7.5), (4.2, 9), (2.6, 5.3)); free = works_ & (L == 1) & (B == 0) & (O == 0) & ~green; room = nd.distance_transform_edt(free) * C; goods = []; gr = random.Random(23)
near_b = [(o[0] + b['p'][0] / 10, o[1] + b['p'][1] / 10, b['p']) for o, b in tb.values() if len(b['p']) >= 8]; KT = cKDTree([q[:2] for q in near_b])
for j in range(0, NZ - 11, 11):
    for i in range(0, NX - 11, 11):
        c_ = room[j:j + 11, i:i + 11]
        if c_.max() < 6: continue
        a_, b_ = np.unravel_index(c_.argmax(), c_.shape); x, z = X0 + (i + b_ + .5) * C, Z0 + (j + a_ + .5) * C; ji = -19600 < x < -14300 and 900 < z < 6600; es = E[j + a_, i + b_] == 1
        if (c_.max() < 11 and not es) or gr.random() > (.16 if ji else .5 if es else .23): continue
        p = near_b[KT.query((x, z))[1]][2]; e = max(((p[k + 2] - p[k], p[k + 3] - p[k + 1]) for k in range(0, len(p) - 2, 2)), key=lambda v: math.hypot(*v)); h = (math.degrees(math.atan2(e[0], -e[1])) + (90 if gr.random() < .5 else 0)) % 360
        kind = gr.choice((3, 3, 4, 5, 5) if ji else (0, 0, 1, 2, 2, 3, 4, 4, 5, 6, 6, 6, 6, 6) if es else (0, 0, 0, 1, 1, 2, 2, 3, 4, 4, 5, 6, 6)); wd, dp = SHAPE[kind]; m = float(c_.max()); ax = axis(h)
        for rows_, cols in ((2, 22), (2, 14), (1, 20), (1, 13), (1, 9), (1, 6), (1, 4)) if kind == 6 else ((3, 8), (2, 9), (2, 6), (1, 9), (1, 6), (1, 4), (1, 2)):
            if min(rows_ * dp, cols * wd) > 2.2 * m + 6 or (ji and rows_ * cols > 6): continue
            px, pz = block(x, z, *ax, cols * wd + 2, rows_ * dp + 2, 3.)
            if look(free, px, pz).all() and not look(O, px, pz).any(): goods.append([round(x * 10), round(z * 10), round(h * 10) % 3600, kind, rows_, cols]); mark(px, pz); break
goods += shipyards.lay(w); w['goods'] = goods; w['piers'] = piers.lay(); w['aprons'] = piers.masts(w); w['est']['typical groups of goods in works yards'] = len(goods); print('goods', len(goods), 'things', sum(g[4] * g[5] for g in goods), flush=True)
# ---- ground of the plots, TYPICAL: a bund round each group of tanks with a low wall, a plot road round bunds and plant, grass verges between
RT = shapely.STRtree(roads); print('roads', flush=True)
fix = lambda g: shapely.set_precision(shapely.make_valid(g), .1)
tk = [(x / 10, z / 10, r / 10) for _, x, z, r, _ in w['tanks'] if inside(x / 10, z / 10)]
par = list(range(len(tk)))
def root(i):
    while par[i] != i: par[i] = par[par[i]]; i = par[i]
    return i
TK = np.array(tk)
for i, (x, z, r) in enumerate(tk):
    for j in np.flatnonzero(np.hypot(TK[:, 0] - x, TK[:, 1] - z) < TK[:, 2] + r + 22): par[root(i)] = root(int(j))
groups = {}
for i in range(len(tk)): groups.setdefault(root(i), []).append(tk[i])
bunds = []
for g in groups.values():
    if len(g) < 2 and g[0][2] < 14: continue
    bunds.append(unary_union([Point(x, z).buffer(r + 5, 8) for x, z, r in g]).minimum_rotated_rectangle.buffer(2, join_style=2))
def box_(x, z, d, wd, l):
    a = axis(d); n = (-a[1], a[0]); return Polygon([(x + a[0] * s * l / 2 + n[0] * t * wd / 2, z + a[1] * s * l / 2 + n[1] * t * wd / 2) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
plant_ = [box_(u[0] / 10, u[1] / 10, u[2] / 10, u[3] / 10 + 8, u[4] / 10 + 8) for u in w['units'] if inside(u[0] / 10, u[1] / 10)]
plant_ += [box_(v[0] / 10, v[1] / 10, v[2] / 10, FILL[v[3]][0] + 6, FILL[v[3]][1] + 6) for v in infill]
plant_ += [box_(p[0] / 10, p[1] / 10, p[2] / 10, 54, 76) for p in w['plant'] if inside(p[0] / 10, p[1] / 10)]
works = []
for p in polys(fix(unary_union(plant_).buffer(14, join_style=2).buffer(-10, join_style=2))):
    q = p.minimum_rotated_rectangle
    if p.area > 2500 and p.area / q.area > .55: works.append(q)
plots = []
def rect(q):
    c = np.array(q.exterior.coords)[:4]; e0, e1 = c[1] - c[0], c[2] - c[1]; a, b = np.linalg.norm(e0), np.linalg.norm(e1)
    u, l, wd = (e0 / a, a, b) if a >= b else (e1 / b, b, a); return q.centroid.x, q.centroid.y, math.degrees(math.atan2(u[0], -u[1])) % 180, wd, l
def fits(x, z, d, wd, l, m=0):
    q = box_(x, z, d, wd + 2 * m, l + 2 * m); return not len(RT.query(q, 'intersects'))
for bund, qs in ((1, bunds), (0, works)):
    for q in qs:
        x, z, d, wd, l = rect(q)
        for f in (1, .94, .88, .8):
            if fits(x, z, d, wd * f, l * f): break
        else:
            if bund: continue
            f = 1
        wd, l = wd * f, l * f
        if wd < 12 or l < 12 or wd * l > 250000: continue
        mg = next((m for m in (22, 16, 10, 5) if fits(x, z, d, wd, l, m)), 0); mr = 13 if mg >= 16 else 0
        fl = int(rnd.choice([0, 0, 2, 3], p=[.3, .15, .35, .2])) if bund else int(rnd.choice([2, 3], p=[.7, .3]))
        plots.append([round(x * 10), round(z * 10), round(d * 10), round(wd * 10), round(l * 10), fl + 4 * bund, mg, mr])
w['plots'] = plots; nb = sum(p[5] >= 4 for p in plots)
w['est']['typical bunds'] = nb; w['est']['typical plot grounds'] = len(plots) - nb
b = gzip.compress(dumps(w), 9, mtime=0); W_.write_bytes(b); UNDO.write_bytes(gzip.compress(dumps(dict(of=sha(b), typ=typ)), 9, mtime=0)); print('bunds', nb, 'of', len(bunds), 'works', len(works), 'works', len(plots) - nb, 'working.bin', len(b) // 1024, 'KB')
