"""Facade class for every building (build/facade.pkl): tags first, then the HDB record, then land use, size, height and touching neighbours."""
from collections import Counter, defaultdict
import numpy as np, shapely
from shapely import STRtree
from common import *

BY_KIND = dict(school='school', university='school', college='school', kindergarten='school', hospital='hospital', clinic='hospital', hotel='hotel', warehouse='warehouse', storage_tank='misc', industrial='factory', factory='factory', manufacture='factory', data_center='factory',
    church='worship', mosque='worship', temple='worship', chapel='worship', shrine='worship', cathedral='worship', synagogue='worship', religious='worship', monastery='worship', parking='carpark', train_station='transport', transportation='transport', hangar='transport', terminal='transport', bus_station='transport', ferry_terminal='transport',
    public='civic', civic='civic', government='civic', museum='civic', library='civic', stadium='civic', grandstand='civic', sports_hall='civic', sports_centre='civic', community_centre='civic', fire_station='civic', police='civic', military='civic', farm='farm', farm_auxiliary='farm', greenhouse='farm', barn='farm', stable='farm', supermarket='mall', mall='mall', shophouse='shophouse',
    house=None, bungalow='bungalow', detached='bungalow', villa='bungalow', semidetached_house='landed-semi', terrace='landed-terrace', dormitory='condo', apartments='condo', condominium='condo')
BY_AMENITY = dict(school='school', university='school', college='school', kindergarten='school', hospital='hospital', clinic='hospital', place_of_worship='worship', parking='carpark', community_centre='civic', library='civic', police='civic', fire_station='civic', townhall='civic', courthouse='civic', theatre='civic', arts_centre='civic', bus_station='transport', ferry_terminal='transport', marketplace='misc')
SMALL = {'roof', 'shed', 'hut', 'kiosk', 'toilets', 'service', 'garage', 'carport', 'guardhouse', 'substation', 'utility', 'shelter', 'construction', 'tent', 'pavilion', 'ruins', 'gazebo', 'container'}

