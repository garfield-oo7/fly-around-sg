"""Where Changi's apron floodlights stand: along the terminals and piers, 34 m out, wherever there is apron. A photo from the air (2010, 22:27) shows the light
hugging the piers and the apron beyond nearly dark. TYPICAL spacing, not surveyed; the outlines are the map's. Called by plots.py, which puts the list in working.bin as `piers`: x, z, x, z, ... in metres."""
import glob, hashlib, sys
from common import *
from shapely import union_all
from shapely.geometry import Polygon, Point
from shapely.prepared import prep
def lay(step=36., out=34.):
    ap, bl = [], []
    for f in sorted(glob.glob(str(OUT / 't/*.gz'))):
        i, j = map(int, Path(f).stem.split('_'))
        if not (21 <= i <= 36 and -29 <= j <= -5): continue
        d = json.loads(gzip.open(f).read()); ring = lambda p: Polygon([(i * TILE + p[k] / 10, j * TILE + p[k + 1] / 10) for k in range(0, len(p), 2)]).buffer(0)
        ap += [ring(a['p']) for a in d.get('a', []) if a['k'] == 'apron' and len(a['p']) > 5]; bl += [ring(b['p']) for b in d.get('b', []) if len(b['p']) > 5 and b.get('m', 0) < 50]
    A, B = prep(union_all(ap).buffer(1)), union_all([b for b in bl if b.area > 300]); near = prep(B.buffer(out - 6)); r = []
    for g in getattr(B.buffer(out), 'geoms', [B.buffer(out)]):
        for line in (g.exterior, *g.interiors):
            n = max(1, round(line.length / step))
            for k in range(n):
                p = line.interpolate((k + .5) / n, normalized=True)
                if A.contains(p) and not near.contains(p): r += [round(p.x), round(p.y)]
    return r
