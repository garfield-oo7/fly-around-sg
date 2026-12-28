"""True asphalt shapes: LTA kerb lines closed into faces, kept when road centrelines or lane marks run inside (build/rd.pkl).
Gaps under 9 m between loose kerb ends are bridged. A corridor round the road closes what is left, and cuts across it every 18 m keep a leak local:
a cell that spills past the road falls back to the centreline's width there."""
from collections import defaultdict
from multiprocessing import get_context
import numpy as np, shapely
from shapely import STRtree
from shapely.geometry import LineString, box
from shapely.ops import polygonize, unary_union
from common import *
D = {}
FOOT = {'footway', 'path', 'cycleway', 'steps', 'pedestrian', 'track', 'bridleway'}

def init():
    o = load('osm'); k, _ = load('lta_kerb'); l, at = load('lta_lane')
    l = l[[str(a[1]) in ('2', '', '15', '16') for a in at]]
    D['k'] = k; D['l'] = l; D['r'] = [r for r in o['r'] if r['k'] not in FOOT and not r['br'] and not r['tn'] and r['ly'] >= 0]
    D['b'] = [b['g'] for b in o['b'] if not b['part'] and b['k'] != 'roof' and b['g'].area > 40]
    for n in 'kl': D['t' + n] = STRtree(D[n])
    D['tr'] = STRtree([r['g'] for r in D['r']]); D['tb'] = STRtree(D['b'])

def cuts(r):
    """Lines across the road, the same whichever tile asks."""
    g, h = r['g'], r['w'] / 2 + 7; n = int(g.length // 18)
    if n < 1: return np.array([])
    s = (np.arange(n) + .5) * g.length / n; a, b = (shapely.get_coordinates(shapely.line_interpolate_point(g, q)) for q in (s - .3, s + .3))
    d = b - a; L = np.hypot(*d.T); ok = L > .1; m, u = (a + b)[ok] / 2, np.c_[-d[ok, 1], d[ok, 0]] / L[ok, None] * h
    return shapely.linestrings(np.stack([m - u, m + u], 1))

def bridge(ks):
    """Short straight links between loose kerb ends."""
    ends = np.array([c for g in ks for c in (g.coords[0], g.coords[-1])]).reshape(-1, 2)
    if len(ends) < 2: return []
    P = shapely.points(ends); t = STRtree(ends_l := P)
    a, b = t.query(P, 'dwithin', .02); deg = np.bincount(a, minlength=len(P)); loose = np.flatnonzero(deg == 1)
    # An end that touches the middle of another kerb is already closed.
    tk = STRtree(ks); q = tk.query(P[loose], 'dwithin', .03); hits = np.bincount(q[0], minlength=len(loose)); loose = loose[hits <= 1]
    out = []; tl = STRtree(P[loose]); used = set()
    x, y = tl.query(P[loose], 'dwithin', 9); d = shapely.distance(P[loose][x], P[loose][y]); o = np.argsort(d)
    for i, j in zip(x[o], y[o]):
        if i < j and i not in used and j not in used: used |= {i, j}; out.append(LineString([ends[loose[i]], ends[loose[j]]]))
    return out

def tile(key):
    i, j = key; ox, oz = i * TILE, j * TILE; m = 60; bx = box(ox - m, oz - m, ox + TILE + m, oz + TILE + m)
    ks = [s for k in D['tk'].query(bx) for s in lines(D['k'][k].intersection(bx))]
    rs = [D['r'][k] for k in D['tr'].query(bx)]
    if not ks or not rs: return key, None, 0, 0
    ls = [D['l'][k] for k in D['tl'].query(bx)]
    core = unary_union([r['g'].buffer(r['w'] / 2 + 1.5, quad_segs=3) for r in rs] + [l.buffer(1.8, quad_segs=2) for l in ls if l.length > 1])
    corridor = core.buffer(5, quad_segs=2)
    net = unary_union(ks + bridge(ks) + [bx.exterior, corridor.boundary] + [c for r in rs for c in cuts(r)])
    F = [f for f in polygonize(net) if f.area > .5]
    if not F: return key, None, 0, 0
    G = np.array(F); centre = unary_union([r['g'] for r in rs]); t = STRtree(F)
    run = np.zeros(len(F))
    for g in [r['g'] for r in rs] + [l for l in ls]:
        for k in t.query(g, 'intersects'): run[k] += F[k].intersection(g).length
    inside = shapely.area(shapely.intersection(G, core)) / shapely.area(G)
    bld = unary_union([D['b'][k] for k in D['tb'].query(bx)])
    hit = shapely.area(shapely.intersection(G, bld)) / shapely.area(G)
    kerbs = unary_union(ks).buffer(.05, quad_segs=1); edged = shapely.intersects(G, kerbs)
    # A cell counts when a real length of road or lane mark runs in it and no building stands there.
    on = (run > np.minimum(1.5, np.sqrt(shapely.area(G)) * .3)) & (hit < .06) & edged
    tight = unary_union([r['g'].buffer(r['w'] / 2, quad_segs=3, cap_style='flat') for r in rs])
    good = [f for f, k, q in zip(F, on, inside) if k and q > .74]; leak = [f for f, k, q in zip(F, on, inside) if k and q <= .74]
    road = unary_union(good + [f.intersection(tight) for f in leak]) if good else None
    if road is None: return key, None, 0, 0
    road = road.buffer(.05, join_style='mitre').buffer(-.05, join_style='mitre')
    road = road.buffer(-.4, join_style='mitre').buffer(.4, join_style='mitre')
    road = unary_union([p.buffer(0) for p in polys(road)])
    e = (ox - 4, oz - 4, ox + TILE + 4, oz + TILE + 4); out = []
    for p in polys(shapely.clip_by_rect(road, *e)):
        if p.area < 4: continue
        p = shapely.Polygon(p.exterior, [h for h in p.interiors if shapely.Polygon(h).area > .4]).simplify(.05)
        d = poly_dm(p, ox, oz)
        if d: out.append(d)
    inn = box(ox, oz, ox + TILE, oz + TILE); c = [r['g'].intersection(inn) for r in rs if r['k'] != 'service']
    L = sum(g.length for g in c); C = sum(g.intersection(road).length for g in c)
    ids = {r['id'] for r in rs if (q := r['g'].intersection(inn)).length > 0 and q.intersection(road).length > .9 * q.length}
    return key, (out, ids, sum(f.area for f in good), sum(f.intersection(tight).area for f in leak)), L, C

def main():
    init(); keys = sorted(load('lta'))
    with get_context('fork').Pool(13) as p: res = p.map(tile, keys, chunksize=8)
    save('rd', {k: {'rd': v[0]} for k, v, _, _ in res if v and v[0]}); save('rd_ids', {k: v[1] for k, v, _, _ in res if v})
    L, C = sum(r[2] for r in res), sum(r[3] for r in res)
    print('tiles with shapes', sum(bool(r[1] and r[1][0]) for r in res), 'public road km', round(L / 1e3), 'inside a shape', round(C / L, 3), 'share of area from kerbs', round(sum(r[1][2] for r in res if r[1]) / sum(r[1][2] + r[1][3] for r in res if r[1]), 3))
if __name__ == '__main__': main()
