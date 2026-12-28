"""How near the night picture from high up comes to a photo taken from the International Space Station.
Photo: NASA ISS070-E-80842, 27 Jan 2024 00:43 SGT, 116 mm, looking straight down. Public domain, used for looking and measuring only: nothing of it is in the game.
  curl -A asset-fetch/1.0 -o data/raw/iss/ISS070-E-80842.JPG https://eol.jsc.nasa.gov/DatabaseImages/ESC/large/ISS070/ISS070-E-80842.JPG
Zones come from our own map. For each: brightness against the main roads, and red and blue against green. Both pictures are blurred to 60 m first.
  python scripts/check/iss.py                      the photo alone
  python scripts/check/iss.py pair shots/x/iss-26km.jpg out.jpg   the photo above our picture from 26 km, fov 58, same place
  python scripts/check/iss.py shots/x/iss-0043.jpg   and our own picture from 40 km, fov 50, over x -1000 z -3000, at 0.72 h"""
import glob, os, sys; sys.path.insert(0, 'scripts/island')
from common import *
from PIL import Image, ImageDraw
from scipy import ndimage as nd
X0, Z0, W, H = -28170., -20940., 54390., 35250.; NX, NZ = 2048, 1327; PX = W / NX
# where the photo shows a place: x, z in units of 30 km to photo pixels. Fitted to our road map by correlation (0.76 at 460 m blur, 0.42 at 40 m).
HOM = [965.936674, -767.832886, 2847.62825, 787.735413, 999.472742, 2696.30976, -.00581107485, .00883893494]
lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
gx, gz = np.meshgrid(X0 + (np.arange(NX) + .5) * PX, Z0 + (np.arange(NZ) + .5) * H / NZ)
def photo():
    a = lin(np.asarray(Image.open(os.path.expanduser('data/raw/iss/ISS070-E-80842.JPG')).convert('RGB')).astype('f4') / 255); x, z = gx / 3e4, gz / 3e4; h = HOM; w = h[6] * x + h[7] * z + 1; u, v = (h[0] * x + h[1] * z + h[2]) / w, (h[3] * x + h[4] * z + h[5]) / w
    return np.stack([nd.map_coordinates(nd.gaussian_filter(a[..., c], 1.8), [v, u], order=1, mode='nearest') for c in range(3)], -1)
_soft = {}
def at(x, z, blur=1.8):
    """The photo at any place on the map, not only inside our frame."""
    if blur not in _soft: a = lin(np.asarray(Image.open(os.path.expanduser('data/raw/iss/ISS070-E-80842.JPG')).convert('RGB')).astype('f4') / 255); _soft[blur] = [nd.gaussian_filter(a[..., c], blur) for c in range(3)]
    x, z = np.asarray(x) / 3e4, np.asarray(z) / 3e4; h = HOM; w = h[6] * x + h[7] * z + 1
    return np.stack([nd.map_coordinates(_soft[blur][c], [(h[3] * x + h[4] * z + h[5]) / w, (h[0] * x + h[1] * z + h[2]) / w], order=1, mode='constant') for c in range(3)], -1)
def ours(f, cx=-1000., cz=-3000., up=40000., fov=50.):
    a = lin(np.asarray(Image.open(f).convert('RGB')).astype('f4') / 255); h, w = a.shape[:2]; m = 2 * up * np.tan(np.radians(fov / 2)) / h; u, v = (gx - cx) / m + w / 2 - .5, (gz - cz) / m + h / 2 - .5; s = max(.1, 45 / m)
    return np.stack([nd.map_coordinates(nd.gaussian_filter(a[..., c], s), [v, u], order=1, mode='nearest') for c in range(3)], -1)
