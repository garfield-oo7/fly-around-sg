"""Checks the tiles against the format and against the hand-checked downtown, south and east coast areas. Exits 1 on a fault."""
import gzip, json, math, sys
from collections import Counter
from multiprocessing import Pool
import numpy as np
from common import *

def bounded_ints(coords):
    for v in coords:
        if type(v) is not int or not -2**24 <= v <= 2**24:
            return False
    return True

def shoelace(r):
    # With 12 vertices and coordinates bounded by 2**24, even 24 products fit in int64.
    if type(r) is list and 6 <= len(r) <= 24 and len(r) % 2 == 0 and bounded_ints(r):
        s = 0
        for i in range(0, len(r), 2):
            s += r[i-2] * r[i+1] - r[i-1] * r[i]
        return s
    q = np.array(r).reshape(-1, 2); x, z = q.T; return int(np.dot(np.roll(x, 1), z) - np.dot(x, np.roll(z, 1)))

def tile_bbox(p, ox, oz):
    if type(p) is list and len(p) >= 2 and len(p) % 2 == 0 and bounded_ints(p) and bounded_ints((ox, oz)):
        x, z = p[::2], p[1::2]
        return [min(x) / 10 + ox, min(z) / 10 + oz, max(x) / 10 + ox, max(z) / 10 + oz]
    q = np.array(p).reshape(-1, 2) / 10 + (ox, oz)
    return q.min(0).tolist() + q.max(0).tolist()

def region_offset(poly, ox, oz, bounds):
    if type(poly) is list and poly and all(map(math.isfinite, bounds)) and all(
        type(pt) is list and len(pt) == 2 and
        all(type(v) in (int, float) and -2**53 <= v <= 2**53 for v in pt) for pt in poly
    ):
        x, z = zip(*poly)
        return max(abs(min(x) + ox - bounds[0]), abs(min(z) + oz - bounds[1]),
                   abs(max(x) + ox - bounds[2]), abs(max(z) + oz - bounds[3]))
    q = np.array(poly) + (ox, oz)
    return np.abs(np.r_[q.min(0), q.max(0)] - bounds).max()

def one(p):
    T = json.loads(gzip.decompress(p.read_bytes())); bad = Counter(); i, j = T['i'], T['j']; ids = {}
    if p.stem.replace('.gz', '') != f'{i}_{j}': bad['name'] += 1
    for k in ('b', 'a', 'rd'):
        for o in T.get(k, []):
            if shoelace(o['p']) >= 0: bad[k + ' outer direction'] += 1
            bad[k + ' hole direction'] += sum(shoelace(h) <= 0 for h in o.get('H', []))
    for b in T.get('b', []):
        ids[b['id']] = (tile_bbox(b['p'], i * TILE, j * TILE), b['h'], b['s'], b['k'])
        if not 0 < b['h'] < 310 or b.get('m', 0) >= b['h']: bad['height'] += 1
    for r in T.get('r', []):
        if len(r['p']) < 4: bad['road'] += 1
        if 'y' in r and len(r['y']) * 2 != len(r['p']): bad['deck count'] += 1
    bad['no class'] += sum('f' not in b for b in T.get('b', []))
    if len(T.get('t', [])) > 12500: bad['trees'] += 1
    return ids, {k: v for k, v in bad.items() if v}
if __name__ == '__main__':
    files = sorted((OUT / 't').glob('*.gz')); idx = json.loads((OUT / 'index.json').read_text())
    with Pool(10) as p: res = p.map(one, files, chunksize=50)
    bad = Counter(); ids = {}; dup = 0
    for a, b in res: bad.update(b); dup += len(ids.keys() & a.keys()); ids.update(a)
    f = gzip.decompress((OUT / 'far.bin').read_bytes()); n, m = np.frombuffer(f, '<u4', 2, 4); cnt = np.frombuffer(f, 'u1', n, 12 + 16 * n + 4 * m)
    # farlook.ts adds two colour indices, a block number and a corridor side per building, plus two 768-byte palettes.
    if f[:4] != b'FAR1' or len(f) != 12 + 22 * n + 4 * m + 1536 or cnt.sum() != m: bad['far.bin'] = 1
    ti, tj = np.frombuffer(f, '<i2', n, 12 + 12 * n), np.frombuffer(f, '<i2', n, 12 + 14 * n)
    if {(i, j) for i, j in zip(ti.tolist(), tj.tolist())} - {tuple(t[:2]) for t in idx['tiles']}: bad['far tile'] = 1
    if dup: bad['building in two tiles'] = dup
    if len(files) != len(idx['tiles']): bad['index count'] = abs(len(files) - len(idx['tiles']))
    for reg, (la, lo) in dict(downtown=(1.285, 103.856), south=(1.258, 103.816), eastcoast=(1.304, 103.928)).items():
        ox, oz = to_xz(la, lo); B = json.loads((ROOT / f'data/areas/{reg}.json').read_text())['buildings']; miss = []; off = []; dh = 0
        for b in B:
            if b['id'] not in ids: miss.append(b['id']); continue
            off.append(region_offset(b['poly'], ox, oz, ids[b['id']][0]))
            dh += abs(b['h'] - ids[b['id']][1]) > .11 and ids[b['id']][2] in 'tl'
        p50, p99, p100 = np.percentile(off, [50, 99, 100])
        print(reg, len(B), 'missing', len(miss), miss[:6], 'offset m median/p99/max', *np.round([p50, p99, p100], 3), 'measured heights that differ', dh)
        if len(miss) > .02 * len(B) or p99 > (.2 if reg == 'downtown' else .6): bad[reg] = len(miss)
    print('tiles', len(files), 'buildings', len(ids), 'faults', dict(bad)); sys.exit(bool(bad))
