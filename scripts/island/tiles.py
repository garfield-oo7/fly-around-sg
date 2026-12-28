"""Cuts the island into 512 m tiles: public/island/t/<i>_<j>.gz and index.json. Uses whatever stages have run (build/*.pkl)."""
import datetime, sys, time
from collections import Counter, defaultdict
from multiprocessing import get_context
import numpy as np, shapely
from shapely import STRtree
from shapely.geometry import box
from common import *
from parts import prepare_buildings
from clearance import sengkang
from passages import passages

BLOCK = 4
AREA_PAD = 24
LICENCES = {
    'ODbL 1.0': 'https://opendatacommons.org/licenses/odbl/1-0/',
    'Singapore Open Data Licence 1.0': 'https://data.gov.sg/open-data-licence',
    'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
}
SOURCES = [dict(what=w, name=n, date=d, licence=l, url=LICENCES[l]) for w, n, d, l in (
    ('map', 'OpenStreetMap contributors', '2026-12-21', 'ODbL 1.0'),
    ('streets', 'Land Transport Authority, DataMall', '2026-09', 'Singapore Open Data Licence 1.0'),
    ('storeys and blocks', 'HDB, data.gov.sg', '2026-10-08 and 2026-11-06', 'Singapore Open Data Licence 1.0'),
    ('heights', 'Google Open Buildings 2.5D Temporal', '2023-06-30', 'ODbL 1.0'),
    ('trees', 'Meta and WRI, 1 m canopy height map', '2009 to 2020 imagery, published 2024', 'CC BY 4.0'),
    ('land cover', 'ESA WorldCover', '2021', 'CC BY 4.0'),
    ('terrain', 'GEDTM30, OpenGeoHub', '2006 to 2015, v20250611', 'CC BY 4.0'))]
r1 = lambda v: (lambda q: int(q) if q == int(q) else q)(round(float(v), 1))
D = {}

def init():
    o = load('osm'); L = load('land'); D.update(o=o, land=[p for p in polys(L['land'])])
    D['areas'] = [a for a in o['a'] if not a['under']]
    D['road'] = o['r']
    D['ta'] = STRtree([a['g'] for a in D['areas']]); D['tr'] = STRtree([r['g'] for r in o['r']]); D['tl'] = STRtree(D['land'])
    D['no'] = load('hdb', dict(rec={}, blk={}))
    D['h'] = load('heights', {0: 0}); D['f'] = load('facade', {0: 0}); D['y'] = load('decks', {0: 0}); D['lta'] = load('lta', {0: 0}); D['tree'] = load('trees', {0: 0}); D['rd'] = load('rd', {0: 0})
    D['wl'] = load('water', {0: 0}); v = load('via', dict(via=[], track=[])); D['via'] = v
    D['tv'] = STRtree([q[1] for q in v['via']]); D['tk'] = STRtree([q[1] for q in v['track']])
    D['rin'] = load('rd_ids', {0: 0})
    prepare_buildings(o['b'], D['h'], D['f'])
    D['bt'] = defaultdict(list)
    # A part goes with its parent's tile, so no building is split between two files.
    own = {b['id']: b for b in o['b']}
    for b in o['b']:
        c = own.get(b['pr'], b)['g'].centroid
        D['bt'][math.floor(c.x / TILE), math.floor(c.y / TILE)].append(b)

def number(b):
    """Block number, on HDB blocks and their car parks only."""
    i, r = b['id'], D['no']['rec'].get(b['id'])
    if b['part'] or not (r or i in D['no']['blk']): return None
    return b['tags'].get('addr:housenumber') or (r['blk_no'] if r else D['no']['blk'].get(i))

def clip(g, x0, z0, x1, z1):
    q = shapely.clip_by_rect(g, x0, z0, x1, z1)
    return q

def write_shores(areas, land):
    """Keep the size of a water body or beach when cutting it into tiles."""
    shore = land.boundary
    sizes, inland = {}, []
    for a in areas:
        if a['k'] not in ('water', 'canal', 'basin', 'lake', 'pool', 'beach', 'sand', 'shingle'): continue
        g = a['g']
        if g.is_empty: continue
        x, z, X, Z = g.bounds
        if (x - AREA_PAD) // TILE != (X + AREA_PAD) // TILE or (z - AREA_PAD) // TILE != (Z + AREA_PAD) // TILE:
            sizes[a['id']] = math.ceil(g.area)
        # The beach shelf reaches 22 m out to sea. Sand stockpiles and golf bunkers have no such shelf.
        if a['k'] == 'sand' and g.distance(shore) > 22: inland.append(a['id'])
    data = dict(sizes=dict(sorted(sizes.items())), inland=sorted(inland))
    (ROOT / 'src/island/shores.json').write_bytes(dumps(data) + b'\n')

