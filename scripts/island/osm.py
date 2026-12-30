"""OpenStreetMap extract -> buildings, roads, areas, land, rails, points for the whole country (build/osm.pkl, build/land.pkl).
Same kinds, ids and height rules as scripts/data/build.mjs."""
import re, time
from collections import defaultdict
from multiprocessing import Process
import numpy as np, osmium, shapely
from osmium.filter import EntityFilter, EmptyTagFilter
from shapely import STRtree
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import polygonize, unary_union
from common import *

T0 = time.time()
def log(*a): print(f'{time.time()-T0:6.1f}s', *a, flush=True)
PBF = os.environ.get('ISLAND_PBF', str(raw('msb.osm.pbf')))
S, W, N, E = BBOX
BORDER = 536780

ROAD_WIDTH = dict(motorway=14, motorway_link=7, trunk=14, trunk_link=7, primary=13, primary_link=6.5, secondary=10.5, secondary_link=6, tertiary=8, tertiary_link=5, residential=7, unclassified=6.5, service=4.5, living_street=5.5, busway=7, pedestrian=6, track=3, cycleway=2.5, footway=2.5, path=1.8, steps=2.5, corridor=4, bridleway=2)
FLOOR = dict(apartments=3, residential=3, dormitory=3, house=3.3, detached=3.3, semidetached_house=3.3, terrace=3.3, hotel=3.5, office=4.1, commercial=4.1, retail=4.5, parking=3, warehouse=5, industrial=5, school=3.8, hospital=4.2)
GUESS = dict(house=2, detached=2, semidetached_house=2, terrace=3, apartments=10, residential=6, office=8, commercial=4, retail=2, hotel=6, industrial=2, warehouse=2, parking=4, school=4, church=3, temple=2, mosque=2)
SMALL = dict(roof=4, shelter=3, hut=3, kiosk=3, toilets=3.5, shed=3, garage=3, carport=3, guardhouse=3, pavilion=4, service=4, tent=5, train_station=5, construction=6)
NATURAL = dict(water='water', beach='beach', sand='sand', wood='wood', scrub='scrub', wetland='wetland', grassland='grass', heath='scrub', bare_rock='rock', rock='rock', reef='reef', shingle='sand', mud='mud')
LANDUSE = dict(grass='grass', meadow='grass', village_green='grass', recreation_ground='grass', forest='wood', flowerbed='flowerbed', reservoir='water', basin='water', plant_nursery='garden', allotments='garden')
LEISURE = dict(park='park', garden='garden', pitch='pitch', playground='playground', swimming_pool='pool', golf_course='golf_course', track='track', marina='marina', water_park='water_park', dog_park='dog_park', nature_reserve='park', resort='resort', fitness_station='fitness_station', stadium='stadium', sports_centre='sports_centre')
AEROWAY = dict(runway='runway', taxiway='taxiway', apron='apron', helipad='helipad', aerodrome='aerodrome')
RAIL = dict(subway='mrt', light_rail='lrt', monorail='lrt', rail='rail')
WET = {'water', 'river', 'canal', 'dock', 'boatyard'}

def num(v):
    if v is None: return None
    s = str(v).strip().replace(',', '.')
    m = re.match(r"^(\d+(?:\.\d+)?)\s*(?:'|ft|feet)", s)
    if m: return float(m[1]) * 0.3048
    m = re.match(r'^-?\d+(?:\.\d+)?', s)
    return float(m[0]) if m else None
yes = lambda v: v is not None and v != 'no'
name_of = lambda t: t.get('name') or t.get('name:en')
is_b = lambda t: yes(t.get('building')) and t['building'] != ''
is_p = lambda t: yes(t.get('building:part'))
# Way 130219141, Sungei Seletar at Lentor Avenue, is open water. Its layer=-1 only puts it below the bridge.
OPEN_SKY = {'w130219141'}
def underground(t, aid=None):
    return (t.get('location') == 'underground' or t.get('tunnel') == 'yes' or
            (num(t.get('level')) or 0) < 0 or (aid not in OPEN_SKY and (num(t.get('layer')) or 0) < 0))

