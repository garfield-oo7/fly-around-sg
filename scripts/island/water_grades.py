"""Fit the existing motor and cycle decks over water after walks.py and any local clearance edits.

Run from the repository root. Input is the worker's base grids H, S and B, packed
as 129 x 129 float32, float32 and uint8, followed by optional tree bytes and JSON
{"key":"i_j","walls":[...base.walls, ...near.walls]}. One gzip per tile, i_j.gz.
Match addStrip against the packed centreline to exclude suppressed decks.
Pass --decks the network.py decks.pkl, used only for the original uncut XY.

    node scripts/look.mjs run scripts/island/rims.mjs --grids tmp/bank-grids
    python scripts/island/water_grades.py tmp/bank-grids --decks PATH > tmp/delta.json
    python scripts/island/water_grades.py --apply tmp/delta.json

The last command checks every matched piece before repacking. Rerunning it on
already corrected tiles leaves them alone. Regenerate the delta if the map changes.
"""
import argparse
from collections import defaultdict
from dataclasses import dataclass
from functools import lru_cache
import gzip
import json
import math
from pathlib import Path
import pickle

import numpy as np
import shapely
from scipy.ndimage import map_coordinates
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components, shortest_path

ROOT = Path('public/island')
FOOT = {'footway', 'steps', 'path', 'pedestrian', 'corridor', 'track', 'bridleway'}
# Raising the parapets here would block footways w868495292, w593436871 and w892144960.
HOLD = {
    'w74694904', 'w472816173', 'w42064038',
    # Keep the approaches over Pang Sua, Ulu Pandan, Canberra, Yishun,
    # the east bank and Bedok at their original levels until the adjoining
    # paths and ramps can be refitted together with their side rails.
    'w134767273', 'w176204444', 'w75383225', 'w531489974',
    'w643036865', 'w383281884', 'w160615623',
}


def read_grids(folder):
    @lru_cache(12)
    def tile(i, j):
        data = gzip.decompress((folder / f'{i}_{j}.gz').read_bytes())
        n = 129**2
        h, s = np.frombuffer(data, '<f4', 2*n).reshape(2, 129, 129)
        beach = np.frombuffer(data, 'u1', n, 8*n).reshape(129, 129)
        info = json.loads(data[data.index(b'{"key":', 9*n):])
        if info['key'] != f'{i}_{j}':
            raise ValueError(info['key'])
        strips = {tuple(round(v*10) for point in note[1] for v in point)
                  for note in info['walls'] if note[0] == 'addStrip'}
        return (h, s, beach), strips

    def sample(p):
        out = np.empty((3, len(p)))
        cells = p // 512
        for i, j in set(zip(*cells.T.astype(int))):
            at = (cells[:, 0] == i) & (cells[:, 1] == j)
            coords = ((p[at] % 512)[:, ::-1] / 4).T
            for k, layer in enumerate(tile(i, j)[0]):
                out[k, at] = map_coordinates(layer, coords, order=1, output=float)
        return out

    return tile, sample


def eligible(r):
    return (r.get('br') and r.get('y') and r['k'] not in FOOT and not r.get('bk')
            and not r.get('tn') and r.get('ly', 0) >= 0 and 'underpass' not in r.get('n', '').lower())


