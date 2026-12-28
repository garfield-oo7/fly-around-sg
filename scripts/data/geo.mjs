// Small 2D geometry helpers. Points are [x, z] in metres, x = east, z = south.
import pc from 'polygon-clipping';

export const r2 = (n) => Math.round(n * 100) / 100 || 0;
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Shoelace sum. Negative means counter-clockwise on a north-up map, because z points south.
export function signedArea(ring) {
  let s = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) s += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  return s / 2;
}
export const area = (ring) => Math.abs(signedArea(ring));
export const orient = (ring, ccw) => (signedArea(ring) < 0 === ccw ? ring : [...ring].reverse());

export function centroid(ring) {
  const a = signedArea(ring);
  if (Math.abs(a) < 1e-6) return ring[0];
  const [ox, oz] = ring[0];
  let x = 0, z = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ax = ring[j][0] - ox, az = ring[j][1] - oz, bx = ring[i][0] - ox, bz = ring[i][1] - oz;
    const f = ax * bz - bx * az;
    x += (ax + bx) * f; z += (az + bz) * f;
  }
  return [ox + x / (6 * a), oz + z / (6 * a)];
}

export function inRing([x, z], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
export const inPoly = (p, { poly, holes }) => inRing(p, poly) && !(holes ?? []).some((h) => inRing(p, h));

// A point certain to be inside the polygon, even for L shapes.
export function interiorPoint(p) {
  const c = centroid(p.poly);
  if (inPoly(c, p)) return c;
  const zs = p.poly.map((q) => q[1]);
  const z0 = Math.min(...zs), z1 = Math.max(...zs);
  let best = null, width = 0;
  for (const t of [0.5, 0.31, 0.69, 0.13, 0.87]) {
    const z = z0 + (z1 - z0) * t;
    const xs = [];
    for (const ring of [p.poly, ...(p.holes ?? [])])
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [a, b] = [ring[j], ring[i]];
        if (a[1] > z !== b[1] > z) xs.push(a[0] + ((z - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > width) { width = xs[i + 1] - xs[i]; best = [(xs[i] + xs[i + 1]) / 2, z]; }
  }
  return best ?? c;
}

// Joins ways end to end into rings. Returns closed rings (first point not repeated) and leftover open chains.
export function stitch(ways) {
  const key = (p) => `${p[0].toFixed(7)},${p[1].toFixed(7)}`;
  const rings = [], open = [];
  const pool = ways.filter((w) => w.length > 1).map((w) => [...w]);
  while (pool.length) {
    let cur = pool.pop();
    for (;;) {
      if (cur.length > 3 && key(cur[0]) === key(cur.at(-1))) { rings.push(cur.slice(0, -1)); cur = null; break; }
      const end = key(cur.at(-1)), start = key(cur[0]);
      const i = pool.findIndex((w) => [key(w[0]), key(w.at(-1))].some((k) => k === end || k === start));
      if (i < 0) break;
      const [w] = pool.splice(i, 1);
      if (key(w[0]) === end) cur.push(...w.slice(1));
      else if (key(w.at(-1)) === end) cur.push(...w.reverse().slice(1));
      else if (key(w.at(-1)) === start) cur.unshift(...w.slice(0, -1));
      else cur.unshift(...w.reverse().slice(0, -1));
    }
    if (cur) open.push(cur);
  }
  return { rings, open };
}

// Drops repeated points and points that lie on a straight line (within 3 cm).
export function tidy(ring) {
  let pts = ring.filter((p, i) => dist(p, ring[(i + ring.length - 1) % ring.length]) > 0.02);
  for (let i = 0; i < pts.length && pts.length > 3; ) {
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[i], c = pts[(i + 1) % pts.length];
    const len = dist(a, c);
    const off = len < 1e-6 ? 0 : Math.abs((c[0] - a[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (c[1] - a[1])) / len;
    const between = (b[0] - a[0]) * (c[0] - a[0]) + (b[1] - a[1]) * (c[1] - a[1]);
    if (off < 0.03 && between > 0 && between < len * len) pts.splice(i, 1);
    else i++;
  }
  return pts;
}

// Output form: 2 decimals, outer ring counter-clockwise on a north-up map, holes clockwise.
export function finish({ poly, holes }) {
  const clean = (ring, ccw) => orient(tidy(ring), ccw).map(([x, z]) => [r2(x), r2(z)]);
  const out = { poly: clean(poly, true) };
  const hs = (holes ?? []).map((h) => clean(h, false)).filter((h) => h.length > 2 && area(h) > 0.2);
  if (hs.length) out.holes = hs;
  return out;
}

const toPc = (p) => [p.poly, ...(p.holes ?? [])].map((r) => [...r, r[0]]);
const fromPc = (mp) => mp.map(([outer, ...holes]) => ({ poly: outer.slice(0, -1), ...(holes.length && { holes: holes.map((h) => h.slice(0, -1)) }) }));
export const union = (polys) => (polys.length ? fromPc(pc.union(...polys.map(toPc))) : []);
export const intersect = (p, q) => fromPc(pc.intersection(toPc(p), toPc(q)));
export const subtract = (polys, cut) => (cut.length ? fromPc(pc.difference(polys.map(toPc), ...cut.map(toPc))) : polys);

export const boxPoly = (b) => ({ poly: [[b.x0, b.z0], [b.x0, b.z1], [b.x1, b.z1], [b.x1, b.z0]] });

// Clips a polyline to the bounds. A line that leaves and returns gives several pieces.
export function clipLine(pts, b) {
  const out = [];
  let cur = null;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const dx = bx - ax, dz = bz - az;
    let t0 = 0, t1 = 1, ok = true;
    for (const [p, q] of [[-dx, ax - b.x0], [dx, b.x1 - ax], [-dz, az - b.z0], [dz, b.z1 - az]]) {
      if (p === 0) { if (q < 0) ok = false; continue; }
      const t = q / p;
      if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    }
    if (!ok || t0 >= t1) { cur = null; continue; }
    const s = [ax + dx * t0, az + dz * t0], e = [ax + dx * t1, az + dz * t1];
    if (!cur || t0 > 0) out.push((cur = [s]));
    cur.push(e);
    if (t1 < 1) cur = null;
  }
  return out.filter((l) => l.length > 1);
}