def main():
    o = load('osm'); H = load('heights'); hd = load('hdb'); B = [b for b in o['b'] if not b['part']]; G = np.array([b['g'] for b in B]); A = shapely.area(G); n = len(B); C = shapely.point_on_surface(G)
    U = [a for a in o['a'] if a['k'] in ('residential', 'commercial', 'retail', 'industrial', 'school', 'hospital', 'military', 'farmland', 'farmyard', 'religious', 'port', 'aerodrome', 'garages', 'railway', 'education')]
    use = [None] * n; b_, a_ = STRtree([u['g'] for u in U]).query(C, 'within')
    for b, a in sorted(zip(b_, a_)): use[b] = U[a]['k']                 # areas are sorted biggest first, so the smallest wins
    # Rows: footprints of like size that share a wall.
    T = STRtree(G); i, j = T.query(G, 'dwithin', .8); k = (i != j) & (A[i] < 420) & (A[j] < 420) & (A[i] > 30) & (A[j] > 30) & (np.maximum(A[i], A[j]) < 2.6 * np.minimum(A[i], A[j])); i, j = i[k], j[k]
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    _, comp = connected_components(coo_matrix((np.ones(len(i)), (i, j)), (n, n)), directed=False); size = np.bincount(comp)[comp]
    shop = shapely.points([(x, z) for _, t, x, z in o['points'] if t.get('shop') or t.get('office') or t.get('tourism') in ('hotel', 'hostel', 'guest_house') or t.get('amenity') in ('restaurant', 'cafe', 'bar', 'pub', 'fast_food', 'bank', 'clinic', 'pharmacy', 'money_transfer', 'karaoke_box')])
    has = np.zeros(n, bool); has[T.query(shop, 'dwithin', 2)[1]] = True; row_shops = np.bincount(comp, has)[comp] / size
    box = [g.minimum_rotated_rectangle for g in G]; c = [shapely.get_coordinates(q) for q in box]; side = np.array([sorted((np.hypot(*(q[1] - q[0])), np.hypot(*(q[2] - q[1])))) if len(q) > 3 else (1, 1) for q in c]); slim = side[:, 1] / np.maximum(side[:, 0], .1)
    out = {}; why = Counter()
    for q, b in enumerate(B):
        t, kd, h = b['tags'], b['k'], H[b['id']][0]; a = A[q]; r = hd['rec'].get(b['id']); u = use[q]; f, w = None, 'tags'
        is_hdb = b['id'] in hd['blk'] or r and r['residential'] == 'Y' and a > 200
        if r and r['multistorey_carpark'] == 'Y' and r['residential'] != 'Y': f, w = 'carpark', 'hdb'
        elif is_hdb and kd not in SMALL and (not r or r['residential'] == 'Y'):
            w = 'hdb'; y = int((r or {}).get('year_completed') or 0); f = ('mall' if a > 2500 else 'misc') if h < 12 and not r else 'hdb-new' if y >= 2000 or h > 80 else 'hdb-point' if h > 30 and a < 900 and slim[q] < 1.9 else 'hdb-slab'
        elif is_hdb and r: f, w = ('mall' if a > 2500 else 'civic' if r['miscellaneous'] == 'Y' and r['commercial'] != 'Y' else 'misc'), 'hdb'
        if not f and kd in SMALL: f = 'misc'
        if not f and t.get('tourism') in ('hotel', 'hostel'): f = 'hotel'
        if not f and (t.get('shop') in ('mall', 'department_store', 'supermarket')): f = 'mall'
        if not f and t.get('amenity') in BY_AMENITY: f = BY_AMENITY[t['amenity']]
        if not f and (t.get('railway') == 'station' or t.get('public_transport') == 'station' or t.get('aeroway') in ('terminal', 'hangar')): f = 'transport'
        if not f and BY_KIND.get(kd): f = BY_KIND[kd]
        if not f and (kd in ('office',) or t.get('office') and h > 14): f = 'glass' if h > 75 else 'office'
        small = 30 < a < 420 and h < 20
        if not f and small and kd in ('yes', 'house', 'residential', 'commercial', 'retail'):
            w = 'row'; trade = row_shops[q] > .22 or u in ('commercial', 'retail') or kd in ('commercial', 'retail')
            if kd != 'house' and size[q] >= 3 and trade: f = 'shophouse'
            elif u in ('industrial', 'port'): f = 'factory' if a > 150 else 'misc'
            elif u == 'school' or u == 'hospital': f = u
            elif u in ('military', 'farmland', 'farmyard', 'aerodrome'): f = dict(military='civic', aerodrome='transport').get(u, 'farm')
            elif a < 45: f = 'misc'
            else: f = 'landed-terrace' if size[q] >= 3 else 'landed-semi' if size[q] == 2 else 'bungalow' if h < 14 else 'condo'
        if not f and kd == 'house': f = 'landed-terrace' if size[q] >= 3 else 'bungalow'
        if not f:
            w = 'use'
            if kd in ('commercial', 'retail') or u in ('commercial', 'retail'): f = 'glass' if h > 75 else 'office' if h > 22 or a < 900 and h > 14 else 'mall' if a > 1800 or kd == 'retail' else 'office'
            elif u in ('industrial', 'port'): f = 'warehouse' if a > 3000 and h < 16 else 'factory'
            elif u in ('school', 'hospital'): f = u
            elif u == 'education': f = 'school'
            elif u in ('military', 'religious'): f = 'worship' if u == 'religious' else 'civic'
            elif u in ('farmland', 'farmyard'): f = 'farm'
            elif u == 'aerodrome': f = 'transport'
            elif kd == 'residential' or u == 'residential': f = 'condo' if h > 9 or a > 420 else 'bungalow'
            elif a <= 30: f = 'misc'
            else: f, w = ('condo' if h > 25 else 'office' if h > 14 else 'misc'), 'guess'
        out[b['id']] = f; why[w] += 1
    for b in o['b']:
        if b['part']: out[b['id']] = 'glass' if out.get(b['pr']) == 'office' and H.get(b['id'], (b['h'],))[0] > 75 else out.get(b['pr'], 'misc')
    save('facade', out); print('classes', Counter(out[b['id']] for b in B).most_common()); print('decided by', dict(why))
if __name__ == '__main__': main()
