"""The menu's small pictures, cut from screenshots of the site itself. python menu.py <folder with t-<hour>.png and p-<place>.png, 960x540> """
import sys, glob, os
from PIL import Image
for f in glob.glob(sys.argv[1] + '/*.png'):
    k, n = os.path.basename(f)[:-4].split('-', 1); im = Image.open(f).convert('RGB')
    im = im.crop((205, 12, 853, 444)).resize((258, 172), Image.LANCZOS) if k == 't' else im.crop((0, 0 if n == 'changi' else 36, 960, 467 if n == 'changi' else 503)).resize((432, 210), Image.LANCZOS)
    im.save(f'public/menu/{n}.webp', quality=78, method=6)
