// Reads a raw Overpass file and turns elements into metre geometry.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { REGIONS, projector, ROOT } from './regions.mjs';
import { stitch, area, inRing, interiorPoint } from './geo.mjs';

export function loadRaw(id) {
  const raw = JSON.parse(gunzipSync(readFileSync(`${ROOT}data/raw/${id}.osm.json.gz`)));
  const { box: [s, w, n, e], origin } = REGIONS[id];
  const proj = projector(origin);
  const [x0, z0] = proj.to(n, w), [x1, z1] = proj.to(s, e);
  const line = (g) => g.filter(Boolean).map((p) => proj.to(p.lat, p.lon));
  return { raw, origin, proj, bounds: { x0, z0, x1, z1 }, line };
}

export const isClosed = (e) => e.type === 'way' && e.geometry.length > 3 && e.geometry[0].lat === e.geometry.at(-1).lat && e.geometry[0].lon === e.geometry.at(-1).lon;

// Polygons of a closed way or a multipolygon relation, each with its holes. problems collects rings that don't close.
export function polygons(e, line, problems = []) {
  if (e.type === 'way') return isClosed(e) ? [{ poly: line(e.geometry).slice(0, -1) }] : [];
  if (e.type !== 'relation') return [];
  const ways = (e.members ?? []).filter((m) => m.type === 'way' && m.geometry);
  const inner = stitch(ways.filter((m) => m.role === 'inner').map((m) => line(m.geometry)));
  const outer = stitch(ways.filter((m) => m.role === 'outer' || m.role === '').map((m) => line(m.geometry)));
  for (const c of [...outer.open, ...inner.open]) problems.push({ id: `r${e.id}`, name: e.tags?.name, from: c[0].map(Math.round), to: c.at(-1).map(Math.round), points: c.length });
  const polys = outer.rings.map((poly) => ({ poly, holes: [] })).sort((a, b) => area(a.poly) - area(b.poly));
  for (const h of inner.rings) polys.find((p) => inRing(interiorPoint({ poly: h }), p.poly))?.holes.push(h);
  return polys;
}

export const num = (v) => {
  if (v == null) return undefined;
  const s = String(v).trim().replace(',', '.');
  const feet = s.match(/^(\d+(?:\.\d+)?)\s*(?:'|ft|feet)/);
  if (feet) return +feet[1] * 0.3048;
  const m = s.match(/^-?\d+(?:\.\d+)?/);
  return m ? +m[0] : undefined;
};
