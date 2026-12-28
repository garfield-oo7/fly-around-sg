"""LTA street layers (SVY21 shapefiles) -> per-tile lists in build/lta.pkl. Lines are cut at the tile edge, simplified by at most 5 cm."""
from collections import Counter, defaultdict
from multiprocessing import Pool
import numpy as np, shapefile, shapely
from pyproj import Transformer
from common import *

# LVL_NUM: 2 is the ground, 9 and up are viaducts (kept in `lane2`, `arrow2`, `lamp2`), 7 and 8 are underground and left out.
# Checked against the map: 70 to 89% of lane marks at 9 and 10 lie by a mapped bridge, 61% at 8 by a tunnel. The few at 15 and 16 are at ground level.
GROUND = ('2', '', '15', '16')
LINES = dict(kerb='KerbLine/KerbLine', lane='LaneMarking/LaneMarking', rail='Railing/Railing', guard='GuardRail/GuardRail', wall='RetainingWall/RetainingWall', foot='Footpath/Footpath', cross='RoadCrossing/RoadCrossing')
POINTS = dict(arrow='ArrowMarking/ArrowMarking', lamp='LampPost/LampPost', bus='BusStopLocation/BusStop', bollard='Bollard/Bollard')
TF = Transformer.from_crs(3414, 4326, always_xy=True)
def project(a):
    lon, lat = TF.transform(a[:, 0], a[:, 1]); x, z = to_xz(lat, lon); return np.c_[x, z]
def reader(p): return shapefile.Reader(str(raw('lta/x') / p), encoding='utf-8', encodingErrors='replace')

def line_layer(key):
    r = reader(LINES[key]); attr = [tuple(q) for q in r.iterRecords(fields=['TYP_CD', 'LVL_NUM'])] if key == 'lane' else None
    pts, ids, own = [], [], []; n = 0
    for i, s in enumerate(r.iterShapes()):
        if not s.points: continue
        e = list(s.parts) + [len(s.points)]
        for a, b in zip(e, e[1:]):
            if b - a > 1: pts.extend(s.points[a:b]); ids.extend([n] * (b - a)); own.append(i); n += 1
    g = shapely.simplify(shapely.linestrings(project(np.array(pts)[:, :2]), indices=np.array(ids)), .05)
    ok = shapely.length(g) > .05; own = np.array(own)[ok]; g = g[ok]
    out = defaultdict(list); B = np.floor(shapely.bounds(g) / TILE).astype(int)
    for q, i, (a, b, c, d) in zip(g, own, B):
        at = (str(attr[i][0]), str(attr[i][1])) if attr else None
        for ti in range(a, c + 1):
            for tj in range(b, d + 1):
                ox, oz = ti * TILE, tj * TILE
                for s in ([q] if a == c and b == d else lines(shapely.clip_by_rect(q, ox, oz, ox + TILE, oz + TILE))):
                    p = line_dm(s.coords, ox, oz)
                    if not p: continue
                    if key == 'lane':
                        if at[1] in GROUND: out[ti, tj, 'lane'].append([at[0], *p])
                        elif int(at[1]) >= 9: out[ti, tj, 'lane2'].append([at[0], *p])
                    else: out[ti, tj, key].append(p)
    return key, dict(out), g if key in ('kerb', 'lane') else None, [attr[i] for i in own] if attr else None, len(g)

def point_layer(key):
    r = reader(POINTS[key]); f = dict(arrow=['TYP_CD', 'LVL_NUM', 'BEARG_NUM'], lamp=['LVL_NUM']).get(key)
    xy = project(np.array([s.points[0] for s in r.iterShapes()])); rec = [tuple(q) for q in r.iterRecords(fields=f)] if f else [()] * len(xy)
    out = defaultdict(list)
    for (x, z), a in zip(xy, rec):
        i, j = math.floor(x / TILE), math.floor(z / TILE); v = [round((x - i * TILE) * 10), round((z - j * TILE) * 10)]; k = key
        if key == 'arrow':
            lv = a[1]; v += [round(float(a[2] or 0)) % 360, a[0]]
        elif key == 'lamp': lv = a[0]
        else: lv = '2'
        lv = str(lv)
        if lv not in GROUND:
            if int(lv) < 9: continue
            k += '2'
        out[i, j, k].extend(v)
    return key, dict(out), None, None, len(xy)

def poly_layer(key):
    out = defaultdict(list)
    r = reader(dict(link='CoveredLinkWay/CoveredLinkWay', over='PedestrainOverheadbridge_UnderPass/PedestrainOverheadbridge')[key]); n = 0
    for sr in r.iterShapeRecords():
        e = list(sr.shape.parts) + [len(sr.shape.points)]; rec = sr.record.as_dict()
        if key == 'over' and rec['TYP_CD'] == 'PU': continue
        a, b = max(zip(e, e[1:]), key=lambda q: q[1] - q[0])
        if b - a < 4: continue
        for p in polys(shapely.Polygon(project(np.array(sr.shape.points[a:b])[:, :2])).simplify(.05))[:1]:
            c = p.centroid; i, j = math.floor(c.x / TILE), math.floor(c.y / TILE); d = poly_dm(p, i * TILE, j * TILE)
            if not d: continue
            n += 1
            if key == 'link': out[i, j, key].append(d['p'])
            else:
                try: h = float(rec['MIN_HT_NUM'])
                except (TypeError, ValueError): h = 0
                out[i, j, key].append(dict(p=d['p'], h=round(h, 1) if 3 < h < 15 else 5.4, **({} if 3 < h < 15 else {'e': 1}), **({'s': 1} if str(rec['SHLTR_IND']) in 'Yy1' and rec['SHLTR_IND'] else {})))
    return key, dict(out), None, None, n

def run(a): return a[0](a[1])
def main():
    jobs = [(line_layer, k) for k in LINES] + [(point_layer, k) for k in POINTS] + [(poly_layer, k) for k in ('link', 'over')]
    T = defaultdict(dict)
    with Pool(8) as p:
        for key, out, g, at, n in p.imap_unordered(run, jobs):
            for (i, j, k), v in out.items(): T[i, j][k] = v
            if g is not None: save('lta_' + key, (g, at))
            print(key, n, 'tiles', len({q[:2] for q in out}), flush=True)
    save('lta', dict(T))
if __name__ == '__main__': main()