def pieces(tile):
    ways = defaultdict(list)
    ground, drawn, locked = set(), defaultdict(set), set()
    rail = set()
    for i, j, *_ in json.loads((ROOT / 'index.json').read_bytes())['tiles']:
        name = f'{i}_{j}'
        raw = json.loads(gzip.decompress((ROOT / 't' / f'{name}.gz').read_bytes()))
        roads = raw.get('r', ())
        if not any(eligible(r) for r in roads):
            continue
        strips = tile(i, j)[1]
        # The rail solver ran on the unmodified roads. Leave overlapping
        # decks alone, including parallel tracks with no XY intersection.
        tracks = [(shapely.LineString(np.reshape(v['p'], (-1, 2))), 17 if v['k'] == 'lrt' else 27.2)
                  for v in raw.get('via', ())]
        for r in roads:
            p = r['p']
            coords = [(x+5120*i, z+5120*j) for x, z in zip(p[::2], p[1::2])]
            if eligible(r):
                ways[r['id']].append((name, r, coords))
                if tracks:
                    line = shapely.LineString(np.reshape(p, (-1, 2)))
                    radius = 5*r['w'] + (3 if r['k'] == 'cycleway' else 8)
                    if any(line.distance(track) <= radius+width for track, width in tracks):
                        rail.add(r['id'])
                if tuple(p) in strips:
                    drawn[r['id']].update(coords)
            elif r.get('br') and r.get('y'):
                locked.update(zip(coords, r['y']))
            elif not r.get('br') and not r.get('tn') and r.get('ly', 0) >= 0:
                ground.update(coords)
    for w in rail:
        drawn.pop(w, None)
    return ways, ground, drawn, locked


@dataclass
class Profile:
    keys: list
    distance: np.ndarray
    old: np.ndarray
    fixed: np.ndarray
    floor: np.ndarray
    banks: list
    repair: bool


def profile(keys, d, dr, samples, ground, pinned):
    h, shore, beach = samples
    wet = (shore < .35) & ((shore < -9) | (beach < 128))
    old = np.array([y for _, y in keys]) / 10
    y = np.interp(dr, d, old)
    H = np.interp(d, dr, h)
    # Include a ground junction up to 1.5 m inside the mask (less than
    # half a 4 m cell), but ignore mapped links out in open water.
    ends = ground & (np.interp(d, dr, shore) >= -1.5) & ~pinned
    ends[1:-1] = False
    # Packed heights round to decimetres. A 4 cm bias limits burial to 1 cm.
    fixed = np.where(ends, H+.04, np.where(pinned, old, np.inf))
    floor = np.where(np.interp(d, dr, wet) < .5, np.maximum(old, H+.04), old)
    # A valley can bury both approaches even without a waterline step.
    # Leave shallow dips alone unless the full 1.3 m road girder is buried.
    valley = (not wet[0] and not wet[-1] and min(old[0], old[-1])-min(old) > .5
              and np.any((h-y)[~wet] > 1.3))
    edge = np.where(np.diff(wet))[0]
    dry = edge + wet[edge]
    wet_ends = ends & (np.interp(d, dr, wet) > .5)
    repair = (valley or np.any((h-y)[dry] > .5) or np.any((old-H)[ends] > .5)
              or np.any((H-old)[wet_ends] > .5))
    banks = []
    for i in dry:
        j = max(0, d.searchsorted(dr[i])-1)
        f = (dr[i]-d[j]) / (d[j+1]-d[j])
        floor[j:j+2] = np.maximum(floor[j:j+2], h[i]+.04)
        banks.append((j, f, h[i]))
    return Profile(keys, d, old, fixed, floor, banks, repair)


