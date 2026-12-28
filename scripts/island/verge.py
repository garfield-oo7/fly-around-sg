"""Typical trees where the canopy map, drawn from pictures of 2009 to 2020, shows a gap: along road verges and medians, and on the lawns of
public housing and condominiums. Singapore plants both as a rule, so these are TYPICAL, not surveyed. They follow the tile's own trees in `t`, and `tt` says how many.
Run after trees and tiles, and after fill. Safe to run again: it first removes what it added."""
import zlib
from collections import Counter
from multiprocessing import get_context
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from common import *
M = 12; N = TILE + 2 * M; CAP = 2500
BIG = {'trunk': (12, .95), 'primary': (12, .95), 'secondary': (12.5, .92), 'tertiary': (13, .88), 'motorway': (15, .8), 'unclassified': (16, .6), 'residential': (17, .5), 'primary_link': (14, .7), 'trunk_link': (14, .7), 'secondary_link': (14, .7), 'motorway_link': (15, .7)}
NOT = {'water', 'river', 'canal', 'pool', 'dock', 'boatyard', 'fountain', 'construction', 'apron', 'runway', 'taxiway', 'helipad', 'pitch', 'track', 'parking', 'quarry', 'pier', 'platform', 'beach', 'sand', 'mangrove', 'mud', 'aerodrome', 'military', 'railway', 'wetland', 'industrial_yard'}
def tile(f):
    key = tuple(map(int, Path(f).stem.split('_'))); raw_ = gzip.open(f).read(); t = json.loads(raw_); T0 = t.get('t', [])
    if t.pop('tt', 0): T0 = T0[:t.pop('t0')]
    old = np.array(T0, float).reshape(-1, 5); room = CAP - len(old); rng = np.random.default_rng((key[0] + 500) * 977 + key[1] + 500)
    im = Image.new('L', (N, N), 0 if t['land'] == 1 else 1); d = ImageDraw.Draw(im); q = lambda r: [(r[k] / 10 + M - .5, r[k + 1] / 10 + M - .5) for k in range(0, len(r) - 1, 2)]
    def fill(p, holes=(), v=1):
        if len(p) > 5: d.polygon(q(p), fill=v)
        for h in holes or ():
            if len(h) > 5: d.polygon(q(h), fill=1 - v)
    if t['land'] not in (0, 1):
        for l in t['land']: fill(l['p'], l.get('H'), 0)
    if t['land'] == 0: return key, 0, 0, None
    sea = np.array(im) > 0; near_sea = nd.binary_dilation(sea, iterations=4)
    lay = lambda: (Image.new('L', (N, N)))
    im = lay(); d = ImageDraw.Draw(im)
    for r in t.get('rd', []): fill(r['p'], r.get('H'))
    for r in t.get('r', []):
        if r.get('tn'): continue
        w = r['w'] + (6 if r['k'] == 'service' else 1 if r.get('br') else 0)
        if r.get('in') and not r.get('br'): continue
        if len(r['p']) > 3: d.line(q(r['p']), fill=1, width=max(1, round(w)))
    road = np.array(im) > 0; im = lay(); d = ImageDraw.Draw(im); hdb = Image.new('L', (N, N)); dh = ImageDraw.Draw(hdb)
    for b in t.get('b', []):
        if (b.get('m') or 0) < 15: fill(b['p'], b.get('H'))
        if (b.get('no') or str(b.get('f')) in ('condo', 'hdb', 'hdb-new', 'hdb-old', 'hdb-slab')) and len(b['p']) > 5 and b['h'] > 12: dh.polygon(q(b['p']), fill=1)
    for l in t.get('link', []): fill(l)
    for o in t.get('over', []): fill(o['p'])
    blg = np.array(im) > 0; im = lay(); d = ImageDraw.Draw(im)
    for a in t.get('a', []):
        if a['k'] in NOT: fill(a['p'], a.get('H'))
    for v in t.get('via', []) + [dict(p=k['p']) for k in t.get('track', [])]:
        if len(v['p']) > 3: d.line(q(v['p']), fill=1, width=13)
    for r in t.get('foot', []) + t.get('cross', []):
        if isinstance(r, list) and len(r) > 3 and not isinstance(r[0], str): d.line(q(r), fill=1, width=3)
    for l in ('bus', 'lamp'):
        v = t.get(l, []); s = 3 if l == 'lamp' else 7
        if v:
            for k in range(0, len(v) - 1, 2): x, z = v[k] / 10 + M, v[k + 1] / 10 + M; d.ellipse([x - s, z - s, x + s, z + s], fill=1)
    bad = np.array(im) > 0; off = nd.distance_transform_edt(~road); wall = nd.distance_transform_edt(~blg); no = near_sea | bad | (off < 1.4)
    P = [(x, z) for x, z in old[:, :2] / 10] or [(-999, -999)]; tree = cKDTree(P); new = []; cell = {}
    def put(x, z, gap, clear, gone=7.):
        ix, iz = int(x) + M, int(z) + M
        if not (0 <= x < TILE - .1 and 0 <= z < TILE - .1) or no[iz, ix] or wall[iz, ix] < clear or tree.query((x, z))[0] < gone: return False
        c = (int(x // gap), int(z // gap))
        for a in range(-1, 2):
            for b in range(-1, 2):
                if any((x - u) ** 2 + (z - v) ** 2 < gap * gap for u, v in cell.get((c[0] + a, c[1] + b), ())): return False
        cell.setdefault(c, []).append((x, z)); return True
    n1 = 0
    for r in sorted(t.get('r', []), key=lambda r: -r['w']):
        if r['k'] not in BIG or r.get('tn') or r.get('br'): continue
        step, share = BIG[r['k']]; c = np.array(r['p'], float).reshape(-1, 2) / 10; lead = (0, 0, 0, 1, 1, 0, 3)[zlib.crc32((r.get('n') or r['id']).encode()) % 7]; small = r['k'] in ('unclassified', 'residential')
        for a, b in zip(c[:-1], c[1:]):
            L = math.dist(a, b)
            if L < 1: continue
            u = (b - a) / L; nrm = np.array([-u[1], u[0]]); s = rng.uniform(2, step)
            while s < L:
                for side in (-1, 1):
                    if rng.random() > share: continue
                    # The kerb is where the asphalt really ends: walk outwards to the first metre of clear verge.
                    for k in np.arange(r['w'] / 2 + 1.5, r['w'] / 2 + 9, .8):
                        x, z = a + u * s + nrm * side * k + rng.uniform(-.25, .25, 2)
                        if put(x, z, step * .72, 3.2):
                            w = rng.random(); k_ = lead if w < .74 else 1 - min(lead, 1) if w < .85 else 2 if w < .93 else 6
                            h = rng.uniform(8.5, 13.5) if not small else rng.uniform(6, 9.5); room_ = wall[int(z) + M, int(x) + M]; rad = min(1.4 + h * (.40 if k_ == 0 else .30), max(2.2, room_ - .4))
                            new.append((x, z, h, rad, k_)); n1 += 1; break
                s += step * rng.uniform(.85, 1.2)
    # Lawns between blocks of flats: loose groups between blocks, clear of the walls.
    H = np.array(hdb) > 0
    if H.any():
        dh_ = nd.distance_transform_edt(~H); zz, xx = np.nonzero((dh_ > 5) & (dh_ < 26) & ~no & (off > 2)); o = rng.permutation(len(zz))[:9000]
        for k in o:
            if rng.random() > .5: continue
            x, z = xx[k] - M + rng.random(), zz[k] - M + rng.random()
            if put(x, z, 9.5, 4.2, 8.5):
                h = rng.uniform(5, 10.5); w = rng.random(); new.append((x, z, h, min(1.3 + h * .3, max(2, wall[zz[k], xx[k]] - .6)), 3 if w < .3 else 1 if w < .5 else 0 if w < .62 else 2 if w < .85 else 6))
    if len(new) > room: new = [new[k] for k in sorted(rng.permutation(len(new))[:room])]
    A = np.rint(np.array(new, float).reshape(-1, 5) * (10, 10, 10, 10, 1)).astype(int); A[:, 2] = np.rint(A[:, 2] / 5) * 5; A[:, 3] = np.rint(A[:, 3] / 2) * 2
    if len(A): A = A[np.lexsort((A[:, 1], A[:, 0] // 160))]; t['t'] = T0 + A.ravel().tolist(); t['tt'] = len(A); t['t0'] = len(T0)
    elif T0: t['t'] = T0
    out = dumps(t)
    return key, len(A), min(n1, len(A)), out if out != raw_ else None
def main():
    F = sorted(map(str, (OUT / 't').glob('*.gz'))); tot = big = ch = 0
    with get_context('fork').Pool(6) as p:
        for key, n, m, out in p.imap_unordered(tile, F, chunksize=16):
            tot += n; big += m
            if out: write_gz(OUT / 't' / f'{key[0]}_{key[1]}.gz', out); ch += 1
    print('typical trees', tot, 'of them on verges', big, 'tiles changed', ch)
if __name__ == '__main__': main()
