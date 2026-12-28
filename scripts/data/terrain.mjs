// Builds data/areas/<id>.terrain.json on a 10 m grid. Needs data/areas/<id>.json and data/raw/<id>.dem.json.
// node scripts/data/terrain.mjs [region...]
import { readFileSync, writeFileSync } from 'node:fs';
import { regionIds, ROOT } from './regions.mjs';
import { loadRaw, num } from './raw.mjs';
import { area } from './geo.mjs';

const CELL = 10, SEA = -3;
// Downtown is flat reclaimed or filled land, and tower blocks still leak into the ground model there.
// Only these places keep their measured relief. cap limits what tree canopy can add.
const RELIEF = {
  downtown: { base: 2.5, keep: [{ area: /^Fort Canning Park$/, cap: 60 }, { area: /^(Gardens by the Bay|Bay South Garden)$/, cap: 6 }, { point: /^Ann Siang Hill$/, radius: 110, cap: 16 }] },
  // Everything south of the old shoreline (roughly Marine Parade Road) is reclaimed and flat.
  eastcoast: { base: 2.5, max: 9, flat: { cap: 3, ring: [[1.30295, 103.9045], [1.30602, 103.91064], [1.30756, 103.9191], [1.30926, 103.92615], [1.31123, 103.93437], [1.3135, 103.94165], [1.3135, 103.9525], [1.296, 103.9525], [1.296, 103.9045]] } },
  // The HarbourFront and Keppel Bay waterfront, south of Telok Blangah Road. The malls and towers leak into the model here.
  south: { base: 2.5, flat: { cap: 3.5, ring: [[1.26693, 103.81073], [1.26847, 103.81314], [1.26766, 103.81524], [1.26657, 103.81797], [1.2656, 103.82007], [1.26555, 103.82405], [1.26608, 103.82594], [1.26766, 103.82741], [1.26788, 103.8355], [1.2634, 103.8355], [1.2628, 103.824], [1.2595, 103.824], [1.2595, 103.818], [1.2622, 103.816], [1.265, 103.8137]] } },
};
// Published heights that OpenStreetMap doesn't carry.
const PUBLISHED = { downtown: [{ name: 'Fort Canning Hill', near: /^Fort Canning Park$/, ele: 48 }] };

const smoothstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

