"""Resolve building outlines for both the tiled streets and the distant skyline."""
from collections import defaultdict

from shapely import STRtree, union_all

GRID = .1


def prepare_buildings(buildings, heights, facades, *, min_height=0):
    # w620812487 traces the link between One Raffles Link and Marina Square.
    # LTA 52002 supplies the walkway. Extruding the outline closes Raffles Link.
    buildings[:] = [b for b in buildings if b['id'] != 'w620812487']
    link_flats(buildings, heights, facades, min_height=min_height)


def link_flats(buildings, heights, facades, *, min_height=0):
    # A corner pulled towards a point inside a concave block can end up outside.
    # Recover the missing links by comparing whole polygons, allowing one unit
    # of the decimetre tile grid for the separately simplified boundaries.
    blocks = [b for b in buildings if not b['part'] and not b.get('po')
              and facades.get(b['id'], '').startswith('hdb-')]
    tree = STRtree([b['g'] for b in blocks])
    parts = defaultdict(list)
    links = []
    for p in buildings:
        if p['pr']:
            parts[p['pr']].append(p)
            continue
        if p['k'] not in ('yes', 'residential', 'apartments') or p['s'] not in ('l', 't'):
            continue
        # A few raised floors were mapped as buildings. Only consider them
        # when they repeat the exact footprint of a numbered block.
        if not p['part'] and not (p['m'] and facades.get(p['id']) == 'misc'):
            continue
        g = p['g']
        owners = [blocks[i] for i in tree.query(g.buffer(-GRID), predicate='intersects')]
        if not p['part']:
            owners = [b for b in owners if b['g'].equals(g)]
        if not owners or not union_all([b['g'] for b in owners]).buffer(GRID).covers(g):
            continue
        for b in owners:
            parts[b['id']].append(p)
        links.append((p, owners))

    # A wing can span two adjacent blocks. Both outlines must be fully
    # described before either can be replaced. Keep the wing in one tile.
    candidates = {b['id']: b for _, owners in links for b in owners}
    incomplete = set()
    neighbours = defaultdict(set)
    for _, owners in links:
        for b in owners:
            neighbours[b['id']].update(q['id'] for q in owners)
    for key, block in candidates.items():
        cover = union_all([p['g'] for p in parts[key]])
        # A low, wide building still needs a distant outline when all of its
        # individual parts fall below the skyline cutoff.
        if not cover.buffer(GRID).covers(block['g']) or max(p['h'] for p in parts[key]) < min_height:
            incomplete.add(key)
    pending = list(incomplete)
    while pending:
        for key in neighbours[pending.pop()] - incomplete:
            incomplete.add(key)
            pending.append(key)

    for p, owners in links:
        if owners[0]['id'] in incomplete:
            continue
        owner = max(owners, key=lambda b: b['g'].intersection(p['g']).area)
        p.update(pr=owner['id'], part=True)
        facades[p['id']] = facades[owner['id']]
        for b in owners:
            low = min(q['m'] for q in parts[b['id']])
            if low > .5:
                # Retain the ground floor below a raised part, as in osm.py.
                heights[b['id']] = (low, p['s'], None)
            else:
                b['po'] = True