def area_kind(t, rel):
    hw = t.get('highway')
    if hw in ('pedestrian', 'footway', 'path', 'steps', 'service', 'cycleway') and (t.get('area') == 'yes' or rel): return 'service_area' if hw == 'service' else 'plaza'
    if hw and hw != 'rest_area': return
    mm = t.get('man_made')
    if mm == 'pier': return 'pier'
    if mm == 'bridge': return 'bridge_deck'
    if mm in ('breakwater', 'groyne', 'embankment'): return mm
    if t.get('aeroway') in AEROWAY: return AEROWAY[t['aeroway']]
    if t.get('amenity') == 'fountain': return 'fountain'
    if t.get('leisure') in LEISURE: return LEISURE[t['leisure']]
    if t.get('natural') == 'water': return t['water'] if t.get('water') in ('river', 'canal') else 'water'
    if t.get('natural') == 'wetland': return 'mangrove' if t.get('wetland') == 'mangrove' else 'wetland'
    if t.get('natural') in NATURAL: return NATURAL[t['natural']]
    if t.get('waterway') in ('dock', 'riverbank', 'boatyard'): return 'river' if t['waterway'] == 'riverbank' else t['waterway']
    if t.get('landuse') in LANDUSE: return LANDUSE[t['landuse']]
    if t.get('amenity') == 'parking' and t.get('parking') not in ('underground', 'multi-storey'): return 'parking'
    if t.get('place') == 'square': return 'plaza'
    if t.get('railway') == 'platform' or t.get('public_transport') == 'platform': return 'platform'
    if t.get('tourism') in ('theme_park', 'attraction', 'zoo', 'aquarium'): return 'attraction'
    if t.get('amenity') in ('school', 'college', 'university', 'hospital', 'kindergarten'): return 'hospital' if t['amenity'] == 'hospital' else 'school'
    if t.get('landuse') and t['landuse'] != 'yes': return t['landuse']

# Top and underside where the height tag contradicts the storeys and the measured height.
MEASURED = {'w1006761185': (6.5, 5.9)}  # Animal Playground, Singapore Zoo: one storey, tagged 20 m. See src/island/mandaiSupports.ts.

def heights(t, kind, fp):
    mn = num(t.get('min_height'))
    if mn is None: mn = (num(t.get('building:min_level')) or 0) * FLOOR.get(kind, 3.5)
    mn = max(mn, 0)
    lv = num(t.get('building:levels'))
    rh = num(t.get('roof:height'))
    if rh is None and t.get('roof:levels'): rh = (num(t['roof:levels']) or 0) * 3
    tagged = num(t.get('height')) or num(t.get('building:height'))
    if tagged and tagged > 0 and tagged > mn: return dict(h=tagged, m=mn, l=lv, rh=rh, s='t')
    if lv and lv > 0: return dict(h=max(lv * FLOOR.get(kind, 3.5) + (rh or 0) + (1.5 if lv > 3 else .5), mn + 1), m=mn, l=lv, rh=rh, s='l')
    small = SMALL.get(kind, 3.2 if fp < 40 else 4.5 if fp < 120 else None)
    landed = kind in ('residential', 'apartments') and fp < 350
    h = small if small is not None else (3 if landed else GUESS.get(kind, 2 if fp < 400 else 3)) * FLOOR.get(kind, 3.5) + .5
    return dict(h=max(h, mn + 1), m=mn, l=lv, rh=rh, s='e')

def read_rels():
    rels, member = {}, set()
    for o in osmium.FileProcessor(PBF, osmium.osm.RELATION):
        t = o.tags
        ty = t.get('type')
        if ty not in ('multipolygon', 'building') and o.id != BORDER and t.get('place') not in ('island', 'islet'): continue
        ms = [(m.type, m.ref, m.role) for m in o.members]
        rels[o.id] = (dict(t), ms)
        member.update(r for ty2, r, _ in ms if ty2 == 'w')
    return rels, member