for (const id of regionIds(process.argv.slice(2))) {
  const data = JSON.parse(readFileSync(`${ROOT}data/areas/${id}.json`));
  const dem = JSON.parse(readFileSync(`${ROOT}data/raw/${id}.dem.json`)).ground;
  const { proj, raw } = loadRaw(id);
  const { x0, z0, x1, z1 } = data.bounds;
  const nx = Math.ceil((x1 - x0) / CELL) + 1, nz = Math.ceil((z1 - z0) / CELL) + 1, N = nx * nz;

  const fill = (grid, p, v) => {
    const rings = [p.poly, ...(p.holes ?? [])];
    const zs = p.poly.map((q) => q[1]);
    for (let k = Math.max(0, Math.ceil((Math.min(...zs) - z0) / CELL)); k <= Math.min(nz - 1, (Math.max(...zs) - z0) / CELL); k++) {
      const z = z0 + k * CELL, xs = [];
      for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > z !== r[j][1] > z) xs.push(r[j][0] + ((z - r[j][1]) * (r[i][0] - r[j][0])) / (r[i][1] - r[j][1]));
      xs.sort((a, b) => a - b);
      for (let s = 0; s + 1 < xs.length; s += 2) for (let i = Math.max(0, Math.ceil((xs[s] - x0) / CELL)); i <= Math.min(nx - 1, (xs[s + 1] - x0) / CELL); i++) grid[k * nx + i] = v;
    }
  };
  const mask = (polys) => { const g = new Uint8Array(N); for (const p of polys) fill(g, p, 1); return g; };
  // Distance in metres from every cell to the nearest cell where the mask is set.
  const distance = (m) => {
    const d = Float32Array.from(m, (v) => (v ? 0 : 1e6)), D = CELL * Math.SQRT2;
    const relax = (c, i, k, w) => { if (i >= 0 && i < nx && k >= 0 && k < nz) d[c] = Math.min(d[c], d[k * nx + i] + w); };
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const c = k * nx + i; relax(c, i - 1, k, CELL); relax(c, i, k - 1, CELL); relax(c, i - 1, k - 1, D); relax(c, i + 1, k - 1, D); }
    for (let k = nz - 1; k >= 0; k--) for (let i = nx - 1; i >= 0; i--) { const c = k * nx + i; relax(c, i + 1, k, CELL); relax(c, i, k + 1, CELL); relax(c, i + 1, k + 1, D); relax(c, i - 1, k + 1, D); }
    return d;
  };
  // Gaussian blur that ignores cells of zero weight and fills them from their neighbours.
  const blur = (src, weight, sigma) => {
    const r = Math.ceil((sigma * 2.5) / CELL), ker = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-(((i - r) * CELL) ** 2) / (2 * sigma * sigma)));
    let v = Float64Array.from(src, (s, c) => s * weight[c]), w = Float64Array.from(weight);
    for (const [step, len, other] of [[1, nx, nz], [nx, nz, nx]]) {
      const v2 = new Float64Array(N), w2 = new Float64Array(N);
      for (let o = 0; o < other; o++) for (let a = 0; a < len; a++) {
        const c = step === 1 ? o * nx + a : a * nx + o;
        for (let j = Math.max(-r, -a); j <= Math.min(r, len - 1 - a); j++) { v2[c] += v[c + j * step] * ker[j + r]; w2[c] += w[c + j * step] * ker[j + r]; }
      }
      v = v2; w = w2;
    }
    return { value: v.map((s, c) => (w[c] > 1e-4 ? s / w[c] : NaN)), weight: w };
  };
  const extreme = (src, use, r, pick) => src.map((_, c) => {
    const i = c % nx, k = (c - i) / nx; let best = NaN;
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
      if (a * a + b * b > r * r || i + a < 0 || i + a >= nx || k + b < 0 || k + b >= nz) continue;
      const q = (k + b) * nx + i + a;
      if (use[q] && !(pick(best, src[q]) === best)) best = src[q];
    }
    return Number.isNaN(best) ? src[c] : best;
  });
  const lower = (a, b) => (b < a || Number.isNaN(a) ? b : a), upper = (a, b) => (b > a || Number.isNaN(a) ? b : a);

  const land = mask(data.land);
  const measured = new Float64Array(N);
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const [lat, lon] = proj.from(x0 + i * CELL, z0 + k * CELL);
    const u = (lon - dem.lon0) / dem.dlon, v = (lat - dem.lat0) / dem.dlat, a = Math.floor(u), b = Math.floor(v);
    let s = 0, w = 0;
    for (const [da, db] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const h = dem.heights[(b + db) * dem.nx + a + da], q = (da ? u - a : 1 - u + a) * (db ? v - b : 1 - v + b);
      if (h != null && q > 0) { s += h * q; w += q; }
    }
    measured[k * nx + i] = w ? s / w : 2;
  }

  // 1. Ignore the ground model under big buildings and the sea, and fill those cells from around them.
  const built = mask(data.buildings.filter((b) => !b.part && b.kind !== 'roof' && area(b.poly) > 300));
  const weight = Float64Array.from(land, (l, c) => (l ? (built[c] ? 0.02 : 1) : 0));
  let h = blur(measured, weight, 18).value.map((v, c) => (Number.isNaN(v) ? measured[c] : v));
  // 2. Morphological opening: removes bumps narrower than about 60 m, which are roofs and tree clumps, and keeps hills.
  h = extreme(extreme(h, land, 3, lower), land, 3, upper);
  h = blur(h, Float64Array.from(land), 15).value.map((v, c) => (Number.isNaN(v) ? h[c] : v));

  // 3. Flatten what should be flat.
  const rule = RELIEF[id];
  if (rule.keep) {
    const out = new Float64Array(N).fill(rule.base);
    for (const k of rule.keep) {
      const inside = k.area ? mask(data.areas.filter((a) => k.area.test(a.name ?? '') && ['park', 'garden', 'attraction'].includes(a.kind))) : new Uint8Array(N);
      if (k.point) for (const p of data.points.filter((q) => k.point.test(q.name ?? '') && ['hill', 'peak'].includes(q.kind))) for (let c = 0; c < N; c++) if (Math.hypot(x0 + (c % nx) * CELL - p.x, z0 + Math.floor(c / nx) * CELL - p.z) < k.radius) inside[c] = 1;
      if (!inside.some(Boolean)) console.log(`${id}: nothing matches`, k);
      const d = distance(inside), edge = distance(inside.map((v) => 1 - v));
      for (let c = 0; c < N; c++) {
        const w = k.point ? smoothstep(0, 70, edge[c]) : 1 - smoothstep(0, 50, d[c]);
        out[c] = Math.max(out[c], rule.base + w * Math.max(0, Math.min(h[c], k.cap) - rule.base));
      }
    }
    h = out;
  } else {
    // Ground below about 7 m is reclaimed or filled land here. Bring it to one level and blend into the hills above it.
    h = h.map((v) => { const t = smoothstep(4, 12, v); return Math.min(rule.max ?? Infinity, rule.base * (1 - t) + v * t); });
    const zone = mask([{ poly: rule.flat.ring.map(([lat, lon]) => proj.to(lat, lon)) }]), depth = distance(zone.map((v) => 1 - v));
    h = h.map((v, c) => { const w = smoothstep(0, 50, depth[c]); return v * (1 - w) + Math.min(v, rule.flat.cap) * w; });
  }

  // 4. A 30 m grid shaves summits. Lift each surveyed peak to its published height with a narrow bump.
  const report = [];
  const peaks = raw.elements.filter((e) => e.type === 'node' && e.tags?.natural === 'peak' && num(e.tags.ele)).map((e) => ({ name: e.tags.name, ele: num(e.tags.ele), at: proj.to(e.lat, e.lon) }));
  for (const p of PUBLISHED[id] ?? []) {
    const m = mask(data.areas.filter((a) => p.near.test(a.name ?? '')));
    let top = -1; for (let c = 0; c < N; c++) if (m[c] && (top < 0 || h[c] > h[top])) top = c;
    peaks.push({ ...p, at: [x0 + (top % nx) * CELL, z0 + Math.floor(top / nx) * CELL], fixed: true });
  }
  for (const p of peaks) {
    const i0 = Math.round((p.at[0] - x0) / CELL), k0 = Math.round((p.at[1] - z0) / CELL);
    if (i0 < 0 || i0 >= nx || k0 < 0 || k0 >= nz) continue;
    // The mapped point can sit a few cells off the model's summit, so work from the highest cell within 80 m.
    const summit = (g) => { let m = k0 * nx + i0; for (let b = -8; b <= 8; b++) for (let a = -8; a <= 8; a++) { const i = i0 + a, k = k0 + b; if (a * a + b * b <= 64 && i >= 0 && i < nx && k >= 0 && k < nz && g[k * nx + i] > g[m]) m = k * nx + i; } return m; };
    const top = summit(h), before = h[top];
    if (!p.fixed && p.ele > before) for (let c = 0; c < N; c++) {
      const d = Math.hypot((c % nx) - (top % nx), Math.floor(c / nx) - Math.floor(top / nx)) * CELL;
      if (d < 260) h[c] += (p.ele - before) * Math.exp(-(d * d) / (2 * 75 * 75)) * land[c];
    }
    report.push({ name: p.name, published: p.ele, model: +measured[summit(measured)].toFixed(1), filtered: +before.toFixed(1), final: +h[summit(h)].toFixed(1) });
  }

  // 5. Shore: about 1.8 m at the water's edge, no higher than the distance inland allows, and gentle on beaches.
  const inland = distance(land.map((v) => 1 - v));
  const sand = mask(data.areas.filter((a) => ['beach', 'sand'].includes(a.kind)));
  h = h.map((v, c) => {
    if (!land[c]) return SEA;
    const d = Math.max(0, inland[c] - CELL);
    const cap = sand[c] ? Math.min(2.4, 1.5 + d * 0.03) : 1.8 + d * 0.75;
    return Math.max(1.5, Math.min(v, cap));
  });

  const heights = Array.from(h, (v) => Math.round(v * 10) / 10);
  writeFileSync(`${ROOT}data/areas/${id}.terrain.json`, JSON.stringify({ x0, z0, cell: CELL, nx, nz, heights }));
  const dry = heights.filter((_, c) => land[c]).sort((a, b) => a - b);
  console.log(id, `${nx}x${nz}`, 'land median', dry[dry.length >> 1], 'p90', dry[Math.floor(dry.length * 0.9)], 'max', dry.at(-1));
  console.table(report);
}
