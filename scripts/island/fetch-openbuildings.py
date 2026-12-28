"""Google Open Buildings 2.5D Temporal (ODbL 1.0 option, public bucket, no key): building height and presence for June 2023 over Singapore,
read at the 2 m overview, land blocks only. Saves data/raw/island/openb.npz (UTM 48N, metres)."""
import json, urllib.request, struct
from concurrent.futures import ThreadPoolExecutor
import fsspec, numpy as np, shapely, tifffile
from pyproj import Transformer
from common import *
BASE = 'https://storage.googleapis.com/open-buildings-temporal-data/v1/'
def get(u, a=None, n=None):
    for t in range(6):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers={'Range': f'bytes={a}-{a+n-1}'} if n else {}), timeout=40).read()
        except Exception:
            if t == 5: raise
def main():
    T = Transformer.from_crs(4326, 32648, always_xy=True); L = load('land')['land']
    def utm(c): la, lo = to_ll(c[:, 0], c[:, 1]); return np.c_[T.transform(lo, la)]
    land = shapely.make_valid(shapely.transform(L.simplify(20), utm)).buffer(60); shapely.prepare(land)
    x0, y0, x1, y1 = [round(v / 2) * 2 for v in land.bounds]; W, H = (x1 - x0) // 2 + 2, (y1 - y0) // 2 + 2
    out = np.full((2, H, W), np.nan, np.float32)
    man = json.loads(get(BASE + 'manifests/31_EPSG_32648_2023_06_30.json')); jobs = []
    src = [(s['uris'][0], s['affineTransform']['translateX'], s['affineTransform']['translateY']) for s in man['tilesets'][0]['sources']]
    src = [s for s in src if land.intersects(shapely.box(s[1], s[2] - 12500, s[1] + 12500, s[2]))]
    def head(s):
        u = BASE + 'geotiffs/31' + s[0]; r = []
        with fsspec.open(u, block_size=2 ** 18).open() as f:
            p = next(p for p in tifffile.TiffFile(f).pages if p.shape[1] == 6250); n = math.ceil(6250 / p.tilewidth)
            for band in (1, 2):
                for k in range(n * n):
                    r0, c0 = k // n, k % n; bx, by = s[1] + c0 * p.tilewidth * 2, s[2] - r0 * p.tilelength * 2
                    i = band * n * n + k
                    if p.databytecounts[i] and land.intersects(shapely.box(bx, by - 1024, bx + 1024, by)): r.append((u, band, bx, by, p.dataoffsets[i], p.databytecounts[i], p.predictor))
        return r
    with ThreadPoolExecutor(16) as ex:
        jobs = [j for r in ex.map(head, src) for j in r]; print('files', len(src), 'blocks', len(jobs), 'MB', round(sum(j[5] for j in jobs) / 1e6), flush=True)
        def one(j):
            import zlib, imagecodecs
            u, band, bx, by, off, n, pred = j; b = zlib.decompress(get(u, off, n))
            a = np.frombuffer(b, '<f4').reshape(512, 512) if pred in (1, None) else imagecodecs.floatpred_decode(np.frombuffer(b, '<f4').reshape(512, 512)) if pred == 3 else np.cumsum(np.frombuffer(b, '<u4').reshape(512, 512), 1, dtype='<u4').view('<f4')
            a = np.where(a < -1, np.nan, a); c, r = round((bx - x0) / 2), round((y1 - by) / 2)
            c0, r0, c1, r1 = max(c, 0), max(r, 0), min(c + 512, W), min(r + 512, H)
            if c1 > c0 and r1 > r0:
                q = out[band - 1, r0:r1, c0:c1]; v = a[r0 - r:r1 - r, c0 - c:c1 - c]; m = np.isnan(q); q[m] = v[m]
        list(ex.map(one, jobs))
    h = np.nan_to_num(out[0], nan=-1); pr = np.nan_to_num(out[1], nan=0)
    np.savez_compressed(RAW / 'openb.npz', x0=x0, y1=y1, h=np.rint(h * 10).clip(-10, 30000).astype(np.int16), p=(pr * 100).clip(0, 100).astype(np.uint8))
    print('height range', np.nanmin(out[0]), np.nanmax(out[0]), 'presence', np.nanmax(out[1]), 'grid', W, H)
if __name__ == '__main__': main()
