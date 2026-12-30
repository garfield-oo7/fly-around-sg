"""Render geographic sheets for the gap between the full island and individual street tiles.

Run with Pillow alongside overview.py after replacing the island tiles.
The grid uses the same origin as the game. Each sheet includes eight by eight
tiles and an 8 m gutter. Features in the map data already overlap by 16 m or
more. Use a shared world grid when rounding all coordinates, even in the gutter.
"""
from collections import defaultdict
import gzip
import json
from pathlib import Path

from PIL import Image, ImageDraw


public = Path(__file__).resolve().parents[2] / 'public'
island = public / 'island'
index = json.loads((island / 'index.json').read_text())
# Keep the same wildlife-only routes off the map at street and district zoom.
wildlife = set(json.loads((public.parent / 'src/island/wildlifePaths.json').read_text()))
step = 8
tile = index['tile']
width = step * tile
margin = 8
target = public / 'menu' / 'districts'
target.mkdir(parents=True, exist_ok=True)
sheets = defaultdict(list)
for i, j, *_ in index['tiles']:
    sheets[i // step, j // step].append((i, j))

land = '#405961'
sea = '#165775'
areas = {
    '#386d59': 'forest park grass scrub wood pitch golf_course meadow garden nature_reserve recreation_ground orchard',
    sea: 'water reservoir pond pool river canal wetland',
    '#627677': 'plaza pier bridge_deck pedestrian runway taxiway apron'
}
streets = {
    '#66867a': (2.5, 'footway path pedestrian cycleway steps track'),
    '#72888a': (4, 'residential living_street road unclassified'),
    '#92a6a1': (6, 'tertiary primary_link secondary_link tertiary_link trunk_link motorway_link'),
    '#c0c5ac': (10, 'secondary primary trunk'),
    '#f5d4a1': (14, 'motorway')
}
area_group = {k: col for col, names in areas.items() for k in names.split()}
road_group = {k: col for col, (_, names) in streets.items() for k in names.split()}


def render(a, b, tiles):
    # Paint twice as fine as the final map so even a narrow path remains visible.
    pixel = 2
    w = (width + 2 * margin) // pixel
    x0 = a * width - margin
    z0 = b * width - margin
    picture = Image.new('RGB', (w, w), sea)
    pen = ImageDraw.Draw(picture)
    zones = defaultdict(list)
    lines = defaultdict(list)

    def points(p):
        return [((x * 10 + u + 5 * pixel) // (10 * pixel), (z * 10 + v + 5 * pixel) // (10 * pixel))
                for u, v in zip(p[::2], p[1::2])]

    def zone(col, item):
        if len(item['p']) >= 6:
            zones[col].append((points(item['p']), [points(h) for h in item.get('H', []) if len(h) >= 6]))

    for i, j in tiles:
        x, z = i * tile - x0, j * tile - z0
        d = json.loads(gzip.decompress((island / 't' / f'{i}_{j}.gz').read_bytes()))
        if d.get('land') == 1:
            pen.rectangle(((x - margin) // pixel, (z - margin) // pixel,
                           (x + tile + margin) // pixel, (z + tile + margin) // pixel), land)
        else:
            for part in d.get('land') or []:
                zone(land, part)
        for area in d.get('a', []):
            col = area_group.get(area['k'])
            if col:
                zone(col, area)
        for r in d.get('r', []):
            col = road_group.get(r['k'])
            if col and len(r['p']) >= 4 and not r.get('tn') and r.get('id') not in wildlife:
                lines[col].append(points(r['p']))

    for colour in [land, *areas]:
        for p, holes in zones[colour]:
            if not holes:
                pen.polygon(p, colour)
                continue
            x, z = zip(*p)
            left, top = min(x), min(z)
            mask = Image.new('1', (max(x) - left + 1, max(z) - top + 1))
            draw = ImageDraw.Draw(mask)
            for ring in [p, *holes]:
                draw.polygon([(i - left, j - top) for i, j in ring], int(ring is p))
            picture.paste(colour, (left, top, left + mask.width, top + mask.height), mask)

    for colour, (size, _) in streets.items():
        for line in lines[colour]:
            pen.line(line, colour, max(1, round(size / pixel)), joint='curve')

    result = picture.resize((w // 2, w // 2), Image.Resampling.BOX)
    result.save(target / f'{a}_{b}.webp', lossless=True, method=4)


for (a, b), tiles in sorted(sheets.items()):
    render(a, b, tiles)