def zones():
    p = BUILD / 'iss-zones.npz'
    if p.exists(): return dict(np.load(p))
    q = lambda c, ox=0, oz=0: [((ox + x - X0) / PX, (oz + z - Z0) / H * NZ) for x, z in c]; new = lambda: Image.new('L', (NX, NZ)); I = {k: new() for k in ('main', 'small', 'forest', 'inland', 'runway', 'apron', 'home', 'works', 'land')}; D = {k: ImageDraw.Draw(v) for k, v in I.items()}
    for f in glob.glob(str(OUT / 't/*.gz')):
        i, j = map(int, Path(f).stem.split('_')); o = (i * TILE, j * TILE); d = json.loads(gzip.open(f).read()); R = lambda r: q([(r[k] / 10, r[k + 1] / 10) for k in range(0, len(r), 2)], *o)
        if d['land'] == 1: D['land'].rectangle([*q([(0, 0)], *o)[0], *q([(TILE, TILE)], *o)[0]], 255)
        elif d['land']: [D['land'].polygon(R(a['p']), 255) for a in d['land']]
        for a in d.get('a', []):
            k = {'wood': 'forest', 'forest': 'forest', 'nature_reserve': 'forest', 'water': 'inland', 'reservoir': 'inland', 'apron': 'apron', 'residential': 'home', 'industrial': 'works'}.get(a['k'])
            if k and len(a['p']) > 5: D[k].polygon(R(a['p']), 255)
        for r in d.get('r', []):
            if r.get('tn'): continue
            if r['k'].startswith(('motorway', 'trunk', 'primary')): D['main'].line(R(r['p']), 255, 1)
            elif r['k'].startswith(('residential', 'tertiary', 'secondary', 'unclassified', 'living')): D['small'].line(R(r['p']), 255, 1)
    w = json.loads(gzip.open(OUT / 'working.bin').read()); M = {k: np.asarray(v) > 0 for k, v in I.items()}; box = lambda x0, z0, x1, z1: (gx > x0) & (gx < x1) & (gz > z0) & (gz < z1)
    def port(k):
        i = new(); d = ImageDraw.Draw(i)
        for x, z, h, m, c in w['rows']:
            if c // 10 in k: a = math.radians(h / 10); s, t = math.sin(a) * m * 6.3, -math.cos(a) * m * 6.3; d.line(q([(x / 10 - s, z / 10 - t), (x / 10 + s, z / 10 + t)]), 255, 2)
        return nd.binary_closing(np.asarray(i) > 0, iterations=2)
    er = lambda m, n: nd.binary_erosion(m, iterations=n); near = nd.binary_dilation(M['main'] | M['small'], iterations=3); Z = {}
    Z['main roads'] = M['main'] & box(-18000, -20000, 14000, 2000); Z['small roads, homes'] = M['small'] & er(M['home'], 1) & ~nd.binary_dilation(M['main'], iterations=3); Z['city centre'] = box(-1300, -400, 700, 1500) & M['land']
    Z['Pasir Panjang port'] = port((3, 4)); Z['Keppel, Brani, Tanjong Pagar'] = port((0, 1, 2)); Z['Tuas port'] = port((5, 6)); Z['Changi aprons'] = M['apron'] & box(12000, -9500, 17500, -4000); Z['Changi field'] = box(14300, -8200, 16300, -5600) & M['land'] & ~nd.binary_dilation(M['apron'], iterations=5)
    Z['Jurong Island plant'] = M['works'] & box(-20500, -500, -13500, 6500) & M['land']; Z['Tuas and Pioneer works'] = M['works'] & box(-26500, -8000, -17500, -800) & M['land']; Z['forest, no road'] = er(M['forest'], 5) & ~nd.binary_dilation(near, iterations=7); Z['reservoirs'] = er(M['inland'], 5) & M['land'] & ~nd.binary_dilation(near, iterations=6)
    wet = ~nd.binary_dilation(M['land'], iterations=26); Z['eastern anchorage'] = wet & box(3500, 1500, 16500, 8000); Z['open sea'] = wet & box(9000, 9000, 20000, 13500); Z['Johor Bahru'] = box(-10500, -20800, -6200, -18200) & ~M['land']
    np.savez_compressed(p, **Z); return Z