def profiles(ways, ground, drawn, locked, decks, sample):
    wet, dry = {}, defaultdict(list)
    for w, parts in ways.items():
        heights = {a: h for _, r, coords in parts for a, h in zip(coords, r['y'])}
        if w in drawn and w not in HOLD:
            P = np.rint(np.asarray(decks[w][0].coords)*10).astype(int)
            P = P[np.r_[True, np.any(np.diff(P, axis=0) != 0, axis=1)]]
            if len(P) < 2:
                raise ValueError(f'Collapsed deck {w}')
            p = P/10
            d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
            dr = np.linspace(0, d[-1], math.ceil(d[-1]/.12)+1)
            q = np.array([np.interp(dr, d, c) for c in p.T]).T
            samples = sample(q)
            _, shore, beach = samples
            # A survey structure can replace only part of a way. Moving the
            # remaining part would leave an exposed end at the clip boundary.
            if all(tuple(a) in drawn[w] for a in P) and np.any((shore < .35) & ((shore < -9) | (beach < 128))):
                if any(heights[a] != h for _, r, coords in parts for a, h in zip(coords, r['y'])):
                    raise ValueError(f'Clipped copies disagree for {w}')
                keys = [(tuple(a), heights[tuple(a)]) for a in P]
                wet[w] = keys, d, dr, samples
                continue
        locked.update(heights.items())
        if w in drawn:
            for _, r, coords in parts:
                line = shapely.LineString(coords)
                for k in zip(coords, r['y']):
                    dry[k].append((line, r['w']*5+8))
    result = {}
    for w, (keys, d, dr, samples) in wet.items():
        pinned = np.array([k in locked for k in keys])
        # A slip road shares the carriageway until the fork opens. Keep both
        # strips at the old level along this overlap so no new parapet appears.
        pts = shapely.points([xy for xy, _ in keys])
        for k in (keys[0], keys[-1]):
            for line, radius in dry.get(k, ()):
                pinned |= shapely.dwithin(pts, line, radius)
        result[w] = profile(keys, d, dr, samples, np.array([p in ground for p, _ in keys]), pinned)
    # A cycleway can enter across the end of a wider carriageway (Clementi
    # Road). Preserve that join when the carriageway is raised. addStrip
    # extends 30 cm beyond the cap. Only tie already level, same-layer paths.
    caps = []
    for w, v in result.items():
        r = ways[w][0][1]
        if r['k'] == 'cycleway':
            continue
        for j, k in [(0, 1), (-1, -2)]:
            if np.isfinite(v.fixed[j]) and v.fixed[j] > v.old[j]+.5:
                p = np.array(v.keys[j][0])/10
                axis = p-np.array(v.keys[k][0])/10
                caps.append((p, axis/np.linalg.norm(axis), r, v.old[j], v.fixed[j]))
    for w, v in result.items():
        r = ways[w][0][1]
        if r['k'] != 'cycleway' or not v.repair:
            continue
        for j in range(1, len(v.keys)-1):
            if np.isfinite(v.fixed[j]):
                continue
            for p, axis, road, old, y in caps:
                q = np.array(v.keys[j][0])/10-p
                if (r.get('ly') == road.get('ly') and abs(v.old[j]-old) <= .3
                        and abs(q @ axis) <= .3 and np.linalg.norm(q) < road['w']/2+.8):
                    v.fixed[j] = y
                    break
    return result


def solve(ways):
    # Each uncut map station has a single index. XY alone would join overpasses.
    nodes, ids, edges = {}, {}, {}
    for w, v in ways.items():
        ix = ids[w] = [nodes.setdefault(k, len(nodes)) for k in v.keys]
        for a, b, length in zip(ix, ix[1:], np.diff(v.distance)):
            edges[a, b] = length
    if not edges:
        return {}
    n = len(nodes)
    graph = csr_matrix((list(edges.values()), tuple(zip(*edges))), shape=(n, n))
    _, group = connected_components(graph, directed=False)
    members = defaultdict(list)
    for w, ix in ids.items():
        members[group[ix[0]]].append(w)
    changed = {}
    for g, items in members.items():
        if not any(ways[w].repair for w in items):
            continue
        keep = np.where(group == g)[0]
        dist = shortest_path(graph[keep][:, keep], directed=False)
        local = {w: np.searchsorted(keep, ids[w]) for w in items}
        fixed = np.full(len(keep), np.inf)
        floor = np.zeros(len(keep))
        banks = []
        for w, idx in local.items():
            v = ways[w]
            np.minimum.at(fixed, idx, v.fixed)
            np.maximum.at(floor, idx, v.floor)
            banks.extend((idx[j], idx[j+1], f, h) for j, f, h in v.banks)
        result = fit(dist, fixed, floor, banks)
        for w, idx in local.items():
            y = result[idx].round(1)
            if not np.array_equal(y, ways[w].old):
                changed[w] = y
    return changed


