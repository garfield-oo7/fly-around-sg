"""Deck heights for bridges and railway viaducts (build/decks.pkl, build/via.pkl) and the places list. Port of bridgeHeights in src/core/roads.ts,
solved once for the whole island so decks meet across tile edges."""
import heapq, re
from collections import defaultdict
import numpy as np, shapely
from scipy import ndimage as nd
from shapely import STRtree
from shapely.geometry import LineString
from common import *

def ground():
    t = load('terrain')
    return lambda x, z: nd.map_coordinates(t['dry'], [(np.asarray(z) - t['z0']) / t['cell'], (np.asarray(x) - t['x0']) / t['cell']], order=1, mode='nearest')

def solve(ways, fixed, target, slope, smooth):
    """ways: [(id, refs, pts)] -> {id: (LineString, heights)}. Shared map nodes are shared deck points."""
    xy, key, W = [], {}, []
    for wid, refs, pts in ways:
        line, ns = [], []
        def put(p, k):
            if k not in key: key[k] = len(xy); xy.append(p)
            ns.append(key[k]); line.append(p)
        put(pts[0], refs[0])
        for i in range(1, len(pts)):
            m = max(1, math.ceil(np.hypot(*(pts[i] - pts[i - 1])) / 8))
            for j in range(1, m): put(pts[i - 1] + (pts[i] - pts[i - 1]) * j / m, (wid, i, j))
            put(pts[i], refs[i])
        W.append((wid, np.array(line), ns))
    X = np.array(xy); fix = np.zeros(len(X), bool)
    for k, n in key.items():
        if not isinstance(k, tuple) and k in fixed: fix[n] = True
    y0 = target(X, W, fix); E = defaultdict(list)
    for _, l, ns in W:
        for a, b, d in zip(ns, ns[1:], np.hypot(*np.diff(l, axis=0).T)): E[a].append((b, max(d, .5))); E[b].append((a, max(d, .5)))
    # No point stands higher than a fixed end plus the steepest allowed ramp.
    y = y0.copy(); heap = [(v, i) for i, v in enumerate(y)]; heapq.heapify(heap)
    while heap:
        v, i = heapq.heappop(heap)
        if v > y[i] + 1e-9: continue
        for j, d in E[i]:
            if not fix[j] and v + slope * d < y[j] - 1e-9: y[j] = v + slope * d; heapq.heappush(heap, (y[j], j))
    src = np.array([a for a in E for _ in E[a]]); dst = np.array([b for a in E for b, _ in E[a]]); deg = np.bincount(src, minlength=len(X)); free = ~fix & (deg > 1)
    for _ in range(smooth):
        avg = np.bincount(src, y[dst], len(X)) / np.maximum(deg, 1); y[free] += (avg - y)[free] * .6
    return {wid: (LineString(l), y[ns]) for wid, l, ns in W}, y, X