def pair(f, out, up=26000., fov=58., cx=-1000., cz=-3000.):
    """The photo, laid in exactly the frame of our picture, above our picture."""
    o = Image.open(f).convert('RGB'); w, h = o.size; m = 2 * up * np.tan(np.radians(fov / 2)) / h; u, v = np.meshgrid(np.arange(w) + .5, np.arange(h) + .5); a = at(cx + (u - w / 2) * m, cz + (v - h / 2) * m)
    im = Image.new('RGB', (w, h * 2 + 8), 'white'); im.paste(Image.fromarray((np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055).clip(0, 1) * 255).astype('u1')), (0, 0)); im.paste(o, (0, h + 8)); im.save(out)
def table(a, Z):
    Y = a @ np.array([.2126, .7152, .0722]); o = {}; black = float(np.percentile(Y[Z['open sea']], 30)); dark = [float(np.percentile(a[..., c][Z['open sea']], 30)) for c in range(3)]; ref = float(np.median(Y[Z['main roads']])) - black
    for k, m in Z.items():
        c = np.maximum(a[m].mean(0) - dark, 1e-6); top = float((a[m].max(-1) > .93).mean()); o[k] = (float(np.median(Y[m]) - black) / ref, float(Y[m].mean() - black) / ref, c[0] / c[1], c[2] / c[1], top)
    return o
def grain(a, Z):
    """Is it a glow with grain, or bright wires on black? Built-up land in cells of 1.1 km: how much of a cell is under a fifth of its own mean, how much is burnt, and how uneven it is."""
    Y = a @ np.array([.2126, .7152, .0722]); Y = np.maximum(Y - np.percentile(Y[Z['open sea']], 30), 0); m = nd.binary_dilation(Z['small roads, homes'], iterations=3); n = 42; r = []
    for j in range(0, NZ - n, n):
        for i in range(0, NX - n, n):
            k = m[j:j + n, i:i + n]
            if k.mean() < .5: continue
            y = Y[j:j + n, i:i + n][k]; r.append(((y < .2 * y.mean()).mean(), (a[j:j + n, i:i + n][k].max(-1) > .93).mean(), y.std() / y.mean()))
    return np.mean(r, 0), len(r)
if __name__ == '__main__' and sys.argv[1:2] == ['pair']: pair(*sys.argv[2:4]); sys.exit()
if __name__ == '__main__':
    Z = zones(); P = table(photo(), Z); O = table(ours(sys.argv[1]), Z) if len(sys.argv) > 1 else None
    print(f"{'brightness against main roads (median)':34}  photo mean  r/g   b/g  burnt" + ('   |  ours  mean  r/g   b/g   | ours/photo mean' if O else '')); e = []
    for k in Z:
        p = P[k]; s = f'{k:34} {p[0]:6.2f} {p[1]:5.2f} {p[2]:5.2f} {p[3]:5.2f} {p[4]*100:5.1f}%'
        if O: q = O[k]; s += f'   | {q[0]:5.2f} {q[1]:5.2f} {q[2]:5.2f} {q[3]:5.2f}   | {q[1] / max(p[1], .01):5.2f}'; c = q[1] > .02; e.append((abs(math.log2(max(q[1], .01) / max(p[1], .01))), abs(q[2] - p[2]) if c else np.nan, abs(q[3] - p[3]) if c else np.nan, p[1]))      # black has no colour to compare
        print(s)
    for n, a in [('photo', photo())] + ([('ours', ours(sys.argv[1]))] if O else []): g, c = grain(a, Z); print(f'{n:6} homes, {c} cells of 1.1 km: {g[0]*100:4.1f}% nearly black, {g[1]*100:4.1f}% burnt, unevenness {g[2]:.2f}')
    if O:
        n = [k for k in Z if P[k][1] > .08]; l = [e[list(Z).index(k)] for k in n]
        for t, m in (('all lit zones', l), ('without open sea, where the photo has stray light', [v for k, v in zip(n, l) if k != 'open sea'])): print(f'{t}: brightness off by {np.mean([v[0] for v in m]):.2f} stops on average, worst {max(v[0] for v in m):.2f}; red/green off by {np.nanmean([v[1] for v in m]):.2f}, worst {np.nanmax([v[1] for v in m]):.2f}; blue/green by {np.nanmean([v[2] for v in m]):.2f}, worst {np.nanmax([v[2] for v in m]):.2f}')
