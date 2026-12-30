"""GEDTM30 -> public/island/terrain.bin: gzip of little-endian Int16 decimetres above sea, 30 m grid, rows north to south, water -30.
Filters roofs and tree clumps, levels the reclaimed waterfronts and lifts surveyed summits, like scripts/data/terrain.mjs."""
import json
import numpy as np, shapely, shapely.prepared
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from common import *

CELL, FINE, SEA = 30, 10, -3.0
# Summits OpenStreetMap lists without a height, or that need the published figure.
PUBLISHED = {'Bukit Timah Hill': 163.63, 'Bukit Timah': 163.63}
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))

def mask(geoms, x0, z0, nx, nz, cell):
    im = Image.new('1', (nx, nz)); d = ImageDraw.Draw(im)
    for g in geoms:
        for p in polys(g):
            for r, v in [(p.exterior, 1)] + [(i, 0) for i in p.interiors]:
                q = (np.asarray(r.coords)[:, :2] - (x0, z0)) / cell
                d.polygon([tuple(c) for c in q], fill=v)
    return np.array(im, bool)

def main():
    osm, L = load('osm'), load('land'); land_g = L['land']; L_prep = shapely.prepared.prep(land_g)
    a, b, c, d = land_g.bounds
    x0, z0 = math.floor((a - 300) / CELL) * CELL, math.floor((b - 300) / CELL) * CELL
    nx, nz = math.ceil((c + 300 - x0) / CELL) + 1, math.ceil((d + 300 - z0) / CELL) + 1
    fx, fz = (nx - 1) * 3 + 1, (nz - 1) * 3 + 1
    # A 30 m sample cannot separate the narrow Sungei Seletar from the
    # path on its bank. Keep support for the bank at survey height. The
    # exact cut for the water below uses the river polygons in L['cut'].
    channel = {'w130219141', 'w130219142', 'w130219144'}
    banks = [a['g'] for a in osm['a'] if a['id'].split('-')[0] in channel]
    land = mask([land_g, *banks], x0, z0, fx, fz, FINE)
    dem = json.loads(raw('dem.json').read_text())
    H = np.array([np.nan if v is None else v / 10 for v in dem['dm']], float).reshape(dem['ny'], dem['nx'])
    H[np.isnan(H)] = 0
    X, Z = np.meshgrid(x0 + np.arange(fx) * FINE, z0 + np.arange(fz) * FINE)
    lat, lon = to_ll(X, Z)
    measured = nd.map_coordinates(H, [(lat - dem['lat0']) / dem['dlat'], (lon - dem['lon0']) / dem['dlon']], order=1, mode='nearest')
    built = mask([b['g'] for b in osm['b'] if not b['part'] and b['k'] != 'roof' and b['g'].area > 300], x0, z0, fx, fz, FINE)
    def blur(v, w, s):
        n, q = nd.gaussian_filter(v * w, s / FINE, truncate=2.5), nd.gaussian_filter(w, s / FINE, truncate=2.5)
        return np.where(q > 1e-4, n / np.maximum(q, 1e-9), v)
    h = blur(measured, land * np.where(built, .02, 1.), 18)
    k = np.hypot(*np.mgrid[-3:4, -3:4]) <= 3
    lo = nd.minimum_filter(np.where(land, h, 1e3), footprint=k); hi = nd.maximum_filter(np.where(land & (lo < 900), lo, -1e3), footprint=k)
    h = np.where(land & (hi > -900), hi, h)
    h = blur(h, land.astype(float), 15)
    # Reclaimed and filled land stands about 2.5 m above the sea; the model reads much of it lower. Anything higher keeps its measured height.
    h = np.maximum(h, 2.5)
    # The three hand-made districts keep the levels their models were built on: copy their finished grids, blending over 150 m at the box edge.
    for reg, (la, lo_) in dict(downtown=(1.285, 103.856), south=(1.258, 103.816), eastcoast=(1.304, 103.928)).items():
        g = json.loads((ROOT / f'data/areas/{reg}.terrain.json').read_text()); ox, oz = to_xz(la, lo_)
        G = np.array(g['heights']).reshape(g['nz'], g['nx'])
        u, v = (X - ox - g['x0']) / g['cell'], (Z - oz - g['z0']) / g['cell']
        inside = (u >= 0) & (v >= 0) & (u <= g['nx'] - 1) & (v <= g['nz'] - 1)
        dry = G > 0; near = nd.distance_transform_edt(~dry, return_indices=True)[1]; G2 = G[near[0], near[1]]
        s = nd.map_coordinates(G2, [v[inside], u[inside]], order=1)
        edge = np.minimum.reduce([u, v, g['nx'] - 1 - u, g['nz'] - 1 - v])[inside] * g['cell']
        w = smooth(0, 150, edge); h[inside] = h[inside] * (1 - w) + s * w
    report = []
    for _, tg, px, pz in osm['points']:
        if tg.get('natural') not in ('peak', 'hill'): continue
        try: ele = PUBLISHED.get(tg.get('name')) or float(str(tg.get('ele', '')).split()[0])
        except (ValueError, IndexError): continue
        i, j = round((px - x0) / FINE), round((pz - z0) / FINE)
        if not (12 <= i < fx - 12 and 12 <= j < fz - 12): continue
        win = h[j - 12:j + 13, i - 12:i + 13]; q = np.unravel_index(win.argmax(), win.shape); before = win[q]
        # The bump peaks on an output grid point, so the 30 m grid keeps the summit.
        ti, tj = round((i - 12 + q[1]) / 3) * 3, round((j - 12 + q[0]) / 3) * 3; before = h[tj, ti]
        if ele - before > 25: continue                   # a wrong figure in the map (Farrer Road, 75 m) or a peak that isn't there
        if ele > before:
            r = 40; J, I = np.mgrid[max(0, tj - r):min(fz, tj + r + 1), max(0, ti - r):min(fx, ti + r + 1)]
            dd = np.hypot(J - tj, I - ti) * FINE; h[J, I] += (ele - before) * np.exp(-dd ** 2 / (2 * 75 ** 2)) * (dd < 400)
        report.append((tg.get('name'), ele, round(float(measured[j - 12:j + 13, i - 12:i + 13].max()), 1), round(float(before), 1), round(float(h[tj, ti]), 1)))
    # Shore: about 1.8 m at the water's edge, no higher than the distance inland allows.
    inland = np.maximum(0, nd.distance_transform_edt(land) * FINE - FINE)
    h = np.maximum(1.5, np.minimum(np.minimum(h, 163.63), 1.8 + inland * .75))
    # One surface level for each water body, from the lowest part of its bank. Sea-level water is 0.
    level, dig = {}, []
    tidal = shapely.prepared.prep(L['cut'])
    for ar in osm['a']:
        if ar['k'] not in ('water', 'river', 'canal', 'pool', 'dock', 'boatyard', 'fountain') or ar['under']: continue
        gm = ar['g']; rp = gm.representative_point()
        if ar['k'] in ('dock', 'boatyard') or tidal.contains(rp) or not L_prep.contains(rp): level[ar['id']] = 0.; continue
        c = np.array([gm.exterior.interpolate(d_).coords[0] for d_ in np.arange(0, gm.exterior.length, max(10, gm.exterior.length / 400))])
        v = nd.map_coordinates(h, [(c[:, 1] - z0) / FINE, (c[:, 0] - x0) / FINE], order=1, mode='nearest')
        level[ar['id']] = max(.3, round(float(np.percentile(v, 8)) - .3, 1))
        if gm.area > 2e4:                               # big enough for the elevation model to show the water itself
            i0, j0 = max(0, int((gm.bounds[0] - x0) / FINE)), max(0, int((gm.bounds[1] - z0) / FINE)); w_, h_ = int((gm.bounds[2] - gm.bounds[0]) / FINE) + 2, int((gm.bounds[3] - gm.bounds[1]) / FINE) + 2
            m = mask([gm.buffer(-20)], x0 + i0 * FINE, z0 + j0 * FINE, w_, h_, FINE); win = measured[j0:j0 + h_, i0:i0 + w_]; m = m[:win.shape[0], :win.shape[1]]
            if m.sum() > 20: level[ar['id']] = max(.3, round(float(np.median(win[m])), 1))
        if ar['k'] != 'pool' and gm.area > 2500: dig.append((level[ar['id']], gm))
    save('water', level)
    dry = h.copy()
    # The ground under a lake goes 1.5 m below its surface, and its bank never dips under it.
    for y, gm in dig:
        a_, b_, c_, d_ = gm.bounds; i0, j0 = max(0, int((a_ - x0) / FINE) - 4), max(0, int((b_ - z0) / FINE) - 4); w_, h_ = int((c_ - a_) / FINE) + 10, int((d_ - b_) / FINE) + 10
        m = mask([gm], x0 + i0 * FINE, z0 + j0 * FINE, w_, h_, FINE); win = h[j0:j0 + h_, i0:i0 + w_]; m = m[:win.shape[0], :win.shape[1]]
        near = nd.binary_dilation(m, iterations=4) & ~m; win[near] = np.maximum(win[near], y + .3); win[m] = y - 1.5
    # A 30 m cell counts as land when its own point is land.
    out = np.where(land, h, SEA)[::3, ::3]
    q = np.rint(out * 10).astype('<i2')
    n = write_gz(OUT / 'terrain.bin', q.tobytes())
    save('terrain', dict(x0=x0, z0=z0, cell=CELL, nx=nx, nz=nz, h=out, dry=dry[::3, ::3], report=report, bytes=n))
    print('terrain', nx, nz, n, 'max', out.max(), 'water bodies', len(level)); print(*[(a['n'], level[a['id']]) for a in osm['a'] if a['n'] and 'Reservoir' in a['n'] and a['id'] in level])
if __name__ == '__main__': main()
