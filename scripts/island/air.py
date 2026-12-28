"""What the island needs to be seen from high up, all in the frame of base.webp:
air-land.webp   land that is not Singapore's (Johor, Batam), read from the satellite picture
air-lamps.webp  street lamps: light given off, drawn from the OpenStreetMap roads (Johor's too)
air-town.webp   red: homes, green: offices, shops, hotels, public halls, blue: what works all night: ports, aprons, plant, factories. Half the size
air-tint.webp   the colour of the light in each place, 200 m a dot, over the wider frame of around.webp
How strong each kind is and what colour comes from measuring NASA's photo ISS070-E-80842 zone by zone (scripts/check/iss.py). No pixel of the photo is used:
the zones and shapes are our own map's, and the photo gives one brightness and one colour for each kind of place.
Light is stored as sRGB, so the graphics card averages it rightly from far off; 1 is ROAD or TOWN times the light of a main road blurred to 60 m.
Run: python scripts/island/air.py   (30 s)"""
import glob, pickle, random, sys, time
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from scipy.optimize import nnls
import common; from common import *
if not (common.BUILD / 'raw_ways.pkl').exists(): common.BUILD = SHARED / 'build'
sys.path.insert(0, str(ROOT / 'scripts/check')); T0 = time.time()
X0, Z0, W, H = -28170., -20940., 54390., 35250.; ROAD, TOWN = 12., 8.
base = Image.open(OUT / 'base.webp'); w, h = base.size; srgb = lambda v: np.where(v <= .0031308, v * 12.92, 1.055 * np.maximum(v, 1e-9) ** (1 / 2.4) - .055); rng = np.random.default_rng(5)
a = np.asarray(base).astype(float) / 255; b = np.stack([nd.uniform_filter(a[..., i], 7) for i in range(3)], -1)
land = (np.maximum(b[..., 0], b[..., 1] * .94) - b[..., 2] > .013) & (a[..., 3] < .4)
yy, xx = np.mgrid[0:h, 0:w]; u, v = xx / w * 1400, yy / h * 907
# Only where another country is: north of the strait, and the islands of Batam in the south-east corner.
line = np.interp(u, [0, 90, 200, 300, 350, 420, 480, 530, 640, 740, 800, 930, 1090, 1160, 1175, 1250, 1320, 1400], [368, 285, 150, 60, 42, 66, 62, 12, 0, 30, 105, 126, 134, 90, 0, 40, 85, 130])
land &= (v < line) | ((v > 780) & (u > 1100)) | ((v > 750) & (u > 1320)) | ((v > 845) & (u > 740) & (u < 880))
land = nd.binary_closing(land, iterations=5); lab, c = nd.label(land); size = np.bincount(lab.ravel()); keep = size > 900; keep[0] = False; land = keep[lab]
hole, c = nd.label(~land); size = np.bincount(hole.ravel()); land |= (size < 5000)[hole]
land[:8] = land[8]; land[-8:] = land[-9]; land[:, :8] = land[:, 8:9]; land[:, -8:] = land[:, -9:-8]
g = nd.gaussian_filter(land.astype(float), 1.2) * 255; Image.fromarray(g.astype('u1')).resize((w // 4, h // 4), Image.BOX).save(OUT / 'air-land.webp', quality=70, method=6)
# ---- street lamps, three classes
S = 2; q = lambda p, k=1.: [((x - X0) / W * w * k, (z - Z0) / H * h * k) for x, z in p]
KIND = dict(motorway=0, trunk=0, primary=0, secondary=1, tertiary=1, residential=2, unclassified=2, living_street=2, pedestrian=2, service=3); lines = [[], [], [], []]
_, ways = load('raw_ways')
for v in ways.values():
    t, p = v[0], v[2]; k = KIND.get(t.get('highway', '').replace('_link', ''))
    if k is None or t.get('tunnel') == 'yes' or p is None or len(p) < 2 or t.get('lit') == 'no': continue
    lines[k].append(np.asarray(p, float)[:, :2])
def draw(l, width):
    im = Image.new('L', (w * S, h * S)); d = ImageDraw.Draw(im)
    for p in l: d.line(q(p, S), 255, width)
    return np.asarray(im.resize((w, h), Image.BOX)).astype('f4') / 255
road = [draw(l, wd) for l, wd in zip(lines, (3, 2, 2, 1))]
# lamps stand in beads along the road, and districts differ in how brightly they are lit
built = nd.gaussian_filter(road[2][::4, ::4], 5); built = np.pad(nd.zoom(built, 4, order=1), ((0, 8), (0, 8)), 'edge')[:h, :w]; spark = np.zeros((h, w), 'f4'); c_ = rng.random((h, w)) < .0022 * np.clip(built / .10, 0, 1.4); spark[c_] = 1.5 + 9 * rng.random(int(c_.sum())) ** 3; spark = nd.gaussian_filter(spark, .75) * 3.5      # courts, forecourts and building sites under floodlight
uneven = (.72 + .56 * rng.random((h, w))) * (.82 + .36 * nd.zoom(rng.random((h // 60 + 2, w // 60 + 2)), 60, order=1)[:h, :w]); road = [r * uneven for r in road]
# ---- buildings by what they are, and what works all night, at half the size
hw, hh = w // 2, h // 2; new = lambda: Image.new('F', (hw, hh)); L = {k: new() for k in ('homes', 'trade', 'factory', 'apron', 'east', 'west', 'tuas', 'plant', 'landed')}; D = {k: ImageDraw.Draw(v) for k, v in L.items()}; r = random.Random(7)
HOME = {'hdb-slab': 1, 'hdb-point': 1, 'hdb-new': 1.1, 'condo': .6, 'shophouse': .8, 'landed-terrace': .07, 'landed-semi': .06, 'bungalow': .05}; TRADE = dict(office=1, glass=1.2, hotel=1.3, mall=1.2, hospital=1, civic=.35, transport=.8, school=.06, carpark=.5, worship=.2)
Zn = json.loads(gzip.open(OUT / 'zones.bin').read()); works_ = Image.new('L', (hw, hh)); dw = ImageDraw.Draw(works_); ap = []
for f in glob.glob(str(OUT / 't/*.gz')):
    i, j = map(int, Path(f).stem.split('_')); d = json.loads(gzip.open(f).read()); R = lambda p: q([(i * TILE + p[k] / 10, j * TILE + p[k + 1] / 10) for k in range(0, len(p), 2)], .5)
    for a in d.get('a', []):
        if a['k'] == 'industrial': dw.polygon(R(a['p']), 1)
        if a['k'] == 'apron': ap.append(R(a['p']))
    for p in Zn.get(f'{i}_{j}', []): dw.polygon(R(p), 1)
    for b in d.get('b', []):
        k, t = b.get('f'), b.get('h', 0)
        if k in HOME and HOME[k] < .1: D['landed'].polygon(R(b['p']), 1)
        if k in HOME: D['homes'].polygon(R(b['p']), HOME[k] * (.7 + .6 * r.random()) * (1 + t / 90))
        elif k in TRADE: D['trade'].polygon(R(b['p']), TRADE[k] * (.4 + 1.2 * r.random()) * (1 + t / 45))
isworks = np.asarray(works_) > 0
for f in glob.glob(str(OUT / 't/*.gz')):                                                   # factories: most dark, some with a floodlit yard
    i, j = map(int, Path(f).stem.split('_'))
    if i * TILE > -1000 and j * TILE > -9000: continue
    for b in json.loads(gzip.open(f).read()).get('b', []):
        c = b['p']; x, z = q([(i * TILE + sum(c[::2]) / len(c) / 5, j * TILE + sum(c[1::2]) / len(c) / 5)], .5)[0]
        if 0 <= x < hw and 0 <= z < hh and isworks[int(z), int(x)]:
            e = r.random(); s = (3 + 6 * r.random() if e < .10 else 1.2 if e < .4 else .25); u = r.uniform(.5, 1.3); D['factory'].ellipse([x - u, z - u, x + u, z + u], s)
for p in ap: D['apron'].polygon(p, 1)
for v in ways.values():                                                                    # runway edges and taxiways: thin and faint, as the photo has them
    t, p = v[0], v[2]
    if t.get('aeroway') in ('runway', 'taxiway') and p is not None and len(p) > 1: D['apron'].line(q(np.asarray(p, float)[:, :2], .5), .34 if t['aeroway'] == 'runway' else .17, 1)
wk = json.loads(gzip.open(OUT / 'working.bin').read()); PORT = ['east'] * 3 + ['west'] * 2 + ['tuas'] * 2; BLOB = []
for x, z, a, m, c in wk['rows']:
    a = math.radians(a / 10); s, t = math.sin(a) * m * 6.3, -math.cos(a) * m * 6.3; D[PORT[c // 10]].line(q([(x / 10 - s, z / 10 - t), (x / 10 + s, z / 10 + t)], .5), .30 + .75 * r.random() ** 2, 1); BLOB.append((PORT[c // 10], x / 10 + s * r.uniform(-.8, .8), z / 10 + t * r.uniform(-.8, .8), r.random()))
for x, z, l, m, c in wk['quays']:
    a = math.radians(l / 10); D[PORT[c]].line(q([(x / 10, z / 10), (x / 10 + math.sin(a) * m / 10, z / 10 - math.cos(a) * m / 10)], .5), 1.7, 2)
for p, x, z, e in BLOB:                                                                    # masts: the photo shows a port as rows of blobs
    if e < .45: (x, z), = q([(x, z)], .5); u = .7 + e; D[p].ellipse([x - u, z - u, x + u, z + u], 1.6 + 3 * e)
for v, big in ((wk['units'], 1.2), (wk['infill'], .7), (wk['tanks'], .3)):
    for u in v:
        a = u[1:3] if v is wk['tanks'] else u[:2]; x, z = q([(a[0] / 10, a[1] / 10)], .5)[0]; e = r.uniform(.4, 1.1) * big; D['plant'].ellipse([x - e, z - e, x + e, z + e], big * r.choice((.3, .6, 1, 1, 2.2)))
(fx, fz), = q([(-16205, 1735)], .5); [D['plant'].ellipse([fx - u, fz - u, fx + u, fz + u], s) for u, s in ((9, .5), (5, 1.6), (2.5, 6))]                    # the refinery that is flaring
def base_(x, z): return np.exp(-(((x - 19150) / 950) ** 2 + ((z + 3500) / 1300) ** 2) ** 2)                                                # the naval base east of Changi
sea = np.asarray(Image.open(OUT / 'air-land.webp').convert('L').resize((hw, hh))) > 100
T = {k: np.asarray(v).astype('f4') for k, v in L.items()}; landed = T.pop('landed'); hz, hx = np.mgrid[0:hh, 0:hw]; hx, hz = X0 + (hx + .5) * W / hw, Z0 + (hz + .5) * H / hh
b_ = base_(hx, hz); T['factory'] += 1.6 * b_ * (T['trade'] + T['homes'] + T['factory']); T['trade'] *= 1 - b_; T['homes'] *= 1 - b_                 # its lamps are sodium, whatever the building
T['trade'] = nd.gaussian_filter(T['trade'], 1.0) * (.50 + .75 * np.exp(-((hx + 100) ** 2 + (hz - 350) ** 2) / 1700 ** 2))                                # away from the centre shops and offices stand out much less
print('drawn', round(time.time() - T0), 's', flush=True)
# ---- how strong: the photo's mean light over each zone, blurred to 60 m, against main roads
import iss
lin_ = lambda v: np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)
Z = iss.zones(); P = iss.table(iss.photo(), Z); blur = lambda a: nd.zoom(nd.gaussian_filter(a, 60 / 13.28 / 2.355 * a.shape[0] / h * 1.8), (iss.NZ / a.shape[0], iss.NX / a.shape[1]), order=1)
SPARK = .55; CARPET = .42; LIFE = dict(homes=.35 + .65 * .20, trade=.25 + .75 * .11)                                    # at the photo's hour, 00:43, as air.ts has it
lay = {'main': road[0], 'middle': road[1], 'small': road[2] + .35 * road[3] + SPARK * spark, **{k: v * LIFE.get(k, 1) for k, v in T.items()}}; B = {k: blur(v) + (CARPET * blur(nd.gaussian_filter(v, 8)) if k in ('main', 'middle', 'small') else 0) for k, v in lay.items()}
use = [k for k in Z if k not in ('forest, no road', 'reservoirs', 'eastern anchorage', 'open sea', 'Johor Bahru', 'Changi field')]; A = np.array([[B[k][Z[z]].mean() for k in lay] for z in use]); y = np.array([P[z][1] for z in use]); prior = dict(main=9, middle=5, small=2.6, homes=1.6, trade=5, factory=2, apron=1.6, east=1.4, west=2.6, tuas=1.9, plant=2.2); x0 = np.array([prior[k] for k in lay]); lam = .05
# a main road is lit a tenth more than a middling one
tie = np.zeros(len(lay)); tie[0], tie[1] = .4, -.4 * 1.1; x = nnls(np.r_[A / y[:, None], np.diag(lam / x0), tie[None]], np.r_[np.ones(len(y)), np.full(len(x0), lam), 0])[0]; k = dict(zip(lay, x)); k['main'] *= .84; k['middle'] *= .9; k['trade'] *= 1.35; k['homes'] *= .78; k['small'] *= .84; k['east'] *= .9; k['apron'] *= 1.45; k['east'] *= .78; k['factory'] *= 1.1;                 # the game's film curve presses the brightest places down; checked with iss.py
print('strengths', {a: round(float(b), 2) for a, b in k.items()})
for z, a, b in zip(use, A @ x, y): print(f'  {z:32} photo {b:5.2f}  map {a:5.2f}')
# ---- Johor and Batam: patches of old amber lamps and of new white ones; country roads are dark
abroad = np.asarray(Image.open(OUT / 'air-land.webp').convert('L').resize((w, h))) > 100; dens = nd.zoom(nd.gaussian_filter((road[2] + road[1])[::4, ::4], 9), 4, order=1)[:h, :w]; dens = np.pad(dens, ((0, h - dens.shape[0]), (0, w - dens.shape[1])), 'edge'); dark = np.where(abroad, np.clip(dens / .06, .05, 1) * 2.1, 1.)
R_ = (road[0] * k['main'] + road[1] * k['middle'] + (road[2] + .35 * road[3] + SPARK * spark) * k['small']) * dark
Image.fromarray((srgb(np.clip(R_ / ROAD, 0, 1)) * 255 + .5).astype('u1')).save(OUT / 'air-lamps.webp', quality=46, method=6)
work = sum(T[a] * k[a] for a in ('factory', 'apron', 'east', 'west', 'tuas', 'plant')); town = np.stack([T['homes'] * k['homes'], T['trade'] * k['trade'], work], -1); town = nd.gaussian_filter(town, (.8, .8, 0))
Image.fromarray((srgb(np.clip(town / TOWN, 0, 1)) * 255 + .5).astype('u1')).save(OUT / 'air-town.webp', quality=60, method=6)
# ---- colour: red and blue against green, as the photo shows each kind of place
AX, AZ, AW, AH = -65000., -56600., 140000., 98000.; tw, th = 700, 490; tx, tz = np.meshgrid(AX + (np.arange(tw) + .5) * AW / tw, AZ + (np.arange(th) + .5) * AH / th)
def put(m, x, z, order=0): i = np.array([(z - Z0) / H * m.shape[0] - .5, (x - X0) / W * m.shape[1] - .5]); return nd.map_coordinates(m.astype('f4'), i, order=order, mode='constant')
rg, bg = np.full(tx.shape, P['main roads'][2]), np.full(tx.shape, P['main roads'][3]); n = lambda c: nd.gaussian_filter(rng.random((th, tw)), c)
foreign = (put(sea, tx, tz, 1) > .3) | (tx < X0) | (tx > X0 + W) | (tz < Z0) | (tz > Z0 + H); p1 = n(3); p1 = np.clip((p1 - p1.mean()) / p1.std(), -2, 2); bright = np.ones(tx.shape)
# Across the water the lamps change from one district to the next: the photo's mean colour and strength over each, as circles: x, z, radius
AWAY = {'Johor Bahru, the centre': (-12000, -24000, 4500), 'Johor Bahru, east': (-6000, -27700, 3500), 'Ulu Tiram road': (-12000, -32700, 4000), 'Skudai': (-24700, -28000, 2500), 'Bukit Indah': (-22700, -22000, 3000), 'Pulai': (-29300, -20000, 2500), 'Gelang Patah': (-25300, -14000, 3000), 'Senai': (-24000, -36000, 4000), 'Senai, east': (-18700, -37300, 3000),
        'Pasir Gudang': (6700, -20000, 4500), 'Masai': (0, -23300, 2500), 'Pasir Gudang, east': (14700, -19300, 2500), 'Tanjung Pelepas': (-34300, -7600, 3000), 'Pengerang': (34000, -9300, 3200), 'Batu Ampar': (16700, 11900, 1300), 'Batam': (18000, 14700, 3000), 'Sekupang': (12000, 19300, 4000), 'Kulai': (-38000, -25300, 3000)}
from PIL import Image as _I; al = lin_(np.asarray(_I.open(OUT / 'around-lamps.webp').convert('RGB')).astype('f4')[..., 0] / 255) * ROAD; ay, ax = np.mgrid[0:al.shape[0], 0:al.shape[1]]; axw, azw = AX + (ax + .5) * AW / al.shape[1], AZ + (ay + .5) * AH / al.shape[0]
unit = np.median((iss.photo() @ [.2126, .7152, .0722])[Z['main roads']]); wsum, rs, bs, ls = np.full(tx.shape, .06), np.full(tx.shape, .06 * 1.12), np.full(tx.shape, .06 * .66), np.full(tx.shape, .06 * .8)
for nm, (x, z, rr) in AWAY.items():
    gy, gx_ = np.mgrid[-1:1:60j, -1:1:60j]; inn = gy ** 2 + gx_ ** 2 < 1; c = iss.at(x + gx_[inn] * rr, z + gy[inn] * rr); c = np.maximum(c - np.percentile(c, 4, 0), 0); m_ = c.mean(0); own = al[(axw - x) ** 2 + (azw - z) ** 2 < rr * rr].mean(); light = float((m_ @ [.2126, .7152, .0722]) / unit)
    a, b, l = m_[0] / m_[1], m_[2] / m_[1], np.clip(light / max(own, .02), .3, 1.35); print(f'  {nm:26} r/g {a:4.2f}  b/g {b:4.2f}  photo {light:4.2f}  map {own:4.2f}  times {l:4.2f}'); w_ = np.exp(-((tx - x) ** 2 + (tz - z) ** 2) / (rr * 1.05) ** 2); wsum += w_; rs += w_ * a; bs += w_ * b; ls += w_ * l
rg = np.where(foreign, rs / wsum * (1 + .16 * p1), rg); bg = np.where(foreign, bs / wsum * (1 - .14 * p1), bg); bright = np.where(foreign, ls / wsum, 1.)
m = np.clip(put(nd.gaussian_filter(landed, 7), tx, tz, 1) / .11, 0, 1); rg = rg * (1 - m) + 1.04 * m; bg = bg * (1 - m) + .52 * m; p3 = n(1.5); p3 = np.clip((p3 - p3.mean()) / p3.std(), -2, 2); at = np.exp(-((tx + 16205) ** 2 + (tz - 1735) ** 2) / 900 ** 2)
rg = np.where(foreign, rg, rg * (1 + .075 * p3)); bg = np.where(foreign, bg, bg * (1 - .085 * p3))                                          # landed estates still look brown beside the flats; no two districts have quite the same lamps
for name, key in (('Pasir Panjang port', 'west'), ('Keppel, Brani, Tanjong Pagar', 'east'), ('Tuas port', 'tuas'), ('Changi aprons', 'apron'), ('Jurong Island plant', 'plant'), ('Tuas and Pioneer works', 'factory')):
    m = put(nd.zoom(nd.gaussian_filter(np.minimum(T[key], 1), 5 if key != 'factory' else 9), 1, order=1), tx, tz, 1); m = np.clip(m / (.10 if key in ('plant', 'factory') else .16), 0, 1); m = m * m * (3 - 2 * m); a, b = P[name][2:4]
    if key in ('west', 'east', 'apron'): a, b = a ** 1.4 * 1.03, b ** 1.4                                                    # bright places lose colour in the film curve: start with more
    if key == 'plant': p2 = n(3); p2 = (p2 - p2.min()) / np.ptp(p2); hot = np.clip((p2 - .5) / .12, 0, 1); hot = np.where((tx > -12700) & (tx < -8900) & (tz > 4700) & (tz < 7200), 1.25, np.maximum(hot * .8, 1.5 * at)); a, b = .86 + .62 * hot, .76 - .32 * hot                 # white lamps, and quarters of old sodium ones
    rg = rg * (1 - m) + a * m; bg = bg * (1 - m) + b * m
m = base_(tx, tz); rg = rg * (1 - m) + 1.75 * m; bg = bg * (1 - m) + .32 * m                                      # the naval base still burns sodium
c = np.stack([rg, np.ones_like(rg), bg], -1); c *= (bright / (c @ np.array([.2126, .7152, .0722])))[..., None]; Image.fromarray((srgb(np.clip(c / 2, 0, 1)) * 255 + .5).astype('u1')).save(OUT / 'air-tint.webp', quality=82, method=6)
for f in ('air-lamps', 'air-town', 'air-tint', 'air-land'): print(f, (OUT / f'{f}.webp').stat().st_size // 1000, 'kB')
# a look at it without the game
lin = lambda v: np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4); ti = np.stack([nd.map_coordinates(c[..., e], [((iss.gz - AZ) / AH * th - .5), ((iss.gx - AX) / AW * tw - .5)], order=1) for e in range(3)], -1)
I = (blur(R_) + CARPET * blur(nd.gaussian_filter(R_, 8)))[..., None] * ti + blur(work)[..., None] * ti + blur(T['homes'] * k['homes'] * LIFE['homes'])[..., None] * np.array([.80, 1, .70]) + blur(T['trade'] * k['trade'] * LIFE['trade'])[..., None] * np.array([1.0, 1, .95]); O = iss.table(I, Z)
for z in Z: print(f'  {z:32} photo {P[z][1]:5.2f} {P[z][2]:5.2f} {P[z][3]:5.2f}   map {O[z][1]:5.2f} {O[z][2]:5.2f} {O[z][3]:5.2f}')
os.makedirs(ROOT / 'shots', exist_ok=True); Image.fromarray((srgb(np.clip(I * .35, 0, 1)) * 255).astype('u1')).save(ROOT / 'shots/air.jpg', quality=90); print(round(time.time() - T0), 's')
