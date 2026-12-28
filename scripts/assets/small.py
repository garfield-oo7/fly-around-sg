"""Smaller copies of the largest pictures, for phones (src/core/level.ts). Run from the repository root: python scripts/assets/small.py"""
from PIL import Image
from pathlib import Path
JOBS = {  # name: (size, quality). Sheets of tiles shrink tile by tile, or neighbours would bleed into each other.
    # A phone keeps 256 px a surface, 1024 of leaves and 2048 of sky (LEVEL.surf, LEVEL.leaf, LEVEL.sky): the files hold just that, and nothing is resized on arrival.
    'public/tex/surf-c.webp': (.25, 88, (1024, 1024)), 'public/tex/surf-n.webp': (.25, 90, (1024, 1024)),
    'public/tex/leaves.webp': (.5, 88, (512, 512)),
    'public/tex/bark.webp': (.5, 88, (512, 512)), 'public/island/base.webp': (.5, 82, None),
    'public/tex/shophouse-m.webp': (.5, 88, (256, 576)), 'public/tex/shophouse-s.webp': (.5, 90, (256, 576)),
    **{f'public/tex/sky-{n}.webp': (1 / 3, 84, None) for n in ('cumulus', 'dusk', 'kloofendal', 'sunflowers', 'wasteland')},
}
for src, (k, q, tile) in JOBS.items():
    p = Path(src); im = Image.open(p); w, h = im.size; W, H = round(w * k), round(h * k)
    if tile:
        out = Image.new(im.mode, (W, H)); tw, th = tile
        for y in range(0, h, th):
            for x in range(0, w, tw):
                out.paste(im.crop((x, y, x + tw, y + th)).resize((round(tw * k), round(th * k)), Image.BOX), (round(x * k), round(y * k)))
    # Channel by channel: Pillow would drop the colour under transparent points, and the sea takes its colour from there.
    else: out = Image.merge(im.mode, [c.resize((W, H), Image.LANCZOS) for c in im.split()])
    to = p.parent / 's' / p.name; to.parent.mkdir(exist_ok=True); out.save(to, 'WEBP', quality=q, method=6, exact=True, use_sharp_yuv=True)
    print(f'{src} {p.stat().st_size // 1024} KB {w}x{h} -> {to.stat().st_size // 1024} KB {W}x{H}')
