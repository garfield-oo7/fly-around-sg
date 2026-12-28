"""Heights for buildings the map gives none (build/heights.pkl: id -> (metres, source, storeys)).
Order: map height (t), map storeys (l), HDB record (d), Google Open Buildings 2.5D corrected against known buildings (o), estimate (e).
50 random HDB blocks lose every published figure first and are only used to measure the error."""
import csv, json, random, re, sys, time
from collections import defaultdict
from multiprocessing import get_context
import numpy as np, shapely
from pyproj import Transformer
from shapely import STRtree
from shapely.geometry import shape
from common import *
from osm import FLOOR, GUESS, SMALL

ABBR = dict(RD='ROAD', ST='STREET', AVE='AVENUE', DR='DRIVE', CRES='CRESCENT', NTH='NORTH', STH='SOUTH', CTRL='CENTRAL', LOR='LORONG', JLN='JALAN', BT='BUKIT', CL='CLOSE', UPP='UPPER', PL='PLACE', TER='TERRACE', GDNS='GARDENS', HTS='HEIGHTS', PK='PARK', KG='KAMPONG', TG='TANJONG', MKT='MARKET', SQ='SQUARE', CTR='CENTRE', PT='POINT', EST='ESTATE') | {"C'WEALTH": 'COMMONWEALTH'}
def street(s, exp):
    w = re.sub(r"[.,]", '', s.upper()).replace('SAINT ', 'ST. ').split()
    if exp: w = [ABBR.get(x, x) if not (x == 'ST' and i == 0) else 'ST' for i, x in enumerate(w)]
    return ' '.join(w).replace("SAINT", 'ST')
D = {}
def ob(k):
    """Median and 80th percentile height inside the outline, 1.5 m clear of the edge."""
    g = D['g'][k]; q = g.buffer(-1.5); q = q if q.area > 12 else g; x0, y0, x1, y1 = q.bounds; H, P = D['h'], D['p']
    c0, c1, r0, r1 = int((x0 - D['x0']) / 2), int((x1 - D['x0']) / 2) + 1, int((D['y1'] - y1) / 2), int((D['y1'] - y0) / 2) + 1
    if c0 < 0 or r0 < 0 or c1 > H.shape[1] or r1 > H.shape[0]: return (0, 0, 0, 0)
    X, Y = np.meshgrid(D['x0'] + (np.arange(c0, c1) + .5) * 2, D['y1'] - (np.arange(r0, r1) + .5) * 2); m = shapely.contains_xy(q, X, Y); h, p = H[r0:r1, c0:c1][m] / 10, P[r0:r1, c0:c1][m]
    ok = (h >= 0) & (p >= 25)
    return (float(np.median(h[ok])), float(np.percentile(h[ok], 80)), float(ok.mean()), int(ok.sum())) if ok.sum() >= 2 else (0, 0, float(ok.mean()) if len(ok) else 0, int(ok.sum()))

