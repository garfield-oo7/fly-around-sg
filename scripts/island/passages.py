"""Cut surveyed through roads out of just the lower storeys, after tile rounding."""
from shapely import LineString, Polygon, get_parts, union_all
from shapely.geometry.polygon import orient

# OSM building -> soffit elevation (world metres), covered or building_passage ways.
# High ground across the opening + posted limit + 0.3 m, rounded up. Where no
# limit is mapped allow 4.5 m on streets and 3.5 m on campus service drives.
PASSAGES = {
    'w351305507': (19.1, 'w351305509', 'w351305511', 'w825701984'),  # Victoria St, 4.5
    'w49967805': (48.6, 'w499763030'),  # Nanyang Ave S3, not the car park branch
    'w49967806': (49.2, 'w544824710'),  # Nanyang Ave S4, 2.6
    'w54619697': (28.5, 'w859503830'),  # Business Link, 5
    'w167472305': (18.5, 'w545326128'),  # Rochester Drive
    'w44348658': (13.6, 'w546707343'),  # Mugliston Road
    'w965287552': (8.8, 'w1444451216', 'w1444451215'),  # Tuas West Drive
    'w54583929': (54.6, 'w680427362'),  # Engineering Drive 4
    'w628774809': (34.1, 'w884570178', 'w884570179'),  # Architecture Drive and its west approach
    'w104661172': (29.4, 'w546907238', 'w745710516'),  # Staff Centre Link, 2.8
    'w140087728': (24.3, 'w541976211'),  # Science Drive 2, 4.5
    'r9964358': (7.0, 'w429052425', 'w620719461'),  # Raffles Boulevard service entrance
}


# Pavements that run through the same opening at street level.
SIDEWALKS = {
    'w351305507': ('w843724664', 'w843724665', 'w843728194'),
    'w965287552': ('w1444451212',),
    'w49967805': ('w905661586',),
    'w49967806': ('w905371208', 'w905375796', 'w905661583'),
    'w54619697': ('w850789046', 'w850789047', 'w1136943243'),
}


def points(row):
    p = row['p']
    return [(x / 10, z / 10) for x, z in zip(p[::2], p[1::2])]


def passages(buildings, roads):
    for b in buildings:
        if b['id'] not in PASSAGES:
            continue
        y, *ways = PASSAGES[b['id']]
        routes = [r for r in roads if r['id'] in ways]
        if sorted(r['id'] for r in routes) != sorted(ways):
            raise ValueError(f"Recheck road passage at {b['id']}")
        # Extend past oblique entrances. Cutting off at the last node leaves
        # a triangular remnant of the old wall across half the lane.
        margin = 1.8 if b['id'] in ('w54619697', 'w140087728') else .45
        cut = union_all([LineString(points(r)).buffer(r['w'] / 2 + margin, cap_style='square',
                                                      join_style='mitre') for r in routes])
        plan = orient(Polygon(points(b)))
        if b['id'] == 'r9964358':
            # The east pavement runs outside the glazing along the verge.
            # Preserve both end nodes and the join at the next tile.
            sidewalk = next(r for r in roads if r['id'] == 'w849812577')
            p = sidewalk['p']
            if p[2:4] != [4628, 3307] or p[-2:] != [3753, 3315]:
                raise ValueError("Recheck Millenia Walk frontage")
            p[4:-2] = [4622, 3436, 4080, 3420, 3950, 3380, 3810, 3350]
        if b['id'] in SIDEWALKS:
            # A long sidewalk can turn away after leaving the building.
            # Use just its course under the roof when widening the opening.
            limit = plan.buffer(1.6)
            paths = [LineString(points(r)) & limit for r in roads if r['id'] in SIDEWALKS[b['id']]]
            cut = union_all([cut & limit, *(p.buffer(1.3) for p in paths)]).convex_hull
        # Courtyards keep their own inner walls and roof cutouts.
        if any(cut.intersects(Polygon(points({'p': hole}))) for hole in b.get('H', [])):
            raise ValueError(f"Road crosses courtyard at {b['id']}")
        lower = []
        for part in get_parts(plan - cut):
            if part.interiors:
                raise ValueError(f"Enclosed road at {b['id']}")
            ring = orient(part.simplify(.001)).exterior
            inside = [i for i, (a, c) in enumerate(zip(ring.coords, ring.coords[1:]))
                      if LineString([a, c]).centroid.distance(plan.boundary) > .001]
            lower.append(dict(poly=[point(p) for p in ring.coords[:-1]], inside=inside))
        if b['id'] == 'w54619697':
            # BIZ2 has a rectangular support on the island between the two lanes.
            axis = LineString(points(routes[0]))
            pier = LineString([axis.interpolate(2.4), axis.interpolate(3.8)]).buffer(.42, cap_style='flat')
            if not plan.contains(pier):
                raise ValueError("Check the Business Link centre island")
            lower.append(dict(poly=[point(p) for p in orient(pier).exterior.coords[:-1]], inside=list(range(4))))
        mouths = []
        for a, c in zip(plan.exterior.coords, plan.exterior.coords[1:]):
            for line in get_parts(LineString([a, c]) & cut):
                if line.length > .001:
                    mouths.append([point(p) for p in line.coords])
        if not lower or not mouths:
            raise ValueError(f"Missing road passage at {b['id']}")
        b['passage'] = dict(y=y, lower=lower, mouths=mouths)
        if b['id'] == 'w351305507':
            # The 8 m survey height is above Victoria Street (14 m), not
            # the lowest pavement at the far end of the glazed link.
            b['passage']['glassTop'] = 14 + b['h']


def point(p):
    return [round(x, 3) for x in p]
