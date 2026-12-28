"""Trees from the 1 m canopy height map (Meta and WRI, CC BY 4.0) -> build/trees.pkl as flat [x, z, height, radius, species].
Single trees are the local tops of the canopy. Closed forest gets one tree per 60 m2, with the height the map has there."""
import re, time, zlib
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from multiprocessing import get_context
import numpy as np, shapely, tifffile
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from shapely import STRtree
from shapely.geometry import box
from common import *

MERC = 6378137.0; PX = 1.1943285669558747; M = 16; N = TILE + 2 * M; CAP = 2500
D = {}
mx = lambda lon: MERC * np.radians(lon)
my = lambda lat: MERC * np.log(np.tan(np.pi / 4 + np.radians(lat) / 2))

def mosaic():
    """The canopy map over Singapore as one uint8 array on disk (web Mercator, 1.19 m)."""
    f = BUILD / 'canopy.npy'; x0, y1 = mx(103.585), my(1.482); W, H = int((mx(104.115) - x0) / PX), int((y1 - my(1.145)) / PX)
    if f.exists(): return np.load(f, mmap_mode='r'), x0, y1
    out = np.lib.format.open_memmap(BUILD / 'canopy.tmp.npy', 'w+', np.uint8, (H, W))
    for q in ('132232213', '132232231', '132232302', '132232320'):
        p = raw(f'chm-{q}.tif')
        if not p.exists(): print('missing', p.name); continue
        with tifffile.TiffFile(p) as t:
            pg = t.pages[0]; tx, ty = pg.tags['ModelTiepointTag'].value[3:5]; r0, c0 = round((y1 - ty) / PX), round((tx - x0) / PX)
            off, cnt, rps, pred = pg.dataoffsets, pg.databytecounts, pg.rowsperstrip, pg.predictor; w = pg.imagewidth
        mm = np.memmap(p, np.uint8, 'r')
        def row(k):
            r = k * rps
            a = np.frombuffer(zlib.decompress(mm[off[k]:off[k] + cnt[k]].tobytes()), np.uint8).reshape(-1, w)
            if pred == 2: a = np.cumsum(a, 1, dtype=np.uint8)
            for i, line in enumerate(a):
                y = r + i + r0
                if 0 <= y < H:
                    s, e = max(0, -c0), min(w, W - c0)
                    if e > s: out[y, s + c0:e + c0] = line[s:e]
        ks = [k for k in range(len(off)) if r0 + (k + 1) * rps > 0 and r0 + k * rps < H]
        with ThreadPoolExecutor(12) as ex: list(ex.map(row, ks))
        print('canopy', q, len(ks), 'strips', flush=True)
    out.flush(); (BUILD / 'canopy.tmp.npy').rename(f); return np.load(f, mmap_mode='r'), x0, y1

def init():
    o, L = load('osm'), load('land'); D['chm'], D['cx'], D['cy'] = mosaic()
    D['land'] = polys(L['land']); D['b'] = [b['g'] for b in o['b'] if b['m'] < 20 or b['k'] == 'roof']     # canopies too: no trunk grows through a roof
    D['link'] = {k: [np.array(r).reshape(-1, 2) / 10 + (k[0] * TILE, k[1] * TILE) for r in v['link']] for k, v in load('lta').items() if 'link' in v}
    D['a'] = [a for a in o['a'] if not a['under'] and a['k'] in KIND]; D['r'] = [r for r in o['r'] if not r['tn'] and not r['br']]
    for k, g in (('land', D['land']), ('b', D['b']), ('a', [a['g'] for a in D['a']]), ('r', [r['g'] for r in D['r']])): D['t' + k] = STRtree(g)
    pt = [(x, z, float(m[0]) if (m := re.findall(r'^\d+(?:\.\d+)?', t.get('height', ''))) else 0) for _, t, x, z in o['points'] if t.get('natural') == 'tree']
    pt += [(*c, 0) for l in o['t'] for c in shapely.get_coordinates(shapely.line_interpolate_point(l, np.arange(2, l.length, 8)))]
    D['pt'] = pt; D['tpt'] = STRtree(shapely.points(np.array(pt)[:, :2])); print('mapped trees', len(pt))
    D['sea'] = L['all'].boundary; D['rd'] = load('rd', {0: 0})
    with tifffile.TiffFile(raw('worldcover.tif')) as t:                # ESA WorldCover 2021, 10 m: 10 trees, 95 mangrove
        pg = t.pages[0]; r0, c0 = int((3 - 1.50) * 12000), int((103.55 - 102) * 12000); D['wc'] = t.asarray(key=0)[r0:r0 + int(.375 * 12000), c0:c0 + int(.58 * 12000)]; D['wo'] = (3 - r0 / 12000, 102 + c0 / 12000)
