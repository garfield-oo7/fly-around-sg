"""Takes false hills out from under big roads. The 30 m height survey reads some malls and towers as ground, so a level street could climb a bank
at 37%. Big roads in Singapore stay under about 8%: neighbouring height cells beside one may differ by no more than that, and the higher one gives way
most, because the errors are bumps. Small roads are left alone, because the ones up Mount Faber and
Bukit Timah really are steep, and no cell moves by more than 9 m. Ground near bridges, viaducts and open water stays as it was: their heights were solved against it.
Run after tiles. Safe to run again: it changes only what is still too steep."""
import numpy as np
from scipy import ndimage as nd
from common import *
BIG = {'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link'}
def main():
    T = json.loads((OUT / 'index.json').read_text())['terrain']; c, nx, nz = T['cell'], T['nx'], T['nz']; raw_ = np.frombuffer(gzip.open(OUT / 'terrain.bin').read(), '<i2').reshape(nz, nx); H = raw_ / 10.; H0 = H.copy()
    big, fix = (np.zeros((nz, nx), bool) for _ in range(2))
    def ink(m, p, i, j, key=None):
        q = np.array(p, float).reshape(-1, 2) / 10 + (i * TILE, j * TILE)
        for a, b in zip(q[:-1], q[1:]):
            n = max(2, int(math.dist(a, b) / 8) + 1); s = a + (b - a) * np.linspace(0, 1, n)[:, None]; m[np.rint((s[:, 1] - T['z0']) / c).astype(int).clip(0, nz - 1), np.rint((s[:, 0] - T['x0']) / c).astype(int).clip(0, nx - 1)] = True
    for f in (OUT / 't').glob('*.gz'):
        i, j = map(int, f.stem.split('_')); t = json.loads(gzip.open(f).read())
        for r in t.get('r', []):
            if r.get('tn'): continue
            if r.get('br'): ink(fix, r['p'], i, j)
            elif r['k'] in BIG: ink(big, r['p'], i, j)
        for v in t.get('via', []): ink(fix, v['p'], i, j)
    k3 = np.ones((3, 3), bool); big = nd.binary_dilation(big, k3); fix = nd.binary_dilation(fix, k3) | nd.binary_dilation(H < 0, k3); lim = np.where(big, .08, .45) * c
    for it in range(240):
        D = np.zeros_like(H); W = np.zeros_like(H); worst = 0
        for dz, dx in ((0, 1), (1, 0), (1, 1), (1, -1)):
            A = (slice(0, nz - dz), slice(max(0, -dx), nx - max(0, dx))); B = (slice(dz, nz), slice(max(0, dx), nx - max(0, -dx))); d = H[B] - H[A]; road = big[A] | big[B]
            L = np.maximum(lim[A], lim[B]) * math.hypot(dz, dx); e = np.where(road & (H0[A] >= 0) & (H0[B] >= 0), np.sign(d) * np.maximum(np.abs(d) - L, 0), 0); worst = max(worst, np.abs(e).max())
            up = e > 0; D[B] -= np.where(up, .75, .25) * e; D[A] += np.where(up, .25, .75) * e; W[A] += e != 0; W[B] += e != 0
        D = np.where(fix, 0, D / np.maximum(W, 1)); H = np.clip(H + D * .8, H0 - 9, H0 + 4)
        if np.abs(D).max() < .03: break
    ch = np.abs(H - H0); print('rounds', it, 'cells changed over 0.5 m', int((ch > .5).sum()), 'over 3 m', int((ch > 3).sum()), 'most', round(float(ch.max()), 1), 'mean change', round(float((H - H0)[ch > .5].mean()), 2))
    write_gz(OUT / 'terrain.bin', np.rint(H * 10).astype('<i2').tobytes())
if __name__ == '__main__': main()
