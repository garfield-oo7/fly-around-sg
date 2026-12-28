"""Adds the buildings Google Open Buildings (June 2023, ODbL 1.0 option) saw on industrial, port and military land and the map does not have.
Run after tiles.py and working.py, before far.py. Place, size and height are measured; walls and roof are the typical look. Ids start with `g`.
In town the map is kept up to date, so a building it lacks there has most likely gone: those are left out. Safe to run again: it first removes what it added."""
import sys, shapely.affinity
from collections import Counter, defaultdict
from PIL import Image, ImageDraw
from pyproj import Transformer
from scipy import ndimage as nd
from shapely import STRtree
from shapely.geometry import Point, Polygon, box
from common import *
LANDS = ('industrial', 'military', 'aerodrome', 'dock', 'railway', 'quarry'); OUTW = Path(sys.argv[1]) if len(sys.argv) > 1 else OUT / 'working.bin'
def outline(rr, cc, x0, y1):
    """The cells' own outline. One rectangle when that is what it is, else steps of the rectangle's own grid, so walls stay square to each other."""
    g = shapely.union_all(shapely.box(x0 + cc * 2, y1 - rr * 2 - 2, x0 + cc * 2 + 2, y1 - rr * 2)); a = g.area; R = g.minimum_rotated_rectangle
    if a / R.area > .72: k = math.sqrt(a / R.area); return [shapely.affinity.scale(R, k, k)]
    c = np.asarray(R.exterior.coords); e = c[1] - c[0]; t = math.degrees(math.atan2(e[1], e[0])); o = R.centroid; q = shapely.affinity.rotate(g, -t, origin=o); bx = q.bounds; s = 6 if a > 900 else 4
    X, Y = np.meshgrid(np.arange(bx[0], bx[2], s), np.arange(bx[1], bx[3], s)); cells = shapely.box(X, Y, X + s, Y + s).ravel(); on = shapely.area(shapely.intersection(cells, q)) > .5 * s * s
    if not on.any(): return []
    u = shapely.union_all(cells[on]); return [shapely.affinity.rotate(Polygon(p.exterior), t, origin=o).simplify(.3) for p in polys(u) if p.area >= 60]
def main():
    z = np.load(raw('openb.npz')); p = z['p'] >= 55; H = z['h']; x0, y1 = int(z['x0']), int(z['y1']); T = Transformer.from_crs(4326, 32648, always_xy=True); I = Transformer.from_crs(32648, 4326, always_xy=True)
    utm = lambda c: np.c_[T.transform(*to_ll(c[:, 0], c[:, 1])[::-1])]; back = lambda c: np.c_[to_xz(*I.transform(c[:, 0], c[:, 1])[::-1])]
    o = load('osm'); im = Image.new('1', p.shape[::-1]); d = ImageDraw.Draw(im)
    def ink(g, w=0):
        c = utm(np.asarray(g.exterior.coords if g.geom_type == 'Polygon' else g.coords)); q = list(zip((c[:, 0] - x0) / 2, (y1 - c[:, 1]) / 2))
        d.polygon(q, fill=1) if g.geom_type == 'Polygon' else d.line(q, fill=1, width=max(1, round(w / 2)))
    for b in o['b']: ink(b['g'])
    w = json.loads(gzip.open(OUTW).read()); gone = Counter()
    for k, x, zz, r, *_ in w['tanks']: ink(Point(x / 10, zz / 10).buffer(r / 10 + 2))
    for y in w['yards']: ink(Polygon(list(zip(y[::2], y[1::2]))))
    ours = nd.binary_dilation(np.array(im), iterations=2); im.paste(0, (0, 0, *im.size))
    for r in o['r']:
        if not r['tn'] and r['k'] not in ('footway', 'path', 'steps', 'cycleway', 'track'): ink(r['g'], r['w'])
    for a in o['a']:
        if a['k'] in ('water', 'canal', 'river', 'runway', 'taxiway', 'apron', 'construction', 'dock') and not a['under']:
            for q in polys(a['g']): ink(q)
    ours |= np.array(im); left = nd.binary_opening(p & ~ours, iterations=2); lab, n = nd.label(left); obj = nd.find_objects(lab)
    zone = STRtree(Z := [q for a in o['a'] if a['k'] in LANDS for q in polys(a['g'])]); land = load('land')['land']; shapely.prepare(land); add = defaultdict(list); tot = 0; far = []; units = []
    for k, s in enumerate(obj):
        m = lab[s] == k + 1; a = int(m.sum()) * 4
        if a < 80: gone['small'] += 1; continue
        rr, cc = np.nonzero(m); h = H[s][m] / 10; h = h[h >= 0]
        for g in outline(rr + s[0].start, cc + s[1].start, x0, y1):
            g = shapely.transform(g, back); c = g.centroid
            if not len(zone.query(c, 'within')): gone['town'] += 1; continue
            if not land.contains(g): gone['shore'] += 1; continue
            R = g.minimum_rotated_rectangle.exterior.coords; e = sorted((math.dist(R[0], R[1]), math.dist(R[1], R[2])))
            if e[0] < 6 or e[1] / e[0] > 9: gone['thin'] += 1; continue
            t = float(np.percentile(h, 80)) if len(h) else 0
            if t < 2.5: gone['flat'] += 1; continue
            if -22500 < c.x < -9000 and c.y > -900 and (t >= 12 or g.area < 900):         # refinery structures on Jurong Island: working.py draws them
                e0, e1 = R[0], R[1]; e2 = R[2]; l0, l1 = math.dist(e0, e1), math.dist(e1, e2); dx, dz = (e1[0] - e0[0], e1[1] - e0[1]) if l0 >= l1 else (e2[0] - e1[0], e2[1] - e1[1])
                units.append([round(c.x, 1), round(c.y, 1), round(math.degrees(math.atan2(dx, -dz)) % 180, 1), round(min(l0, l1), 1), round(max(l0, l1), 1), round(min(t, 60), 1)]); gone['UNITS'] += 1; continue
            i, j = math.floor(c.x / TILE), math.floor(c.y / TILE); q = poly_dm(g, i * TILE, j * TILE)
            if q: add[i, j].append(dict(id=f'g{k}_{len(add[i, j])}', k='industrial', **q, h=round(max(3.5, min(t, 45)), 1), s='o', f='warehouse' if g.area > 700 and t < 16 else 'factory')); far.append((g, add[i, j][-1]['h'], add[i, j][-1]['f'])) if q and (t >= 14 or g.area > 2500) else None; tot += g.area; gone['ADDED'] += 1
    (Path(__file__).parent / 'units.json').write_text(json.dumps(units, separators=(',', ':'))); save('fill', far); done = 0
    for f in (OUT / 't').glob('*.gz'):
        key = tuple(map(int, f.stem.split('_'))); raw_ = gzip.open(f).read()
        if key not in add and b'"id":"g' not in raw_: continue
        t = json.loads(raw_); t['b'] = [b for b in t.get('b', []) if b['id'][0] != 'g'] + add.pop(key, []); write_gz(f, json.dumps(t, separators=(',', ':'), ensure_ascii=False).encode()); done += 1
    print(dict(gone), 'km2', round(tot / 1e6, 2), 'tiles', done, 'no tile for', sum(map(len, add.values())))
if __name__ == '__main__': main()
