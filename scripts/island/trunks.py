"""Counts trunks that stand where no tree can: inside buildings, on asphalt, in water. trunks.py [lat lon]"""
import gzip, json, sys
from collections import Counter
from multiprocessing import Pool
import numpy as np, shapely
from shapely import STRtree
from common import *
def one(p):
    T = json.loads(gzip.decompress(p.read_bytes())); X = lambda r: np.array(r).reshape(-1, 2) / 10; t = np.array(T.get('t', [])).reshape(-1, 5); c = Counter(all=len(t))
    if not len(t): return c
    P = shapely.points(t[:, :2] / 10); fix = lambda g: g if g.is_valid else g.buffer(0); poly = lambda o: fix(shapely.Polygon(X(o['p']), [X(h) for h in o.get('H', [])]))
    seen = {}
    for n, g in (('building', [poly(b) for b in T.get('b', []) if 'pr' not in b and b['k'] != 'roof']), ('asphalt', [poly(b) for b in T.get('rd', [])]), ('water', [poly(a) for a in T.get('a', []) if a['k'] in ('water', 'river', 'canal', 'pool')]), ('parking', [poly(a) for a in T.get('a', []) if a['k'] == 'parking']),
                 ('road strip', [shapely.LineString(X(r['p'])).buffer(r['w'] / 2) for r in T.get('r', []) if not r.get('br') and not r.get('tn') and r['k'] not in ('footway', 'path', 'cycleway', 'steps')]), ('path strip', [shapely.LineString(X(r['p'])).buffer(r['w'] / 2) for r in T.get('r', []) if not r.get('br') and not r.get('tn') and r['k'] in ('footway', 'path', 'cycleway', 'steps')])):
        if g:
            h = np.unique(STRtree(g).query(P, 'within')[0]); c[n] += len(h); c[n + ' forest'] += int((t[h, 4] >= 7).sum())
    return c
if __name__ == '__main__':
    fs = sorted((OUT / 't').glob('*.gz'))
    if len(sys.argv) > 2: x, z = to_xz(float(sys.argv[1]), float(sys.argv[2])); fs = [OUT / f't/{math.floor(x / TILE)}_{math.floor(z / TILE)}.gz']
    with Pool(8) as p: print(dict(sum(p.imap_unordered(one, fs, 40), Counter())))
