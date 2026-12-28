"""public/island/far.bin: every building of 14 m or more, or over 2,500 m2, as a simple block for the view beyond the streamed tiles.
Layout, little-endian, gzip: see the top of docs/island-data.md."""
import numpy as np, shapely
from common import *
from parts import prepare_buildings
CLASSES = 'hdb-slab hdb-point hdb-new condo office glass shophouse landed-terrace landed-semi bungalow mall school hospital hotel factory warehouse carpark worship civic transport farm misc'.split()
MIN_HEIGHT = 14
def main():
    o, H, F = load('osm'), load('heights'), load('facade'); own = {b['id']: b for b in o['b']}; rows = []
    prepare_buildings(o['b'], H, F, min_height=MIN_HEIGHT)
    for b in o['b']:
        h = H[b['id']][0] if b['id'] in H else b['h']
        if b.get('po') or b['k'] in ('construction',): continue
        host = own.get(b['pr'], b)
        if not (h >= MIN_HEIGHT or b['g'].area > 2500) or b['part'] and h < MIN_HEIGHT: continue
        g = max(polys(b['g'].simplify(1.2)), key=lambda p: p.area, default=None)
        if g is None or g.area < 20: continue
        c = host['g'].centroid; i, j = math.floor(c.x / TILE), math.floor(c.y / TILE); r = np.array(ring_dm(g.exterior.coords, 0, 0, True) or []).reshape(-1, 2)
        if 3 <= len(r) <= 255: rows.append((i, j, CLASSES.index(F[b['id']]), min(65535, round(h * 10)), round((b['m'] or 0) * 10), r))
    for g, h, f in load('fill', []):                                        # buildings added by fill.py
        c = g.centroid; i, j = math.floor(c.x / TILE), math.floor(c.y / TILE); r = np.array(ring_dm(g.simplify(1.2).exterior.coords, 0, 0, True) or []).reshape(-1, 2)
        if 3 <= len(r) <= 255: rows.append((i, j, CLASSES.index(f), round(h * 10), 0, r))
    rows.sort(key=lambda r: (r[0], r[1], r[5][0, 0])); n = len(rows); pts = np.concatenate([r[5] - r[5][0] for r in rows])
    first = np.array([r[5][0] for r in rows]); col = lambda k, t: np.array([r[k] for r in rows], t).tobytes()
    data = b'FAR1' + np.array([n, len(pts)], '<u4').tobytes() + first[:, 0].astype('<i4').tobytes() + first[:, 1].astype('<i4').tobytes() + col(3, '<u2') + col(4, '<u2') + col(0, '<i2') + col(1, '<i2') + pts.astype('<i2').tobytes() + np.array([len(r[5]) for r in rows], 'u1').tobytes() + col(2, 'u1')
    assert np.abs(pts).max() < 32767; z = write_gz(OUT / 'far.bin', data); save('far', n); print('far', n, 'points', len(pts), 'MB', round(z / 1e6, 2))
if __name__ == '__main__': main()