def masts(w):
    """The tall masts themselves, x, z, heading of the light, height in metres: near a wall where there is one, between the stands, off every taxi line and clear of wings. First along the
    buildings, then for each parked aircraft still in the dark. The jets at the gates come from gates.json (node scripts/island/gates.mjs). TYPICAL, not surveyed."""
    gates = [[k, x * 10, z * 10, h * 10, -1] for k, x, z, h in json.loads((RAW / 'gates.json').read_text())]; stands = [*w['planes'], *gates]
    from shapely import STRtree
    from shapely.geometry import LineString
    ap, bl = [], []
    for f in sorted(glob.glob(str(OUT / 't/*.gz'))):
        i, j = map(int, Path(f).stem.split('_')); near_ = any(abs(p[1] / 10 - (i + .5) * TILE) < 700 and abs(p[2] / 10 - (j + .5) * TILE) < 700 for p in stands if p[0] < 4)
        if not near_: continue
        d = json.loads(gzip.open(f).read()); ring = lambda p: Polygon([(i * TILE + p[k] / 10, j * TILE + p[k + 1] / 10) for k in range(0, len(p), 2)]).buffer(0)
        ap += [ring(a['p']) for a in d.get('a', []) if a['k'] == 'apron' and len(a['p']) > 5]; bl += [ring(b['p']) for b in d.get('b', []) if len(b['p']) > 5]
    A = union_all(ap).buffer(1); inside = prep(A); B = union_all(bl); BT = STRtree(bl); tx = []
    for t in w['taxi']:
        c = np.cumsum(np.array(t[:len(t) // 2 * 2]).reshape(-1, 2), 0) / 10
        if len(c) > 1: tx.append(LineString(c))
    TT = STRtree(tx); wings, nose = [], []
    for k, x, z, h, s in stands:
        X, Z, a = x / 10, z / 10, math.radians(h / 10); f = np.array([math.sin(a), -math.cos(a)]); r = np.array([math.cos(a), math.sin(a)]); L, W = ((33, 31), (20, 18), (13, 12), (20, 20))[k] if k < 4 else (8, 8); c = np.array([X, Z])
        wings.append(union_all([LineString([c + f * L, c - f * L]).buffer(4), LineString([c + r * W - f * L * .35, c + f * L * .1, c - r * W - f * L * .35]).buffer(4)]))
        if s == -1: wings += [LineString([c + f * (L - 11) + r * 4 * e, c + f * (L - 4) + r * 9 * e, c + f * (L + 14) + r * 11 * e]).buffer(2.5) for e in (-1, 1)]                                  # its air bridge, on either side
        if k < 4: nose.append((c, f, r, L, W, (28, 23, 16, 28)[k]))
    WT = STRtree(wings); far = lambda T, g, p: p.distance(g[T.nearest(p)]); got = []; free = lambda p, d: all(math.hypot(p.x - g[0], p.y - g[1]) > d for g in got)
    def ok(p, taxi, wing, wall): return far(TT, tx, p) >= taxi and far(WT, wings, p) >= wing and far(BT, bl, p) >= wall
    def put(p, H): c = min((n[0] for n in nose), key=lambda c: math.hypot(c[0] - p.x, c[1] - p.y)); got.append((p.x, p.y, math.degrees(math.atan2(c[0] - p.x, -(c[1] - p.y))) % 360, H))
    big = union_all([b for b in bl if b.area > 300]).buffer(9); cand = []
    for g in getattr(big, 'geoms', [big]):
        n = max(1, round(g.exterior.length / 8))
        for k in range(n):
            p = g.exterior.interpolate((k + .5) / n, normalized=True)
            if inside.contains(p) and ok(p, 16, 5, 6) and min(math.hypot(p.x - c[0][0], p.y - c[0][1]) for c in nose) < 90: cand.append(p)
    for p in sorted(cand, key=lambda p: -min(40, far(TT, tx, p)) - min(20, far(WT, wings, p))):
        if free(p, 74): put(p, 25)
    for c, f, r, L, W, H in nose:
        if any(math.hypot(c[0] - g[0], c[1] - g[1]) < 88 for g in got): continue
        best = None
        for e in range(0, 60, 6):
            for t in range(-54, 55, 6):
                q = c + f * (L + 5 + e) + r * t; p = Point(*q)
                if ok(p, 20, 7, 5) and free(p, 48) and (best is None or e + abs(t) * .5 < best[0]): best = (e + abs(t) * .5, p)
        if best: put(best[1], H)
    return [round(v) for g in got for v in g]
def dry(units):
    """Plant that hangs over a canal steps back to the bank: the shortest move, up to 24 m, that leaves its whole outline on dry ground. How many moved."""
    wet = []
    for i, j in {(math.floor((u[0] / 10 + a) / TILE), math.floor((u[1] / 10 + b) / TILE)) for u in units for a in (-40, 40) for b in (-40, 40)}:
        f = OUT / f't/{i}_{j}.gz'
        if f.exists(): wet += [Polygon([(i * TILE + a['p'][k] / 10, j * TILE + a['p'][k + 1] / 10) for k in range(0, len(a['p']), 2)]).buffer(0) for a in json.loads(gzip.open(f).read()).get('a', []) if a['k'] in ('canal', 'river', 'drain', 'dock') and len(a['p']) > 5]
    from shapely import STRtree
    T = STRtree(wet); n = 0
    def over(u, dx, dz):
        a = math.radians(u[2] / 10); f, r = (math.sin(a), -math.cos(a)), (math.cos(a), math.sin(a)); W_, L_ = u[3] / 20, u[4] / 20; g = Polygon([(u[0] / 10 + dx + f[0] * L_ * p + r[0] * W_ * q, u[1] / 10 + dz + f[1] * L_ * p + r[1] * W_ * q) for p, q in ((1, 1), (1, -1), (-1, -1), (-1, 1))])
        return sum(wet[t].intersection(g).area for t in T.query(g))
    for u in units:
        if over(u, 0, 0) < 1: continue
        for d in range(1, 25):
            m = min(((over(u, d * math.sin(a), d * math.cos(a)), a) for a in np.arange(16) * math.pi / 8))
            if m[0] < .1: u[0] += round(10 * d * math.sin(m[1])); u[1] += round(10 * d * math.cos(m[1])); n += 1; break
    return n
if __name__ == '__main__':
    p = OUT / 'working.bin'; w = json.loads(gzip.open(p).read()); w['piers'] = lay(); w['aprons'] = masts(w); print(len(w['piers']) // 2, 'floodlights', len(w['aprons']) // 4, 'masts')
    # the undo file of plots.py belongs to one working.bin: keep the two together
    pack = lambda v: gzip.compress(json.dumps(v, separators=(',', ':')).encode(), 9, mtime=0); sha = lambda b: hashlib.sha1(b).hexdigest(); u = ROOT / 'scripts/island/plots-undo.json.gz'; t = json.loads(gzip.open(u).read())
    if t['of'] != sha(p.read_bytes()): sys.exit('plots-undo.json.gz is not of this working.bin: restore both from the same commit')
    b = pack(w); p.write_bytes(b); u.write_bytes(pack({**t, 'of': sha(b)})); print(round(len(b) / 1e3, 1), 'kB')