def fit(dist, fixed, floor, banks):
    # Start at network.solve's grade. Some banks differ by more than 7.5%
    # of the entire bridge length, so their separation sets a lower bound.
    ends = np.where(np.isfinite(fixed))[0]
    slope = .075
    if len(ends):
        D, H = dist[ends], fixed[ends]
        slope = max(slope, np.max((H[:, None]-H) / np.maximum(.01, D[:, ends])))
        for a, b, f, h in banks:
            # At the waterline, a and b can each be limited by a different end.
            # Keep 15 cm of the player's 55 cm step for rounding and movement.
            span = (1-f)*D[:, a, None] + f*D[:, b]
            need = h-.40 - ((1-f)*H[:, None] + f*H)
            grade = np.max(need / np.maximum(.01, span))
            # Avoid introducing a ramp steeper than 1 in 5 to clear a
            # single bank. If even that misses by over 10 cm, leave the
            # grade bound alone for a separate terrain or alignment fix.
            if np.max(need - .20*span) <= .1:
                slope = max(slope, min(.20, grade))
    floor[ends] = fixed[ends]
    cap = np.min(fixed + slope*dist, axis=1)
    # A station constrained by a neighbouring dry span can be below the
    # bank. The station on the water side must make up the difference.
    for a, b, f, h in banks:
        if not len(ends):
            break
        if f < 1:
            floor[a] = max(floor[a], (h-.40 - f*cap[b])/(1-f))
        if f > 0:
            floor[b] = max(floor[b], (h-.40 - (1-f)*cap[a])/f)
    result = np.max(np.minimum(cap, floor) - slope*dist, axis=1)
    # Do not sag into the water bed between two known abutments.
    if len(ends) == 2:
        a, b = ends
        if np.allclose(dist[a] + dist[b], dist[a, b]):
            # The upper hull spreads an isolated crest across the approach.
            x = dist[a]
            hull = []
            for i in np.argsort(x):
                while len(hull) > 1:
                    j, k = hull[-2:]
                    if (result[k]-result[j])*(x[i]-x[k]) > (result[i]-result[k])*(x[k]-x[j]):
                        break
                    hull.pop()
                hull.append(i)
            result = np.interp(x, x[hull], result[hull])
    return result


def generate(captures, decks):
    from tiles import deck
    tile, sample = read_grids(captures)
    ways, ground, drawn, locked = pieces(tile)
    wet = profiles(ways, ground, drawn, locked, decks, sample)
    out = defaultdict(list)
    for w, y in solve(wet).items():
        line = shapely.LineString(np.array([p for p, _ in wet[w].keys])/10)
        for key, road, _ in ways[w]:
            i, j = map(int, key.split('_'))
            heights = deck(None, (line, y), i*512, j*512, road['p'])
            if heights != road['y']:
                out[key].append(dict(id=w, p=road['p'], was=road['y'], y=heights))
    return out


def patch(tile, rows):
    changed = False
    for row in rows:
        r, = (r for r in tile['r'] if r['id'] == row['id'] and r['p'] == row['p'])
        if not eligible(r) or r['y'] not in (row['was'], row['y']) or len(row['y'])*2 != len(r['p']):
            raise ValueError(f"Stale water grade for {row['id']}")
        if r['y'] != row['y']:
            r['y'] = row['y']
            changed = True
    return changed


def apply(delta):
    from common import dumps, write_gz
    index = ROOT / 'index.json'
    data = json.loads(index.read_bytes())
    tiles = {f'{row[0]}_{row[1]}': row for row in data['tiles']}
    pending = {}
    for key, rows in delta.items():
        f = ROOT / 't' / f'{key}.gz'
        t = json.loads(gzip.decompress(f.read_bytes()))
        if patch(t, rows):
            pending[key] = (f, dumps(t), tiles[key])
    for f, content, row in pending.values():
        row[-1] = round(write_gz(f, content)/1024, 1)
    if pending:
        index.write_bytes(dumps(data))


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('captures', type=Path, nargs='?')
    p.add_argument('--decks', type=Path)
    p.add_argument('--apply', type=Path)
    args = p.parse_args()
    if args.apply:
        apply(json.loads(args.apply.read_bytes()))
    elif args.captures and args.decks:
        with args.decks.open('rb') as f:
            print(json.dumps(generate(args.captures, pickle.load(f)), separators=(',', ':')))
    else:
        p.error('supply a capture directory and --decks, or --apply')