def main():
    o, L = load('osm'), load('land'); g = ground(); land = L['land']; shapely.prepare(land)
    gy = lambda X: np.maximum(1.6, g(X[:, 0], X[:, 1]))
    R = {r['id']: r for r in o['r']}; br = [r for r in o['r'] if r['br'] and not r['tn']]
    fixed = {n for r in o['r'] if not r['br'] and not r['tn'] and r['ly'] >= 0 for n in r['refs']}
    def road_target(X, W, fix):
        G = gy(X); lay = np.ones(len(X))
        for wid, _, ns in W: lay[ns] = np.maximum(lay[ns], max(1, R[wid]['ly']))
        dry = shapely.contains_xy(land, X[:, 0], X[:, 1])
        return np.where(fix, G, np.where(dry, G + 5.6 * lay, np.maximum(G + 1.6, np.maximum(5.2, 5.6 * lay - .4))))
    decks, y, X = solve([(r['id'], r['refs'], np.array(r['g'].coords)) for r in br], fixed, road_target, .075, 6)
    print('road decks', len(decks), 'top', y.max().round(1), 'above ground p50/p95', np.percentile(y - gy(X), [50, 95]).round(1))
    save('decks', decks)
    # ---- railways: viaducts stand clear of the road decks they cross ----
    V = {v['id']: v for v in o['v']}
    # The Sentosa Express model supplies its own guideways, pillars and moving train.
    vb = [v for v in o['v'] if v['br'] and not v['under'] and v['n'] != 'Sentosa Express']
    vfixed = {n for v in o['v'] if not v['br'] for n in v['refs']}
    motor = [r['id'] for r in br if r['k'] not in ('footway', 'path', 'cycleway', 'steps')]; tr = STRtree([decks[i][0] for i in motor])
    def rail_target(X, W, fix):
        G = gy(X); t = G + 10.
        for wid, _, ns in W: t[ns] = G[ns] + dict(mrt=10.5, lrt=9.5, rail=6)[V[wid]['k']]
        P = shapely.points(X)
        for a, b in tr.query(P, 'dwithin', 9).T:
            l, ys = decks[motor[b]]; q = np.asarray(l.coords); k = np.argmin(np.hypot(*(q - X[a]).T)); t[a] = max(t[a], ys[k] + 6.5)
        # Hold the clearance for 60 m on both sides, or smoothing would dip into the road.
        return np.where(fix, G, t)
    via, y, X = solve([(v['id'], v['refs'], np.array(v['g'].coords)) for v in vb], vfixed, rail_target, .035, 25)
    print('viaducts', len(via), 'km', round(sum(l.length for l, _ in via.values()) / 1e3, 1), 'above ground p5/p50/p95', np.percentile(y - gy(X), [5, 50, 95]).round(1))
    save('via', dict(via=[(V[i]['k'], l, ys) for i, (l, ys) in via.items()], track=[(v['k'], v['g']) for v in o['v'] if not v['br'] and not v['under']]))
    places(o, land)

