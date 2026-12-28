"""Draw the phone map's island overview from the same tiles as the game.

Run with Pillow after replacing the island data. Only the Singapore tab uses
this file. Nearby and the moving minimap draw street tiles at their own scale.
"""
from array import array
import gzip
import json
from pathlib import Path
import sys

from PIL import Image, ImageDraw

public = Path(__file__).resolve().parents[2] / 'public'
island = public / 'island'
index = json.loads((island / 'index.json').read_text())
t = index['terrain']
size = t['nx'], t['nz']
heights = array('h', gzip.decompress((island / t['file']).read_bytes()))
if sys.byteorder != 'little':
    heights.byteswap()
assert len(heights) == size[0] * size[1]

shade = Image.frombytes('L', size, bytes(255 if h > t['sea'] else 0 for h in heights))
land = Image.new('RGB', size, '#165775')
land.paste('#435c63', mask=shade)
draw = ImageDraw.Draw(land)
parks = set('forest park grass scrub wood pitch golf_course meadow garden nature_reserve recreation_ground orchard'.split())
water = set('water reservoir pond pool river canal wetland'.split())
roads = []
min_area_px = 12


def points(p):
    return [(round((x + u / 10) / t['cell']), round((z + v / 10) / t['cell']))
            for u, v in zip(p[::2], p[1::2])]


for i, j, *_ in index['tiles']:
    x, z = i * index['tile'] - t['x0'], j * index['tile'] - t['z0']
    tile = json.loads(gzip.decompress((island / 't' / f'{i}_{j}.gz').read_bytes()))
    for a in tile.get('a', []):
        if a['k'] not in parks and a['k'] not in water:
            continue
        outline = points(a['p'])
        if abs(sum(u * w - v * s for (u, v), (s, w) in zip(outline, outline[1:] + outline[:1]))) < 2 * min_area_px:
            continue
        draw.polygon(outline, fill='#407862' if a['k'] in parks else '#165775')
        for hole in a.get('H', []):
            if len(hole) >= 6:
                draw.polygon(points(hole), fill='#435c63')
    for road in tile.get('r', []):
        if road['k'] in ('motorway', 'trunk') and not road.get('tn'):
            roads.append(points(road['p']))

for line in roads:
    if len(line) > 1:
        draw.line(line, fill='#b6c6b9', width=2, joint='curve')
out = public / 'menu' / 'singapore.webp'
land.save(out, lossless=True, method=6)
print(len(index['tiles']), 'tiles,', len(roads), 'main road sections,', out.stat().st_size, 'bytes')
