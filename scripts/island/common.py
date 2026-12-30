"""Shared paths, projection and small geometry helpers for the island pipeline.
Frame: metres from 1.28500 N, 103.85600 E, x east, z south (the old `downtown` frame)."""
import gzip, json, math, os, pickle
from pathlib import Path
import numpy as np, shapely
from shapely.geometry import Polygon

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / 'data/raw/island'                       # downloads made by the scripts here
SHARED = Path(os.environ.get('ISLAND_RAW', RAW))
def raw(name):
    p = RAW / name
    return p if p.exists() else SHARED / name
BUILD = RAW / 'build'; BUILD.mkdir(parents=True, exist_ok=True)
OUT = ROOT / 'public/island'
TILE = 512
LAT0, LON0 = 1.285, 103.856
BBOX = (1.125, 103.55, 1.50, 104.13)                 # south, west, north, east. Pedra Branca (104.41 E) is outside.
_p = math.radians(LAT0)
MLAT = 111132.92 - 559.82 * math.cos(2 * _p) + 1.175 * math.cos(4 * _p) - 0.0023 * math.cos(6 * _p)
MLON = 111412.84 * math.cos(_p) - 93.5 * math.cos(3 * _p) + 0.118 * math.cos(5 * _p)

def to_xz(lat, lon): return (np.asarray(lon) - LON0) * MLON, -(np.asarray(lat) - LAT0) * MLAT
def to_ll(x, z): return LAT0 - np.asarray(z) / MLAT, LON0 + np.asarray(x) / MLON

def save(name, obj):
    with open(BUILD / f'{name}.pkl', 'wb') as f: pickle.dump(obj, f, -1)
def load(name, default=None):
    p = BUILD / f'{name}.pkl'
    if not p.exists():
        if default is None: raise FileNotFoundError(p)
        return default
    with open(p, 'rb') as f: return pickle.load(f)

def polys(g):
    """All valid polygons inside any geometry."""
    if g is None or g.is_empty: return []
    if not g.is_valid: g = shapely.make_valid(g)
    if g.geom_type == 'Polygon': return [g]
    return [p for s in getattr(g, 'geoms', []) for p in polys(s)]
def lines(g):
    if g is None or g.is_empty: return []
    if g.geom_type == 'LineString': return [g]
    return [p for s in getattr(g, 'geoms', []) for p in lines(s)]

def ring_dm(coords, ox, oz, outer):
    """Ring as flat decimetres from the tile corner. Outer rings have a negative shoelace sum in (x, z): counter-clockwise on a north-up map."""
    a = np.asarray(coords)[:-1, :2]
    q = np.rint((a - (ox, oz)) * 10).astype(int)
    q = q[np.any(q != np.roll(q, 1, 0), 1)]
    if len(q) < 3: return None
    x, z = q[:, 0], q[:, 1]
    s = int(np.dot(np.roll(x, 1), z) - np.dot(x, np.roll(z, 1)))
    if s == 0: return None
    if (s < 0) != outer: q = q[::-1]
    return q.ravel().tolist()
def poly_dm(p, ox, oz):
    r = ring_dm(p.exterior.coords, ox, oz, True)
    if r is None: return None
    o = {'p': r}
    h = [q for q in (ring_dm(i.coords, ox, oz, False) for i in p.interiors) if q]
    if h: o['H'] = h
    return o

def land_dm(p, ox, oz):
    """Keep rounding from joining two banks by a zero-width strip of land.

    The renderer builds a wall on every edge. At the mouth of Sungei
    Seletar that strip put a wall straight across 51 m of open water.
    Split rings that touch after rounding and discard collapsed lines.
    """
    packed = poly_dm(p, ox, oz)
    if not packed: return []
    def points(r): return np.asarray(r).reshape(-1, 2) / 10
    shape = Polygon(points(packed['p']), [points(h) for h in packed.get('H', [])])
    if shape.is_valid: return [packed]
    fixed = shapely.set_precision(shapely.make_valid(shape), .1)
    return [q for part in polys(fixed) if (q := poly_dm(part, 0, 0))]

def line_dm(c, ox, oz):
    q = np.rint((np.asarray(c)[:, :2] - (ox, oz)) * 10).astype(int)
    keep = np.r_[True, np.any(q[1:] != q[:-1], 1)]
    q = q[keep]
    return q.ravel().tolist() if len(q) > 1 else None

def write_gz(path, data):
    """ISLAND_FAST=1 skips zopfli, which makes plain gzip files about 5% smaller but takes a minute for the island."""
    path.parent.mkdir(parents=True, exist_ok=True)
    if os.environ.get('ISLAND_FAST'): b = gzip.compress(data, 9, mtime=0)
    else:
        import zopfli.gzip
        b = zopfli.gzip.compress(data, numiterations=2)
    path.write_bytes(b); return len(b)
def dumps(o): return json.dumps(o, separators=(',', ':'), ensure_ascii=False).encode()