LANDMARKS = '''Marina Bay Sands;Gardens by the Bay;Singapore Flyer;Merlion Park;Esplanade;The Fullerton Hotel;National Gallery Singapore;Raffles Hotel;Fort Canning Park;Singapore Botanic Gardens;National Orchid Garden;Singapore Zoo;Night Safari;River Wonders;Bird Paradise;Jewel Changi Airport;Changi Airport;National Stadium;Universal Studios Singapore;Fort Siloso;Haw Par Villa;Jurong Lake Gardens;Chinese Garden;Japanese Garden;Science Centre Singapore;The Pinnacle@Duxton;Clarke Quay;Lau Pa Sat;Sultan Mosque;Masjid Sultan;Buddha Tooth Relic Temple and Museum;Sri Mariamman Temple;ION Orchard;The Istana;Bukit Timah Nature Reserve;MacRitchie Reservoir Park;Bedok Reservoir Park;East Coast Park;West Coast Park;Sungei Buloh Wetland Reserve;Labrador Nature Reserve;Mount Faber Park;Henderson Waves;VivoCity;Marina Barrage;ArtScience Museum;Coney Island Park;Pasir Ris Park;Punggol Waterway Park;Bishan-Ang Mo Kio Park;Admiralty Park;Kranji War Memorial;Singapore Turf Club;National University of Singapore;Nanyang Technological University;Changi Village;Chek Jawa;Tuas Checkpoint;Woodlands Checkpoint;Reflections at Keppel Bay;The Interlace;Golden Mile Complex;Kampong Lorong Buangkok;Supertree Grove;Tekka Centre;Mustafa Centre;Resorts World Sentosa;Tanjong Beach;Marina Bay Cruise Centre Singapore'''.split(';')
def places(o, land):
    P, seen = [], set()
    def add(n, x, z, k):
        if (n.lower(), k) in seen: return
        seen.add((n.lower(), k)); P.append(dict(n=n, x=round(float(x)), z=round(float(z)), k=k))
    # A station counts when trains have a stop there; the Jurong Region Line's are mapped but not open.
    clean = lambda n: re.sub(r'\s*(\(.*\)|(MRT|LRT)?( Station)?|(NS|EW|NE|CC|DT|TE|CG|BP|SW|SE|PE|PW|STC|PTC|CE)\d+)$', '', n).strip()
    stops, rows = defaultdict(list), [(t, x, z) for _, t, x, z in o['points']]
    for t, x, z in rows:
        if t.get('name') and t.get('railway') == 'stop': stops[clean(t.get('name:en') or t['name'])].append((x, z, t))
    stations = {clean(t.get('name:en') or t.get('name')): t for t, _, _ in rows if t.get('railway') == 'station' and t.get('name')}
    JRL = {'Bahar Junction', 'Bukit Batok West', 'Choa Chu Kang West', 'Corporation', 'Enterprise', 'Gek Poh', 'Hong Kah', 'Jurong Hill', 'Jurong Pier', 'Jurong Town Hall', 'Jurong West', 'Nanyang Crescent', 'Nanyang Gateway', 'Pandan Reservoir', 'Peng Kang Hill', 'Tawas', 'Tengah', 'Tengah Park', 'Tengah Plantation', 'Toh Guan', 'Tukang'}
    BP = {'Bangkit', 'Bukit Panjang', 'Fajar', 'Jelapang', 'Keat Hong', 'Pending', 'Petir', 'Phoenix', 'Segar', 'Senja', 'South View', 'Teck Whye'}
    PG = {'Coral Edge', 'Cove', 'Damai', 'Kadaloor', 'Meridian', 'Nibong', 'Oasis', 'Punggol Point', 'Riviera', 'Sam Kee', 'Samudera', 'Soo Teck', 'Sumang', 'Teck Lee'}
    for n, q in sorted(stops.items()):
        if n in JRL or len(n) == 1 or 'Loop' in n or n == 'A South': continue
        if n == 'Bukit Panjang': add(n, np.mean([v[0] for v in q]), np.mean([v[1] for v in q]), 'mrt')
        if n in BP | PG: add(n, np.mean([v[0] for v in q]), np.mean([v[1] for v in q]), 'lrt'); continue
        kinds = {v.get('station') for _, _, v in q} | {stations.get(n, {}).get('station')}
        light = 'light_rail' in kinds or any(v.get('light_rail') == 'yes' for _, _, v in q) and not any(v.get('subway') == 'yes' for _, _, v in q)
        add(n, np.mean([v[0] for v in q]), np.mean([v[1] for v in q]), 'monorail' if 'monorail' in kinds or n == 'Resorts World' else 'lrt' if light else 'mrt')
    for _, t, x, z in o['points']:
        n = t.get('name:en') or t.get('name')
        if not n: continue
        if t.get('place') in ('town', 'suburb'): add(n, x, z, 'town')
        elif t.get('place') in ('island', 'islet') and t.get('wikidata'): add(n, x, z, 'island')
        elif t.get('natural') == 'peak' and t.get('ele') and re.match(r'(Bukit|Mount|Telok|Peng|Fort|Jurong)', n): add(n, x, z, 'peak')
    want = {n.lower(): n for n in LANDMARKS}; got = {}
    for q in [(b['n'], b['g'], b['g'].area) for b in o['b'] if b['n'] and not b['part']] + [(a['n'], a['g'], a['g'].area) for a in o['a'] if a['n']]:
        k = q[0].lower()
        if k in want and q[2] > got.get(k, (0, 0))[0]: got[k] = (q[2], q[1])
    for _, t, x, z in o['points']:
        k = (t.get('name') or '').lower()
        if k in want and k not in got: got[k] = (0, shapely.Point(x, z))
    for k, (_, gm) in got.items(): c = gm.representative_point(); add(want[k], c.x, c.y, 'landmark')
    save('places', P); from collections import Counter
    print('places', Counter(p['k'] for p in P), 'landmarks not in the map', [want[k] for k in want if k not in got])
if __name__ == '__main__': main()