def tile(i, j, areas, land):
    ox, oz = i * TILE, j * TILE; T = dict(v=1, i=i, j=j)
    bs = []
    for b in D['bt'].get((i, j), ()):
        d = poly_dm(b['g'], ox, oz)
        if not d: continue
        h = D['h'].get(b['id']) or (b['h'], b['s'], b['l'])
        q = dict(id=b['id'], k=b['k'], **d, h=r1(h[0]), s=h[1])
        if b['m']: q['m'] = r1(b['m'])
        if h[2]: q['l'] = int(round(h[2]))
        for k, v in (('c', b['c']), ('pr', b['pr']), ('po', 1 if b.get('po') else None), ('n', b['n']), ('f', D['f'].get(b['id'])), ('no', number(b))):
            if v: q[k] = v
        bs.append(q)
    if bs: T['b'] = bs
    m = 16; e = (ox - m, oz - m, ox + TILE + m, oz + TILE + m); rs = []
    for k in sorted(D['tr'].query(box(*e))):
        r = D['road'][k]; y = D['y'].get(r['id'])
        for s in lines(clip(y[0] if y else r['g'].simplify(.1), *e)):
            c = np.asarray(s.coords); p = line_dm(c, ox, oz)
            if not p: continue
            q = dict(id=r['id'], k=r['k'], p=p, w=r1(r['w']))
            if r['ln']: q['ln'] = r['ln']
            for f in ('ow', 'br', 'tn'):
                if r[f]: q[f] = 1
            for f in ('ly', 'sf', 'n'):
                if r[f]: q[f] = r[f]
            if y:
                q['y'] = deck(c, y, ox, oz, p)
            rs.append(q)
    if rs: T['r'] = rs
    passages(bs, rs)
    vs = []
    for k in sorted(D['tv'].query(box(*e))):
        kind, l, ys = D['via']['via'][k]
        for s in lines(clip(l, *e)):
            c = np.asarray(s.coords); p = line_dm(c, ox, oz)
            if p: vs.append(dict(k=kind, p=p, y=deck(c, (l, ys), ox, oz, p)))
    if vs: T['via'] = vs
    if i == 6 and j in (-25, -24): sengkang(T, ox)
    tk = [dict(k=D['via']['track'][k][0], p=p) for k in sorted(D['tk'].query(box(*e))) for s in lines(clip(D['via']['track'][k][1], *e)) if (p := line_dm(s.coords, ox, oz))]
    if tk: T['track'] = tk
    m = AREA_PAD; e = (ox - m, oz - m, ox + TILE + m, oz + TILE + m); As = []
    for a, g in areas:
        if not shapely.intersects(g, box(*e)): continue
        for s in polys(clip(g, *e)):
            d = poly_dm(s, ox, oz)
            if d: As.append(dict(id=a['id'], k=a['k'], **d, **({'n': a['n']} if a['n'] else {}), **({'sport': a['sport']} if a['sport'] else {}), **({'y': round(D['wl'][a['id']] * 10)} if a['id'] in D['wl'] else {})))
    if As: T['a'] = As
    m = 96; bx = box(ox - m, oz - m, ox + TILE + m, oz + TILE + m); ls = [q for g in land for q in polys(clip(g, *bx.bounds))]
    cov = sum(p.area for p in ls) / bx.area
    T['land'] = 1 if cov > .99999 else 0 if not ls else [d for d in (poly_dm(p, ox, oz) for p in ls) if d]
    for q in T.get('r', []):
        if q['id'] in D['rin'].get((i, j), ()): q['in'] = 1
    for src in ('lta', 'tree', 'rd'):
        T.update(D[src].get((i, j), {}))
    inner = box(ox, oz, ox + TILE, oz + TILE)
    lm = sum(clip(p, *inner.bounds).area for p in ls) if ls else 0
    empty = not (bs or rs or As or lm > 0)
    return T, empty, dict(b=len(bs), r=len(rs), h=max((b['h'] for b in bs), default=0), t=len(T.get('t', ())) // 5, land=lm)

def block(key):
    bi, bj = key; x0, z0, x1, z1 = bi * TILE * BLOCK - 100, bj * TILE * BLOCK - 100, (bi + 1) * TILE * BLOCK + 100, (bj + 1) * TILE * BLOCK + 100
    q = box(x0, z0, x1, z1); out = []
    areas = [(D['areas'][k], p) for k in sorted(D['ta'].query(q)) for p in polys(clip(D['areas'][k]['g'], x0, z0, x1, z1))]
    land = [p for k in D['tl'].query(q) for p in polys(clip(D['land'][k], x0, z0, x1, z1))]
    for i in range(bi * BLOCK, (bi + 1) * BLOCK):
        for j in range(bj * BLOCK, (bj + 1) * BLOCK):
            T, empty, st = tile(i, j, areas, land)
            if empty: continue
            n = write_gz(OUT / f't/{i}_{j}.gz', dumps(T)); out.append((i, j, st, n))
    return out

def deck(c, y, ox, oz, p):
    line, ys = y[0], y[1]; n = len(p) // 2
    q = np.asarray(p).reshape(-1, 2) / 10 + (ox, oz)
    L = np.r_[0, np.cumsum(np.hypot(*np.diff(np.asarray(line.coords), axis=0).T))]
    at = shapely.line_locate_point(line, shapely.points(q))
    return [int(v) for v in np.rint(np.interp(at, L, ys) * 10)]

def main():
    t0 = time.time(); init(); L = load('land')['land']; a, b, c, d = L.bounds
    S = TILE * BLOCK
    keys = {(i, j) for i in range(math.floor(a / S) - 1, math.floor(c / S) + 2) for j in range(math.floor(b / S) - 1, math.floor(d / S) + 2)}
    keys |= {(i // BLOCK, j // BLOCK) for i, j in D['bt']}
    old = set((OUT / 't').glob('*.gz')) if (OUT / 't').exists() else set()
    with get_context('fork').Pool(14) as pool: rows = [r for rs in pool.imap_unordered(block, sorted(keys), chunksize=2) for r in rs]
    rows.sort(key=lambda r: r[:2])
    for p in old - {OUT / f't/{r[0]}_{r[1]}.gz' for r in rows}: p.unlink()
    # Share of heights by source, whole buildings only.
    H = D['h']; src = Counter((H.get(q['id']) or (0, q['s']))[1] for q in D['o']['b'] if not q['part']); n = sum(src.values())
    meta = dict(v=1, tile=TILE, origin=[LAT0, LON0], built=datetime.date.today().isoformat(),
        terrain={k: load('terrain')[k] for k in ('x0', 'z0', 'cell', 'nx', 'nz')} | dict(file='terrain.bin', type='int16le', unit=.1, sea=-30) if (BUILD / 'terrain.pkl').exists() else None,
        sources=SOURCES,
        heights={k: round(v / n, 4) for k, v in sorted(src.items())}, buildings=n, columns=['i', 'j', 'buildings', 'roads', 'tallest', 'trees', 'kB'],
        places=load('places', [0]) if (BUILD / 'places.pkl').exists() else [],
        tiles=[[i, j, s['b'], s['r'], round(s['h']), s['t'], round(z / 1024, 1)] for i, j, s, z in rows])
    write_shores(D['areas'], L)
    (OUT / 'index.json').write_bytes(dumps(meta))
    # Preserve the provenance of labels that came from HDB rather than the OSM address tag.
    fallback = {b['id'] for b in D['o']['b'] if not b['tags'].get('addr:housenumber') and number(b)}
    labels = set()
    for i, j, *_ in rows:
        with gzip.open(OUT / f't/{i}_{j}.gz') as tile:
            for block in json.load(tile).get('b', []):
                if 'no' in block and block['id'] in fallback:
                    labels.add(block['id'])
    (ROOT / 'data/hdb-labels.json').write_bytes(dumps(sorted(labels)) + b'\n')
    save('stats', rows)
    z = np.array([r[3] for r in rows])
    print(f'{time.time()-t0:.0f}s tiles {len(rows)} MB {z.sum()/1e6:.1f} median kB {np.median(z)/1024:.1f} p95 {np.percentile(z,95)/1024:.1f} max {z.max()/1024:.1f} index kB {(OUT/"index.json").stat().st_size/1024:.0f}')
    print('buildings', sum(r[2]['b'] for r in rows), 'heights', dict(src), 'land km2', round(sum(r[2]['land'] for r in rows) / 1e6, 1))
if __name__ == '__main__': main()