KEYS = ('building', 'building:part', 'highway', 'natural', 'landuse', 'leisure', 'waterway', 'railway', 'aeroway', 'man_made', 'amenity', 'tourism', 'place', 'aerialway', 'public_transport', 'historic', 'barrier')
def read_ways():
    rels, member = read_rels()
    ways = {}
    for w in osmium.FileProcessor(PBF, osmium.osm.NODE | osmium.osm.WAY).with_locations('sparse_mem_array').with_filter(EntityFilter(osmium.osm.WAY)):
        ns = w.nodes
        if len(ns) < 2: continue
        l = ns[0].location
        inside = l.valid() and S <= l.lat <= N and W <= l.lon <= E
        if not inside:
            l = ns[len(ns) // 2].location
            inside = l.valid() and S <= l.lat <= N and W <= l.lon <= E
        if not inside: continue
        t = w.tags
        if w.id not in member and not any(k in t for k in KEYS): continue
        try: c = [(n.lon, n.lat) for n in ns]
        except osmium.InvalidLocationError: continue
        a = np.array(c); x, z = to_xz(a[:, 1], a[:, 0])
        ways[w.id] = (dict(t), [n.ref for n in ns], np.c_[x, z])
    # Keep only relations with a member way in the box.
    rels = {k: v for k, v in rels.items() if any(ty == 'w' and r in ways for ty, r, _ in v[1])}
    save('raw_ways', (rels, ways)); log('ways', len(ways), 'relations', len(rels))
def read_nodes():
    nodes = []
    for n in osmium.FileProcessor(PBF, osmium.osm.NODE).with_filter(EmptyTagFilter()):
        l = n.location
        if S <= l.lat <= N and W <= l.lon <= E:
            x, z = to_xz(l.lat, l.lon); nodes.append((n.id, dict(n.tags), float(x), float(z)))
    save('raw_nodes', nodes); log('tagged nodes', len(nodes))
def read():
    """The extract is read once and cached. Delete build/raw_*.pkl after downloading a newer one."""
    jobs = [Process(target=f) for f, n in ((read_ways, 'raw_ways'), (read_nodes, 'raw_nodes')) if not (BUILD / f'{n}.pkl').exists()]
    for j in jobs: j.start()
    for j in jobs: j.join()
    log('read')
    return *load('raw_ways'), load('raw_nodes')

def stitch(ws):
    """Join ways end to end into rings by node id."""
    ends = defaultdict(list); pool = {}
    for k, (refs, pts) in enumerate(ws): pool[k] = (list(refs), pts); ends[refs[0]].append(k); ends[refs[-1]].append(k)
    rings, open_ = [], 0
    while pool:
        k, (refs, pts) = pool.popitem()
        while refs[0] != refs[-1]:
            j = next((j for j in ends[refs[-1]] if j in pool), None)
            if j is None: break
            r2, p2 = pool.pop(j)
            if r2[0] != refs[-1]: r2, p2 = r2[::-1], p2[::-1]
            refs = refs + r2[1:]; pts = np.r_[pts, p2[1:]]
        if refs[0] == refs[-1] and len(refs) > 3: rings.append(pts)
        else: open_ += 1
    return rings, open_

def rel_polys(ms, ways):
    ws = [(ways[r][1], ways[r][2], role) for ty, r, role in ms if ty == 'w' and r in ways]
    outer, _ = stitch([w[:2] for w in ws if w[2] in ('outer', '')]); inner, _ = stitch([w[:2] for w in ws if w[2] == 'inner'])
    ps = sorted((Polygon(r) for r in outer), key=lambda p: p.area)
    holes = [[] for _ in ps]
    for h in inner:
        q = Polygon(h)
        if not q.is_valid: q = q.buffer(0)
        if q.is_empty: continue
        rp = q.representative_point()
        for i, p in enumerate(ps):
            if (p if p.is_valid else p.buffer(0)).contains(rp): holes[i].append(h); break
    return [Polygon(p.exterior.coords, hs) for p, hs in zip(ps, holes)]

def biggest(p):
    q = polys(p)
    return max(q, key=lambda g: g.area) if q else None

def main():
    rels, ways, nodes = read()
    border = unary_union([p.buffer(0) for p in rel_polys(rels[BORDER][1], ways)])
    log('border', border.geom_type, round(border.area / 1e6, 1), 'km2', border.bounds)
    frame = box(*to_xz(N, W), *to_xz(S, E))

    # ---- land: coastlines run with land on their left ----
    coast = [w[2] for w in ways.values() if w[0].get('natural') == 'coastline']
    net = unary_union([LineString(c) for c in coast] + [frame.exterior])
    faces = [f for f in polygonize(net) if f.representative_point().within(frame)]
    a = np.concatenate([c[:-1] for c in coast]); b = np.concatenate([c[1:] for c in coast])
    d = b - a; L = np.hypot(*d.T); ok = L > .5; a, d, L = a[ok], d[ok], L[ok]
    left = a + d / 2 + np.c_[d[:, 1], -d[:, 0]] / L[:, None] * .2
    right = a + d / 2 - np.c_[d[:, 1], -d[:, 0]] / L[:, None] * .2
    tree = STRtree(faces); vote = np.zeros(len(faces))
    for side, sgn in ((left, 1), (right, -1)):
        _, f = tree.query(shapely.points(side), 'within'); np.add.at(vote, f, sgn)
    land_all = unary_union([f for f, v in zip(faces, vote) if v > 0])
    log('faces', len(faces), 'no vote', int((vote == 0).sum()), 'land km2', round(land_all.area / 1e6, 1))
    land = land_all.intersection(border)
    log('Singapore land km2', round(land.area / 1e6, 1))

    shapely.prepare(border)
    # ---- buildings ----
    otags, pparent, relonly = {}, {}, []
    for rid, (t, ms) in rels.items():
        if t.get('type') != 'building': continue
        outs = [ty + str(r) for ty, r, role in ms if role == 'outline']
        for o in outs: otags[o] = t
        if not outs and any(ty == 'w' and r in ways for ty, r, _ in ms): relonly.append((rid, t, ms))
        par = outs[0] if len(outs) == 1 else None if outs else f'r{rid}'
        if par:
            for ty, r, role in ms:
                if role == 'part': pparent[ty + str(r)] = par
    covered = {r for t, ms in rels.values() if t.get('type') == 'multipolygon' and (is_b(t) or is_p(t)) for ty, r, role in ms if role == 'outer'}
    B = []; skipped_under = 0
    def add(bid, t, p, part, shape):
        p = biggest(p)
        if p is None or p.area < 1: return
        p = p.simplify(.03)
        rp = p.representative_point()
        if not border.contains(rp): return
        v = t['building:part'] if part else t['building']
        kind = v if v != 'yes' else ('hotel' if t.get('tourism') == 'hotel' else 'office' if t.get('office') else 'retail' if t.get('shop') else 'temple' if t.get('amenity') == 'place_of_worship' else 'roof' if t.get('amenity') == 'shelter' else 'toilets' if t.get('amenity') == 'toilets' else 'yes')
        hs = heights(t, kind, p.area)
        if bid in MEASURED: hs['h'], hs['m'] = MEASURED[bid]
        if kind == 'roof' and not hs['m']: hs['m'] = max(hs['h'] - max(hs['rh'] or 0, .6), 0)
        keep = {k: t[k] for k in ('amenity', 'religion', 'tourism', 'shop', 'office', 'building:use', 'residential', 'parking', 'addr:housenumber', 'addr:street', 'addr:postcode', 'operator', 'healthcare', 'historic', 'aeroway', 'railway', 'industrial', 'start_date', 'building:material', 'roof:shape', 'house', 'leisure', 'public_transport', 'craft', 'man_made') if k in t}
        b = dict(id=bid, k=kind, g=p, c=t.get('building:colour') or t.get('building:color'), n=name_of(t), part=part, pr=pparent.get(shape) if part else None, tags=keep,
                 zero=not part and not num(t.get('height')) and not num(t.get('building:levels')), **hs)
        B.append(b)
    def consider(id0, t, ps):
        nonlocal skipped_under
        if id0 in otags: t = {**otags[id0], **t}
        part = not is_b(t) and is_p(t)
        if not is_b(t) and not part: return
        if t.get('building') in ('demolished', 'razed', 'no') or t.get('building:part') == 'no' and not is_b(t): return
        if t.get('location') == 'underground' or (t.get('underground') == 'yes' and not num(t.get('height'))) or ((num(t.get('layer')) or 0) < 0 and not num(t.get('height')) and t.get('height') != '0' and t.get('location') != 'surface') or (num(t.get('building:levels')) == 0 and (num(t.get('building:levels:underground')) or 0) > 0 and not num(t.get('height'))): skipped_under += 1; return
        ps = ps()
        for i, p in enumerate(ps): add(f'{id0}-{i}' if len(ps) > 1 else id0, t, p, part, id0)
    closed = lambda w: len(w[1]) > 3 and w[1][0] == w[1][-1]
    for wid, w in ways.items():
        if wid not in covered and closed(w) and (is_b(w[0]) or is_p(w[0]) or f'w{wid}' in otags): consider(f'w{wid}', w[0], lambda: [Polygon(w[2])])
    for rid, (t, ms) in rels.items():
        if t.get('type') == 'multipolygon' and (is_b(t) or is_p(t) or f'r{rid}' in otags): consider(f'r{rid}', t, lambda: rel_polys(ms, ways))
    for rid, t, ms in relonly:
        if not is_b(t): continue
        ps = [b for b in B if b['pr'] == f'r{rid}']
        if not ps: continue
        u = polys(unary_union([b['g'] for b in ps]))
        for i, p in enumerate(u): add(f'r{rid}-{i}' if len(u) > 1 else f'r{rid}', t, p, False, f'r{rid}')
        if len(u) > 1:
            for b in ps: b['pr'] = None
    log('buildings and parts', len(B), 'underground skipped', skipped_under)
    # Link parts to outlines, then describe how the outline and its parts relate (see scripts/data/build.mjs).
    outl = [b for b in B if not b['part']]; byid = {b['id']: b for b in B}; tree = STRtree([b['g'] for b in outl]); kids = defaultdict(list); drop = set()
    for p in B:
        if not p['part']: continue
        if p['pr'] not in byid:
            p['pr'] = None
            c = np.array(p['g'].representative_point().coords[0]); v = np.r_[[c], (lambda q: q + (c - q) * .15)(np.array(p['g'].exterior.coords)[:-1])]
            for j in sorted(tree.query(p['g']), key=lambda j: outl[j]['g'].area):
                g = outl[j]['g']
                if g.area > p['g'].area * .5 and shapely.contains_xy(g, v[:, 0], v[:, 1]).sum() >= len(v) * .6: p['pr'] = outl[j]['id']; break
        if p['pr']: kids[p['pr']].append(p)
    for bid, ks in kids.items():
        b = byid[bid]
        cov = min(1, unary_union([k['g'] for k in ks]).intersection(b['g']).area / b['g'].area)
        measured = [k for k in ks if k['s'] != 'e']
        top0 = b['zero'] and measured and cov >= .5
        po = top0 or cov >= .85
        low = min(k['m'] for k in ks); lifted = po and low > .5 and b['k'] != 'roof'
        if lifted: po = False; b.update(h=low, m=0, s='l' if ks[0]['s'] == 'l' else 't', l=None)
        if top0 and not lifted: t = max(measured, key=lambda k: k['h']); b.update(h=t['h'], m=0, s=t['s'])
        b['po'] = bool(po)
        for k in ks:
            if k['s'] == 'e' and b['s'] != 'e' and k['k'] != 'roof': k['h'] = max(b['h'], k['m'] + 1); k['s'] = b['s']
    log('parts', sum(b['part'] for b in B), 'with parent', sum(len(k) for k in kids.values()))

    # ---- roads, rails, areas ----
    R, V, A, T = [], [], [], []
    def add_area(aid, kind, t, ps):
        ps = [q for p in ps for q in polys(p)]
        for i, p in enumerate(ps):
            p = p.simplify(.1)
            if p.is_empty or p.area < 1 or p.geom_type != 'Polygon' or not border.intersects(p): continue
            A.append(dict(id=f'{aid}-{i}' if len(ps) > 1 else aid, k=kind, g=p, n=name_of(t), sport=t.get('sport'), sf=t.get('surface'), salt=t.get('salt'), under=underground(t, aid)))
    for wid, w in ways.items():
        t, _, pts = w; hw = t.get('highway'); cl = closed(w); st = is_b(t) or is_p(t)
        if t.get('natural') == 'tree_row': T.append(LineString(pts))
        kind = area_kind(t, False) if cl and (not st or t.get('man_made')) and not (t.get('place') and t['place'] not in ('square', 'islet', 'island')) else None
        if t.get('aeroway') in ('runway', 'taxiway') and not cl:
            add_area(f'w{wid}', t['aeroway'], t, [LineString(pts).buffer((num(t.get('width')) or (60 if t['aeroway'] == 'runway' else 25)) / 2, cap_style='flat', join_style='round', quad_segs=3)])
        elif kind: add_area(f'w{wid}', kind, t, [Polygon(pts)])
        elif hw and hw not in ('proposed', 'elevator', 'platform', 'rest_area', 'construction', 'corridor', 'raceway', 'bus_stop', 'razed', 'abandoned') and not st and t.get('indoor') != 'yes':
            g = LineString(pts)
            if not border.intersects(g): continue
            ln = num(t.get('lanes')); ow = t.get('oneway') in ('yes', '1', '-1') or t.get('junction') == 'roundabout' or hw == 'motorway'
            base = ROAD_WIDTH.get(hw, 4)
            wd = num(t.get('width')) or (ln * 3.4 if ln and hw not in ('footway', 'path', 'cycleway', 'steps') else max(base * .6, 4) if ow and base > 5 else base)
            R.append(dict(id=f'w{wid}', k=hw, g=g, refs=w[1], w=round(wd, 1), ln=ln and int(ln), ow=ow, br=yes(t.get('bridge')), tn=yes(t.get('tunnel')) and t['tunnel'] != 'building_passage', ly=int(num(t.get('layer')) or 0), sf=t.get('surface'), sv=t.get('service'), n=name_of(t)))
        if t.get('railway') in RAIL and not yes(t.get('tunnel')) and border.intersects(LineString(pts)):
            V.append(dict(id=f'w{wid}', k=RAIL[t['railway']], g=LineString(pts), refs=w[1], br=yes(t.get('bridge')), ly=int(num(t.get('layer')) or 0), n=name_of(t), under=underground(t)))
    for rid, (t, ms) in rels.items():
        if t.get('type') != 'multipolygon' or ((is_b(t) or is_p(t)) and not t.get('man_made')) or (t.get('place') and t['place'] not in ('square', 'islet', 'island')): continue
        kind = area_kind(t, True)
        if kind and any(ty == 'w' and r in ways for ty, r, _ in ms): add_area(f'r{rid}', kind, t, rel_polys(ms, ways))
    A.sort(key=lambda a: -a['g'].area)
    log('roads', len(R), 'rails', len(V), 'areas', len(A), 'tree rows', len(T))

    # ---- water at sea level is cut out of the land: rivers and reservoirs that the sea reaches or only a dam separates ----
    wet = [a for a in A if a['k'] in WET and not a['under'] and (a['g'].area > 3000)]
    # Hill reservoirs join the sea on paper through their spillways. Only water whose ground is below 6 m counts as sea level.
    dem = json.loads(raw('dem.json').read_text()); H = np.array([v or 0 for v in dem['dm']]).reshape(dem['ny'], dem['nx']) / 10
    def level(g):
        lat, lon = to_ll(*np.array([q.coords[0] for q in [g.representative_point()] + [shapely.line_interpolate_point(g.exterior, f, normalized=True) for f in np.arange(0, 1, .05)]]).T)
        return np.percentile(H[np.rint((lat - dem['lat0']) / dem['dlat']).astype(int).clip(0, dem['ny'] - 1), np.rint((lon - dem['lon0']) / dem['dlon']).astype(int).clip(0, dem['nx'] - 1)], 30)
    wet = [a for a in wet if level(a['g']) < 6 or a['id'].split('-')[0] in ('r9542146', 'r9569901') or a['n'] == 'Murai Reservoir']  # GEDTM30 puts Murai, a dammed creek, at 21 m
    geoms = [a['g'] for a in wet]; tree = STRtree(geoms); state = np.zeros(len(wet), bool)
    sea = shapely.boundary(land).segmentize(50)
    near = tree.query(sea, 'dwithin', 5); state[near] = True
    big = [i for i in tree.query(sea, 'dwithin', 90) if geoms[i].area > 1e5]; state[big] = True
    for i, a in enumerate(wet):
        if a['id'].split('-')[0] in ('r9542146', 'r9569901') or a['n'] in ('Pandan Reservoir', 'Murai Reservoir'): state[i] = True
    for _ in range(12):
        new = [j for i in np.flatnonzero(state) for j in tree.query(geoms[i], 'dwithin', 3) if not state[j]]
        if not new: break
        state[new] = True
    cut = unary_union([geoms[i] for i in np.flatnonzero(state)])
    log('carved water km2', round(cut.area / 1e6, 2), sorted({wet[i]['n'] for i in np.flatnonzero(state) if wet[i]['n']})[:80])
    land = unary_union([p for p in polys(land.difference(cut)) if p.area > 2])
    log('land without tidal water km2', round(land.area / 1e6, 1))
    save('land', dict(land=land, border=border, all=land_all, cut=cut))
    P = [n for n in nodes if border.contains(Point(n[2], n[3]))]
    save('osm', dict(b=B, r=R, v=V, a=A, t=T, points=P))
    log('saved')
if __name__ == '__main__': main()
