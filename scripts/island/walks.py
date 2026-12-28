"""Heights and kinds of the footbridges and boardwalks: patches `y` and `bk` of the foot bridges in public/island/t/*.gz, and nothing else.
network.py lifts every bridge like a road flyover: 5.2 m over any water, 5.6 m a layer over land. That is right where people cross a road or a
railway, and wrong for the rest. Here a boardwalk keeps low over mud and water, a floating one lies on it, and a small bridge runs from bank to bank.
`bk`: 1 boards on posts, 2 steel grating on posts, 3 floating, 4 concrete planks on posts. Without it, a slab from bank to bank. Run after tiles.py and before lift.py and reeds.py: it puts back what those two changed, so run them again after it, in that order.
    python scripts/island/walks.py [--dry]"""
import sys
from collections import Counter, defaultdict
from multiprocessing import get_context
import shapely, shapely.ops
from shapely import STRtree
from common import *
from network import solve
from tiles import deck

FOOT = {'footway', 'path', 'steps', 'pedestrian', 'cycleway', 'track', 'bridleway'}
WET = {'water', 'river', 'canal', 'basin', 'lake', 'reservoir', 'dock'}
OVER_WATER, OVER_LAND, AFLOAT = 1.15, .55, .45   # metres from the water, or the ground, to the top of the boards. Judged from photos of 12 boardwalks

def terrain():
    # As the game reads it (Ground.height): dry corners only, never under 1.6.
    m = json.loads((OUT / 'index.json').read_text())['terrain']; H = np.frombuffer(gzip.decompress((OUT / m['file']).read_bytes()), '<i2').reshape(m['nz'], m['nx']) * m['unit']
    def at(x, z):
        u = np.clip((np.asarray(x, float) - m['x0']) / m['cell'], 0, m['nx'] - 1.001); v = np.clip((np.asarray(z, float) - m['z0']) / m['cell'], 0, m['nz'] - 1.001)
        i, j = u.astype(int), v.astype(int); f, g = u - i, v - j; s = w = 0
        for a, q in ((H[j, i], (1 - f) * (1 - g)), (H[j, i + 1], f * (1 - g)), (H[j + 1, i], (1 - f) * g), (H[j + 1, i + 1], f * g)): s = s + np.where(a > .5, a * q, 0); w = w + np.where(a > .5, q, 0)
        return np.where(w > .001, np.maximum(1.6, s / np.maximum(w, 1e-9)), 1.8)
    return at

