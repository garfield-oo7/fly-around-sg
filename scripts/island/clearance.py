"""Local clearance constraints for spans with a mapped path below the carriageway."""


def raise_span(way, ox, start, end, crown, slope):
    # All three decks run east-west. Using world X keeps both banks and split ways on one profile.
    for i, dx in enumerate(way['p'][::2]):
        x = ox + dx / 10
        y = crown - slope * max(0, start - x, x - end)
        way['y'][i] = max(way['y'][i], round(y * 10))


def sengkang(tile, ox):
    # Punggol Park Connector. The path under the two bridges stands up to 7.5 m
    # above sea level. Allow for the concrete slab and at least 2.1 m of headroom.
    for road in tile.get('r', ()):
        if not road.get('br') or not road.get('y'):
            continue
        if road['id'] in ('w32776317', 'w32776351', 'w665472767', 'w665472769', 'w875029123', 'w875061247'):
            raise_span(road, ox, 3381, 3391, 11.2, .075)  # Anchorvale Street
        elif road['id'] in ('w599247598', 'w599247613', 'w810732670', 'w810732671'):
            raise_span(road, ox, 3230, 3269, 10.4, .075)  # Sengkang East Way

    # Anchorvale Street carries the LRT in its median. Keep the rail solver's
    # 6.5 m separation plus a margin for the 1.9 m deep box girder and rounding.
    if tile['j'] == -25:
        for track in tile.get('via', ()):
            if track['k'] == 'lrt':
                raise_span(track, ox, 3381, 3391, 18, .035)