BIG = {'motorway', 'trunk', 'primary', 'secondary', 'motorway_link', 'trunk_link', 'tertiary'}
WATER = {'water', 'river', 'canal', 'pool', 'dock'}; BARE = {'construction', 'apron', 'runway', 'taxiway', 'helipad', 'pitch', 'track', 'parking', 'quarry', 'pier', 'platform'}
KIND = WATER | BARE | {'wood', 'mangrove', 'wetland', 'beach', 'sand'}

def burn(gs, ox, oz, vals=None):
    im = Image.new('L', (N, N)); d = ImageDraw.Draw(im)
    for k, g in enumerate(gs):
        for p in polys(g):
            q = lambda r: [tuple(c) for c in np.asarray(r.coords)[:, :2] - (ox - M + .5, oz - M + .5)]
            if len(p.exterior.coords) > 3: d.polygon(q(p.exterior), fill=1 if vals is None else vals[k])
            if vals is None:
                for h in p.interiors: d.polygon(q(h), fill=0)
    return np.array(im)

def tile(key):
    i, j = key; ox, oz = i * TILE, j * TILE; bx = box(ox - M, oz - M, ox + TILE + M, oz + TILE + M); rng = np.random.default_rng((i + 500) * 1000 + j + 500)
    X, Z = np.meshgrid(ox - M + .5 + np.arange(N), oz - M + .5 + np.arange(N)); lat, lon = to_ll(X, Z)
    c, r = ((mx(lon) - D['cx']) / PX).astype(int), ((D['cy'] - my(lat)) / PX).astype(int); C = D['chm']
    ok = (c >= 0) & (r >= 0) & (c < C.shape[1]) & (r < C.shape[0]); a, b, e, f = r.min().clip(0), r.max() + 1, c.min().clip(0), c.max() + 1
    win = np.asarray(C[a:b, e:f]); h = np.zeros((N, N), np.float32); h[ok] = win[(r - a)[ok].clip(0, win.shape[0] - 1), (c - e)[ok].clip(0, win.shape[1] - 1)]
    cl = lambda n: [g for k in D['t' + n].query(bx) for g in [shapely.clip_by_rect(D[n][k] if n != 'a' else D[n][k]['g'], *bx.bounds)]]
    land = burn([g for k in D['tland'].query(bx) for g in [shapely.clip_by_rect(D['land'][k], *bx.bounds)]], ox, oz) > 0
    A = A_ = [D['a'][k] for k in D['ta'].query(bx)]; ar = lambda ks: burn([shapely.clip_by_rect(q['g'], *bx.bounds) for q in A if q['k'] in ks], ox, oz) > 0
    R = [D['r'][k] for k in D['tr'].query(bx)]
    strips = [q['g'].buffer(keepout(q), quad_segs=2) for q in R]; road = burn(strips, ox, oz) > 0; asphalt = []
    for q in D['rd'].get(key, {}).get('rd', []):
        ring = shapely.Polygon(np.array(q['p']).reshape(-1, 2) / 10 + (ox, oz), [np.array(u).reshape(-1, 2) / 10 + (ox, oz) for u in q.get('H', [])]); asphalt.append(ring)
    road |= burn(asphalt, ox, oz) > 0; solid = [shapely.clip_by_rect(D['b'][k], *bx.bounds) for k in D['tb'].query(bx)] + [shapely.Polygon(r) for r in D['link'].get(key, []) if len(r) > 2]
    blg = nd.binary_dilation(burn(solid, ox, oz) > 0, iterations=1); bare = ar(BARE); wet = ar(WATER)
    no = ~land | road | blg | wet | bare
    wr, wcx = ((D['wo'][0] - lat) * 12000).astype(int).clip(0, D['wc'].shape[0] - 1), ((lon - D['wo'][1]) * 12000).astype(int).clip(0, D['wc'].shape[1] - 1); wc = D['wc'][wr, wcx]
    mang = (wc == 95) | ar({'mangrove'}); wood = ar({'wood'})
    cover = nd.uniform_filter((h >= 4).astype(np.float32), 31); forest = (cover > .86) & ((wc == 10) | wood | mang) | wood & (cover > .5)
    h[blg | ~land | bare] = 0
    inner = (slice(M, N - M), slice(M, N - M)); out = []
    # Towns. The canopy map blurs street trees and reads them low, so crowns are taken from it in passes: the tallest tops first, then what they leave uncovered.
    open_ = ~(forest | mang); s = nd.gaussian_filter(h, .9) * open_; left = s >= 1.2; P = [np.empty((0, 4))]
    edge = nd.distance_transform_edt(h >= 1)
    mapped = [(x, z, hh) for x, z, hh in (D['pt'][k] for k in D['tpt'].query(bx))]
    if mapped:
        q = np.array(mapped); mx_, mz_ = (q[:, 0] - ox + M).astype(int).clip(0, N - 1), (q[:, 1] - oz + M).astype(int).clip(0, N - 1)
        q = q[open_[mz_, mx_]]; mx_, mz_ = (q[:, 0] - ox + M).astype(int).clip(0, N - 1), (q[:, 1] - oz + M).astype(int).clip(0, N - 1)
        hh = np.where(q[:, 2] > 0, q[:, 2], np.maximum(real(nd.maximum_filter(h, 5)[mz_, mx_]), 7)); P.append(np.c_[mx_, mz_, hh, np.clip(1.2 + hh * .27, 1.5, 8)]); left &= ~discs(mx_, mz_, P[-1][:, 3] + 1)
    for _ in range(4):
        v = np.where(left, s + rng.uniform(0, 1e-3, s.shape), 0); z, x = np.nonzero((v > 0) & (v == nd.maximum_filter(v, 7)))
        if not len(z): break
        t = real(nd.maximum_filter(h, 3)[z, x].astype(float)); rad = np.clip(np.minimum(1.2 + t * .34, np.maximum(edge[z, x] * 1.4, 2.4)), 2.2, 10); P.append(np.c_[x, z, t, rad]); left &= ~discs(x, z, rad * 1.6)
    A0 = np.concatenate(P); mapped_ = P[1] if mapped else P[0]; had = discs(A0[:, 0].astype(int), A0[:, 1].astype(int), A0[:, 3] + 3)
    # WorldCover saw trees here and the canopy map did not: a loose lattice, height from the trees nearby or 9 m.
    g = np.arange(0, N, 10.5); gx, gz = np.meshgrid(g, g); px = (gx + rng.uniform(1, 9.5, gx.shape)).ravel().astype(int); pz = (gz + rng.uniform(1, 9.5, gz.shape)).ravel().astype(int); k = (px < N) & (pz < N); px, pz = px[k], pz[k]
    k = (wc == 10)[pz, px] & ~had[pz, px] & open_[pz, px] & ~no[pz, px]; base = np.median(A0[:, 2]) if len(A0) > 10 else 9.
    t = np.clip(base * rng.uniform(.75, 1.25, k.sum()), 5, 16); from_ = np.r_[np.full(len(mapped_), 0), np.full(len(A0) - len(mapped_), 1), np.full(len(t), 2)]; A0 = np.r_[A0, np.c_[px[k], pz[k], t, np.clip(1 + t * .3, 2, 6)]]
    S = np.empty((0, 5)); made = np.zeros(4, int); z, x = A0[:, 1].astype(int), A0[:, 0].astype(int)
    if len(z):
        T, rad = A0[:, 2], A0[:, 3]
        # A crown often hangs over the road. The trunk moves to the nearest open ground within 6 m, or the tree is dropped.
        d, (nz, nx) = nd.distance_transform_edt(no, return_indices=True); mv = d[z, x]; good = mv <= 6; x2, z2 = nx[z, x], nz[z, x]
        good &= (x2 >= M) & (x2 < N - M) & (z2 >= M) & (z2 < N - M); x2, z2, T, rad, from_ = x2[good], z2[good], T[good], rad[good], from_[good]
        # Trunks pushed to the same verge keep 4 m apart, tallest first.
        used = np.zeros((N, N), bool); ks = []
        for k in np.argsort(-T):
            if used[z2[k], x2[k]]: continue
            ks.append(k); used[max(0, z2[k] - 4):z2[k] + 5, max(0, x2[k] - 4):x2[k] + 5] = True
        from_ = from_[ks]; made = np.r_[np.bincount(from_, minlength=3), ((from_ == 1) & (T[ks] < 5.4)).sum()]; x2, z2, T, rad = x2[ks], z2[ks], T[ks], rad[ks]; sp = species(x2 + ox - M, z2 + oz - M, T, rad, R, rng)
        S = np.c_[x2 - M + rng.uniform(.3, .7, len(ks)), z2 - M + rng.uniform(.3, .7, len(ks)), T, rad, sp]
    if len(S) > CAP * .9: S = S[np.argsort(-S[:, 2] * S[:, 3])[:int(CAP * .9)]]
    # Closed forest: a jittered lattice, one tree per 60 m2. A tile that would pass the cap gets a wider lattice and wider crowns, up to about 12 m apart.
    ground = (forest | mang) & ~no & (nd.maximum_filter(h, 7) >= 3); step = max(7.75, (ground[inner].sum() / max(1, CAP - len(S))) ** .5 * 1.005)
    g = np.arange(0, TILE, step); gx, gz = np.meshgrid(g, g); px = (gx + rng.uniform(.08, .92, gx.shape) * step).ravel(); pz = (gz + rng.uniform(.08, .92, gz.shape) * step).ravel(); k = (px < TILE) & (pz < TILE); px, pz = px[k], pz[k]
    ix, iz = px.astype(int) + M, pz.astype(int) + M; keep = ground[iz, ix]; px, pz, ix, iz = px[keep], pz[keep], ix[keep], iz[keep]; top = nd.maximum_filter(h, 7)
    H = top[iz, ix] * rng.uniform(.82, 1.02, len(px)); Rr = np.clip(1.6 + H * .17, 1.8, 6) * rng.uniform(.8, 1.2, len(px)) * step / 7.75
    F = np.c_[px, pz, H, Rr, np.where(mang[iz, ix], 8, 7)][:CAP - len(S)]
    A = np.r_[S, F]
    if not len(A): return key, [], np.zeros(4, int)
    # Forest positions are random anyway, so half a metre is enough and packs better.
    A[:, :4] *= 10; f7 = A[:, 4] >= 7; A[f7, :2] = np.rint(A[f7, :2] / 5) * 5; A[f7, 2] = np.rint(A[f7, 2] / 5) * 5; A[f7, 3] = np.rint(A[f7, 3] / 5) * 5; A[~f7, 2] = np.rint(A[~f7, 2] / 5) * 5; A[~f7, 3] = np.rint(A[~f7, 3] / 2) * 2
    # The grid is 1 m wide, so test the final positions exactly.
    bad = np.zeros(len(A), bool); PT = shapely.points(np.rint(A[:, :2]) / 10 + (ox, oz)); gs = [g if g.is_valid else g.buffer(0) for g in strips + asphalt + solid + [shapely.clip_by_rect(q['g'], *bx.bounds) for q in A_ if q['k'] in WATER | BARE]]
    if gs: bad[STRtree(gs).query(PT, 'within')[0]] = True
    A = A[~bad]
    if not len(A): return key, [], np.zeros(4, int)
    A = A[np.lexsort((A[:, 1], A[:, 0] // 160, A[:, 4] >= 7))]
    return key, np.rint(A).astype(int).ravel().tolist(), made

def keepout(r):
    """Half width with no trunks. Mapped car-park aisles have parking bays on both sides, and service roads are wider than their usual 4.5 m."""
    if r['k'] == 'service': return 6. if r['sv'] == 'parking_aisle' else r['w'] / 2 + 1.1
    return r['w'] / 2 + (.4 if r['k'] in ('footway', 'path', 'cycleway', 'steps') else .6)

def real(v):
    """The canopy map reads single town trees low (a 6 m reading is typically a 10 m tree). Forest readings are used as they are."""
    return np.where(v < 14, 3 + v * 1.2, v + 5.8 - (np.minimum(v, 26) - 14) * .3)
def discs(x, z, r):
    im = Image.new('1', (N, N)); d = ImageDraw.Draw(im)
    for a, b, c in zip(x, z, r): d.ellipse([a - c, b - c, a + c, b + c], fill=1)
    return np.array(im, bool)

def species(x, z, h, r, R, rng):
    P = shapely.points(x, z); n = len(x); sea = shapely.distance(P, shapely.clip_by_rect(D['sea'], x.min() - 200, z.min() - 200, x.max() + 200, z.max() + 200)) if n else np.zeros(0); sea = np.nan_to_num(sea, nan=1e9)
    q = rng.random(n); s = np.select([q < .3, q < .5, q < .68, q < .86], [3, 1, 0, 2], 6)      # parks and estates: a mix
    s = np.where((h < 7) & (q > .72), 6, np.where((h < 7) & (s == 0), 2, s))
    big = [k for k in R if k['k'] in BIG]
    if big:
        t = STRtree([k['g'] for k in big]); a, b = t.query_nearest(P, max_distance=16, all_matches=False)
        # One avenue is mostly one kind, chosen by the road's name.
        lead = np.array([(0, 0, 0, 1, 1, 0, 3)[zlib.crc32((big[k]['n'] or big[k]['id']).encode()) % 7] for k in b], int); u = q[a]
        s[a] = np.where(u < .72, lead, np.where(u < .84, 1 - np.minimum(lead, 1), np.where(u < .93, 2, 6)))
        sm = a[(h[a] < 6)]; s[sm] = np.where(q[sm] < .6, 2, 6)
    c = sea < 130; s = np.where(c, np.select([q < .34, q < .62, q < .86], [4, 6, 5], 1), s)
    return s

def main():
    t = time.time(); init(); print(f'{time.time()-t:.0f}s ready', flush=True)
    a, b, c, d = load('land')['land'].bounds; keys = [(i, j) for i in range(math.floor(a / TILE), math.floor(c / TILE) + 1) for j in range(math.floor(b / TILE), math.floor(d / TILE) + 1) if len(D['tland'].query(box(i * TILE, j * TILE, (i + 1) * TILE, (j + 1) * TILE), 'intersects'))]
    with get_context('fork').Pool(12) as p: res = p.map(tile, keys, chunksize=12)
    m = sum(r[2] for r in res); print('town trees from the map', m[0], 'canopy map', m[1], 'of them read under 2 m', m[3], 'WorldCover only', m[2])
    # How much of the big roads has a tree within 14 m of the kerb side?
    xy = np.array([(k[0] * TILE + v[q] / 10, k[1] * TILE + v[q + 1] / 10) for k, v, _ in res for q in range(0, len(v), 5)]); tt = STRtree(shapely.points(xy)); pts = np.concatenate([shapely.line_interpolate_point(r['g'], np.arange(10, r['g'].length, 25)) for r in D['r'] if r['k'] in BIG]); print('big-road points with a tree within 18 m', round(len(set(tt.query(pts, 'dwithin', 18)[0])) / len(pts), 3))
    save('trees', {k: {'t': v} for k, v, _ in res if v}); n = np.array([len(v) // 5 for _, v, _ in res]); sp = Counter(s for _, v, _ in res for s in v[4::5])
    print(f'{time.time()-t:.0f}s trees', n.sum(), 'tiles', (n > 0).sum(), 'at the cap', (n >= CAP).sum(), 'by species', sorted(sp.items()))
if __name__ == '__main__': main()