def main():
    o, L, wl, old = load('osm'), load('land'), load('water'), load('decks'); ways = load('raw_ways')[1]; land = L['land']; shapely.prepare(land); G = terrain()
    tags = lambda i: ways.get(int(i[1:].split('-')[0]), ({},))[0]
    foot = [r for r in o['r'] if r['br'] and not r['tn'] and r['k'] in FOOT and r['id'] in old]
    # What has to pass underneath: roads and rails that lie lower. Service lanes count, other paths do not.
    under = [(r['g'], r['ly'], r['w']) for r in o['r'] if r['k'] not in FOOT and not r['tn'] and r['k'] != 'corridor'] + [(v['g'], v.get('ly') or 0, 8) for v in o['v'] if not v['under']]
    T = STRtree([u[0] for u in under])
    def crosses(r):
        g = r['g']; inner = g if g.length < 6 else shapely.ops.substring(g, 1.5, g.length - 1.5)
        return any(under[k][1] < max(1, r['ly']) for k in T.query(inner, 'intersects'))
    high = {r['id'] for r in foot if crosses(r)}
    # A ramp or stair that leads up to such a crossing belongs to it.
    at = defaultdict(list)
    for r in foot:
        for n in (r['refs'][0], r['refs'][-1]): at[n].append(r['id'])
    by = {r['id']: r for r in foot}
    # Called floating, but photos show it on concrete posts, about 1.5 m over the lake.
    POSTS = {'w1052026594': 1.5, 'w1052026595': 1.5}
    def kind(r):
        t = tags(r['id']); s = t.get('surface') or ''
        if r['id'].split('-')[0] in POSTS: return 1
        if t.get('bridge:structure') == 'floating' or 'Float' in (t.get('name') or ''): return 3
        if s == 'metal': return 2
        if t.get('bridge') == 'boardwalk' and ('concrete' in s or 'paving' in s): return 4
        if t.get('bridge') in ('boardwalk', 'low_water_crossing') or s == 'wood' or 'oardwalk' in (t.get('name') or ''): return 1
        return 0
    K = {r['id']: kind(r) for r in foot}
    todo = [i for i in high]
    while todo:
        i = todo.pop()
        for n in (by[i]['refs'][0], by[i]['refs'][-1]):
            for j in at[n]:
                if j not in high and not K[j] and by[j]['g'].length < 90: high.add(j); todo.append(j)
    low = [r for r in foot if r['id'] not in high]; R = {r['id']: r for r in low}
    fixed = {n for r in o['r'] if not r['br'] and not r['tn'] and r['ly'] >= 0 for n in r['refs']}
    # Where a low walk joins a high one, the high one decides.
    joint = {n: float(old[i][1][0 if k == 0 else -1]) for i in high for k, n in ((0, by[i]['refs'][0]), (1, by[i]['refs'][-1]))}
    wet = [(p, wl.get(a['id'], 0.)) for a in o['a'] if a['k'] in WET and not a['under'] for p in polys(a['g'])]; WT = STRtree([p for p, _ in wet])
    store = {}
    def target(X, W, fix):
        g = G(X[:, 0], X[:, 1]); water = np.where(shapely.contains_xy(land, X[:, 0], X[:, 1]), np.nan, 0.)
        for a, b in WT.query(shapely.points(X), 'within').T: water[a] = np.nanmax([water[a], wet[b][1]])
        k = np.zeros(len(X), int)
        for wid, _, ns in W: k[ns] = np.maximum(k[ns], K[wid])
        afloat = ~np.isnan(water); base = np.where(afloat, np.nan_to_num(water), g)
        y = np.where(afloat, base + np.where(k == 3, AFLOAT, OVER_WATER), g + OVER_LAND); y = np.where(fix, np.where(afloat, np.maximum(base + .6, np.minimum(g, base + 2.2)), g + .02), y)
        for wid, _, ns in W:
            if wid.split('-')[0] in POSTS: ns = np.asarray(ns); m = afloat[ns] & ~np.asarray(fix)[ns]; y[ns[m]] = base[ns[m]] + POSTS[wid.split('-')[0]]
        store.update(g=g, water=water, k=k, floor=np.where(afloat, base + np.where(k == 3, AFLOAT, .7), g + .04)); return y
    refs = {}
    decks, y, X = solve([(r['id'], r['refs'], np.array(r['g'].coords)) for r in low], fixed | set(joint), target, 9., 0)
    # Heights along each way: boards ease between their target and the ends, a slab runs straight from end to end with a slight rise.
    fl = {(round(float(a), 2), round(float(b), 2)): n for n, (a, b) in enumerate(X)}; out = {}; top = {}
    for r in low:
        for n, p in zip((r['refs'][0], r['refs'][-1]), (r['g'].coords[0], r['g'].coords[-1])):
            i = fl.get((round(p[0], 2), round(p[1], 2)))
            if i is not None and n in joint and n not in fixed: y[i] = joint[n]
    def walk(kinds):
        for wid, (l, _) in decks.items():
            if bool(K[wid]) != kinds: continue
            q = np.asarray(l.coords); ix = [fl[round(float(a), 2), round(float(b), 2)] for a, b in q]; d = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; Ln = d[-1] or 1
            e0, e1 = y[ix[0]], y[ix[-1]]
            if K[wid]:
                v = y[ix].copy(); slope = 1 / 8 if K[wid] != 3 else 1 / 5
                v = np.minimum(np.maximum(v, np.maximum(e0 - d * slope, e1 - (Ln - d) * slope)), np.minimum(e0 + d * slope, e1 + (Ln - d) * slope)) if abs(e0 - e1) < Ln * slope else e0 + (e1 - e0) * d / Ln
                f = store['floor'][ix].copy(); f[[0, -1]] = -99; v = np.maximum(v, f)
                for _ in range(2): v[1:-1] = np.maximum(f[1:-1], (v[:-2] + 2 * v[1:-1] + v[2:]) / 4)
            else:
                free = [n not in fixed and n not in joint and len(at[n]) < 2 for n in (R[wid]['refs'][0], R[wid]['refs'][-1])]
                if free[0]: e0 = e1
                if free[1]: e1 = e0
                f = store['floor'][ix].copy(); f[[0, -1]] = -99; s = d / Ln; v = np.maximum(e0 + (e1 - e0) * s + min(.9, .02 * Ln) * 4 * s * (1 - s), f)
            out[wid] = (l, v)
    walk(True); walk(False)
    c = Counter('high' if r['id'] in high else ('slab', 'boards', 'grating', 'floating', 'planks')[K[r['id']]] for r in foot); print('foot bridges', len(foot), dict(c))
    lift = np.concatenate([v - np.where(np.isnan(store['water'][ix]), store['g'][ix], store['water'][ix]) for wid, (l, v) in out.items() for ix in [[fl[round(float(a), 2), round(float(b), 2)] for a, b in np.asarray(l.coords)]] if not np.isnan(store['water'][ix]).all()])
    print('low ones that touch water, deck above it or the ground: 5/50/95 %', np.percentile(lift, [5, 50, 95]).round(2))
    global JOB; JOB = (out, K)
    with get_context('fork').Pool(6) as pool: rows = pool.map(patch, sorted((OUT / 't').glob('*.gz')), chunksize=40)
    print('patched', sum(rows), 'pieces in', sum(n > 0 for n in rows), 'tiles')
def patch(f):
    out, K = JOB; t = json.loads(gzip.decompress(f.read_bytes())); n = 0
    for r in t.get('r', []):
        if r['id'] not in out or 'y' not in r: continue
        q = deck(None, out[r['id']], t['i'] * TILE, t['j'] * TILE, r['p']); k = K[r['id']]
        if q == r['y'] and r.get('bk', 0) == k: continue
        r['y'] = q; r.pop('bk', None); n += 1
        if k: r['bk'] = k
    if n and '--dry' not in sys.argv: write_gz(f, dumps(t))
    return n
if __name__ == '__main__': main()
