"""Raises boardwalks where the ground of the game sticks up through them. Takes the list from scripts/check/walks.ts (LIFT=<file>), changes `y` only. Run after walks.py.
    python scripts/island/lift.py tmp/lift.json"""
import sys
from collections import defaultdict
from common import *
by = defaultdict(dict)
for r in json.load(open(sys.argv[1])): by[r['tile']].setdefault(r['id'], []).append(r)
size = 0
for tile, rows in sorted(by.items()):
    f = OUT / 't' / f'{tile}.gz'; a = f.read_bytes(); d = json.loads(gzip.decompress(a)); n = 0
    for w in d['r']:
        for r in rows.get(w.get('id'), ()):
            if w.get('y') == r['was']: w['y'] = r['y']; n += 1; break
    write_gz(f, json.dumps(d, separators=(',', ':'), ensure_ascii=False).encode()); size += f.stat().st_size - len(a); print(tile, n)
print('bytes', size)
# The short branch to Jejawi Tower is a boardwalk too. As a slab its rails ran across the main walk and stopped everyone.
f = OUT / 't' / '29_-27.gz'; d = json.loads(gzip.decompress(f.read_bytes()))
for w in d['r']:
    if w['id'] == 'w263153339' and not w.get('bk'): w['bk'] = 1; w['y'] = [56, 49]; write_gz(f, json.dumps(d, separators=(',', ':'), ensure_ascii=False).encode()); print('branch to Jejawi Tower')
# The roadside railing on Preston Road leaves a gap where the path comes down from the Forest Walk.
f = OUT / 't' / '-11_1.gz'; d = json.loads(gzip.decompress(f.read_bytes()))
if [811, 718, 1027, 697, 1208, 707] in d['guard']:
    d['guard'] = [[811, 718, 1027, 697, 1058, 699], [1094, 701, 1208, 707]]; write_gz(f, json.dumps(d, separators=(',', ':'), ensure_ascii=False).encode()); print('gap in the railing')