def main():
    t0 = time.time(); o = load('osm'); B = [b for b in o['b'] if not b['part']]; G = [b['g'] for b in B]; tree = STRtree(G)
    # ---- HDB records: by address, then by HDB's own block outlines ----
    rec = {}
    for r in csv.DictReader(open(raw('hdb.csv'))): rec[r['blk_no'].upper(), street(r['street'], True)] = r
    byblk = defaultdict(list)
    for (b, s), r in rec.items(): byblk[b].append((s, r))
    fp = json.loads(raw('hdb-buildings.geojson').read_text())['features']; H = []
    for f in fp:
        for p in polys(shape(f['geometry'])): H.append((shapely.transform(p, lambda c: np.c_[to_xz(c[:, 1], c[:, 0])]), f['properties']))
    ht = STRtree([h[0] for h in H]); hdb = {}; blk = {}
    for k, b in enumerate(B):
        best, a = None, 0
        for j in ht.query(b['g']):
            q = b['g'].intersection(H[j][0]).area
            if q > a: a, best = q, H[j]
        if best and a > .5 * min(b['g'].area, best[0].area): blk[b['id']] = best[1]['BLK_NO'].upper()
        t = b['tags']; no = (t.get('addr:housenumber') or '').upper().replace('BLK ', ''); s = street(t.get('addr:street', ''), True); r = rec.get((no, s))
        if not r and b['id'] in blk:
            c = byblk.get(blk[b['id']], [])
            if s: c = [q for q in c if q[0] == s]
            if len(c) == 1: r = c[0][1]
        if r and (b['id'] in blk or b['k'] in ('apartments', 'residential', 'parking', 'commercial', 'yes', 'retail')) and b['g'].area > 60: hdb[b['id']] = r
    # Blocks the address could not settle: the streets of the same HDB street code.
    print(f'{time.time()-t0:.0f}s HDB outlines', len(H), 'buildings on them', len(blk), 'with a record', len(hdb), flush=True)
    cnt = defaultdict(lambda: defaultdict(int))
    idc = {}
    for k, b in enumerate(B):
        if b['id'] in blk:
            j = max(ht.query(b['g']), key=lambda j: b['g'].intersection(H[j][0]).area); idc[b['id']] = H[j][1]['ST_COD']
            if b['id'] in hdb: cnt[idc[b['id']]][street(hdb[b['id']]['street'], True)] += 1
    st_of = {c: max(v, key=v.get) for c, v in cnt.items()}
    for i, c in idc.items():
        if i not in hdb and (blk[i], st_of.get(c)) in rec: hdb[i] = rec[blk[i], st_of[c]]
    print(f'{time.time()-t0:.0f}s with a record after street codes', len(hdb), flush=True)
    res = [b['id'] for b in B if b['id'] in hdb and b['id'] in blk and hdb[b['id']]['residential'] == 'Y' and b['g'].area > 200]
    random.seed(20261223); held = set(random.sample(sorted(res), 50))
    # ---- Open Buildings ----
    z = np.load(raw('openb.npz')); T = Transformer.from_crs(4326, 32648, always_xy=True)
    def utm(c): la, lo = to_ll(c[:, 0], c[:, 1]); return np.c_[T.transform(lo, la)]
    D.update(h=z['h'], p=z['p'], x0=int(z['x0']), y1=int(z['y1']), g=list(shapely.transform(np.array(G), utm)))
    with get_context('fork').Pool(12) as p: O = np.array(p.map(ob, range(len(B)), chunksize=1500))
    area = np.array([g.area for g in G]); print(f'{time.time()-t0:.0f}s Open Buildings has a height for', int((O[:, 1] > 0).sum()), 'of', len(B), flush=True)
    # A house is only a few readings wide. Houses of one estate are alike, so a small footprint takes the median reading of its like within 35 m.
    single = O[:, 1].copy(); cen = shapely.centroid(np.array(G)); sm = np.flatnonzero((area < 420) & (O[:, 1] > 0)); st = STRtree(cen[sm]); i, j = st.query(cen[sm], 'dwithin', 35); k = np.abs(np.log(area[sm[i]] / area[sm[j]])) < .7; i, j = i[k], j[k]
    order = np.lexsort((single[sm[j]], i)); i, v = i[order], single[sm[j]][order]; start = np.searchsorted(i, np.arange(len(sm))); cntn = np.bincount(i, minlength=len(sm)); med = (v[start + (cntn - 1) // 2] + v[start + cntn // 2]) / 2
    if '--single' not in sys.argv: O[sm, 1] = np.where(cntn >= 3, med, O[sm, 1])
    floors = lambda l, k: l * FLOOR.get(k, 3.) + (1.5 if l > 3 else .5)
    known = np.full(len(B), np.nan); src = [''] * len(B); lv = [None] * len(B)
    for k, b in enumerate(B):
        if b['id'] in held: continue
        if b['s'] in 'tl': known[k], src[k], lv[k] = b['h'], b['s'], b['l']
        elif b['id'] in hdb: n = int(hdb[b['id']]['max_floor_lvl']); known[k], src[k], lv[k] = floors(n, 'residential'), 'd', n
    # Correction: the typical reading at each true height, turned round. (The other way round is biased, because the large low buildings with a
    # known height are mostly blocks finished after June 2023.) Fitted on four fifths, checked on the rest.
    rng = np.random.default_rng(7); use = ~np.isnan(known) & (O[:, 1] > 0) & np.array([b['k'] not in SMALL and not b.get('po') for b in B]); test = use & (rng.random(len(B)) < .2); fit = use & ~test
    cls = np.digitize(area, [150, 400, 1500]); edges = np.r_[0, 5, 8, 11, 15, 20, 26, 33, 40, 50, 65, 90, 125, 300]; curve = {}
    for c in range(4):
        x, y = [0.], [2.5]
        for a, b in zip(edges, edges[1:]):
            m = fit & (cls == c) & (known >= a) & (known < b)
            if m.sum() >= 15 and (r := float(np.median(O[m, 1]))) > x[-1] + .3: x.append(r); y.append(float(np.median(known[m])))
        curve[c] = (x, y); print('class', c, [(round(a, 1), round(b, 1)) for a, b in zip(x, y)])
    def corr(k):
        x, y = curve[cls[k]]; v = O[k, 1]
        return float(np.interp(v, x, y)) if v <= x[-1] else y[-1] + (v - x[-1])
    err = np.array([corr(k) - known[k] for k in np.flatnonzero(test)]); kt = known[test]
    for nme, m in (('all', kt > 0), ('under 15 m', kt < 15), ('15 to 45 m', (kt >= 15) & (kt < 45)), ('over 45 m', kt >= 45)): print('Open Buildings check', nme, m.sum(), 'median abs', np.median(np.abs(err[m])).round(1), 'mean abs', np.abs(err[m]).mean().round(1), 'bias', np.median(err[m]).round(1))
    # ---- estimate: neighbours of like size within 120 m, else type and size ----
    kn = np.flatnonzero(~np.isnan(known)); kt = STRtree([G[k].centroid for k in kn]); out = {}; count = defaultdict(int); hb = {}
    for k, b in enumerate(B):
        if src[k]: h, s, l = known[k], src[k], lv[k]
        elif O[k, 1] > 0 and O[k, 2] >= .3 and b['k'] not in SMALL and b['k'] != 'construction': h, s, l = max(2.8, corr(k)), 'o', None
        else:
            h = SMALL.get(b['k']); s, l = 'e', None
            if h is None:
                q = [kn[j] for j in kt.query(G[k].centroid, 'dwithin', 120)]; q = [j for j in q if .5 < area[j] / area[k] < 2]
                h = 3.2 if area[k] < 40 else float(np.median(known[q])) if len(q) >= 3 else b['h'] if b['id'] not in held else 25.
        if s not in 'tl': h = max(h, b['m'] + 1)
        out[b['id']] = (h, s, l); count[s] += 1
    # Parts with no height of their own follow the outline.
    for b in o['b']:
        if b['part'] and b['s'] == 'e' and b['pr'] in out and b['k'] != 'roof': out[b['id']] = (max(out[b['pr']][0], b['m'] + 1), out[b['pr']][1], None)
    ix = {b['id']: k for k, b in enumerate(B)}; rows = []
    for i in sorted(held):
        n = int(hdb[i]['max_floor_lvl']); rows.append((i, hdb[i]['blk_no'], hdb[i]['street'], n, round(floors(n, 'residential'), 1), round(out[i][0], 1), out[i][1], round(float(O[ix[i], 1]), 1)))
    e = np.array([r[5] - r[4] for r in rows]); print('held-out HDB', len(rows), 'median abs', np.median(abs(e)).round(1), 'mean abs', abs(e).mean().round(1), 'within 3 m', (abs(e) <= 3).mean(), 'within 10%', np.mean([abs(r[5] - r[4]) <= .1 * r[4] for r in rows]).round(2), 'worst', sorted(rows, key=lambda r: -abs(r[5] - r[4]))[:4])
    agree = [abs(b['l'] - int(hdb[b['id']]['max_floor_lvl'])) <= 1 for b in B if b['s'] == 'l' and b['l'] and b['id'] in hdb]; print('map storeys against HDB record: within one', np.mean(agree).round(3), len(agree))
    # The held-out blocks are published with their HDB figure after the test: the map should not carry a known error.
    for i in held:
        b = B[ix[i]]; n = int(hdb[i]['max_floor_lvl']); out[i] = (b['h'], b['s'], b['l']) if b['s'] in 'tl' else (floors(n, 'residential'), 'd', n)
    out = {i: (float(h), s, l) for i, (h, s, l) in out.items()}; save('heights', out); save('hdb', dict(rec=hdb, blk=blk, held=rows)); print(f'{time.time()-t0:.0f}s', dict(count))
if __name__ == '__main__': main()
