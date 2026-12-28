// Lists every named place in OpenStreetMap: data/osm-names/<id>.json. node scripts/data/names.mjs [region...]
import { readFileSync, writeFileSync } from 'node:fs';
import { regionIds, ROOT } from './regions.mjs';
import { loadRaw, polygons, num } from './raw.mjs';
import { area, dist, inPoly, interiorPoint, r2 } from './geo.mjs';

// The first key that is set decides what a place is.
const KEYS = [['shop', 'shop'], ['amenity', 'amenity'], ['tourism', 'tourism'], ['attraction', 'attraction'], ['historic', 'historic'], ['leisure', 'leisure'], ['craft', 'craft'], ['office', 'office'], ['healthcare', 'healthcare'],
  ['railway', 'transport'], ['public_transport', 'transport'], ['aerialway', 'transport'], ['highway', 'transport'], ['building', 'building'], ['man_made', 'structure'], ['natural', 'natural'], ['place', 'place'], ['landuse', 'landuse']];
const FOOD = new Set(['restaurant', 'cafe', 'fast_food', 'bar', 'pub', 'food_court', 'ice_cream', 'biergarten']);
const HIGHWAY = new Set(['bus_stop', 'pedestrian']);
const SKIP = { railway: new Set(['switch', 'subway', 'rail', 'light_rail', 'monorail', 'stop', 'construction', 'signal', 'railway_crossing', 'miniature']), man_made: new Set(['pipeline', 'surveillance', 'manhole', 'street_cabinet']) };
const opt = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

for (const id of regionIds(process.argv.slice(2))) {
  const { raw, bounds, line, proj } = loadRaw(id);
  const map = JSON.parse(readFileSync(`${ROOT}data/areas/${id}.json`));
  const hosts = map.buildings.filter((b) => b.name && !b.part).sort((a, b) => area(a.poly) - area(b.poly));
  const streets = map.roads.filter((r) => r.name && !r.indoor && !r.tunnel);
  const nearest = (p) => {
    let best, d = 80;
    for (const s of streets) for (let i = 1; i < s.pts.length; i++) {
      const [a, b] = [s.pts[i - 1], s.pts[i]], l2 = dist(a, b) ** 2 || 1;
      const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l2));
      const e = dist(p, [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
      if (e < d) { d = e; best = s.name; }
    }
    return best;
  };
  const places = [];
  for (const e of raw.elements) {
    const t = e.tags;
    const name = t?.name ?? t?.['name:en'] ?? t?.brand;
    if (!name || (t['building:part'] && !t.building)) continue;
    const hit = KEYS.find(([k]) => t[k] && t[k] !== 'no' && !SKIP[k]?.has(t[k]) && (k !== 'highway' || HIGHWAY.has(t[k])) && (k !== 'building' || !t.highway));
    if (!hit) continue;
    let at;
    if (e.type === 'node') at = proj.to(e.lat, e.lon);
    else {
      const ps = polygons(e, line).sort((a, b) => area(b.poly) - area(a.poly));
      if (ps.length) at = interiorPoint(ps[0]);
      else if (e.type === 'relation') { const b = e.bounds; at = b && proj.to((b.minlat + b.maxlat) / 2, (b.minlon + b.maxlon) / 2); }
      else { const l = line(e.geometry); at = l[l.length >> 1]; }
    }
    if (!at || at[0] < bounds.x0 || at[0] > bounds.x1 || at[1] < bounds.z0 || at[1] > bounds.z1) continue;
    const [lat, lon] = proj.from(...at);
    const inside = hosts.find((b) => b.name !== name && inPoly(at, b));
    places.push({ name, group: FOOD.has(t.amenity) ? 'food' : hit[1], kind: t[hit[0]], x: r2(at[0]), z: r2(at[1]), lat: +lat.toFixed(7), lon: +lon.toFixed(7),
      ...opt({ level: t.level, levelNum: t.level?.includes(';') ? undefined : num(t.level), unit: t['addr:unit'], floor: t['addr:floor'], street: t['addr:street'], houseNumber: t['addr:housenumber'], postcode: t['addr:postcode'], inside: inside?.name, nearStreet: t['addr:street'] ? undefined : nearest(at),
        openingHours: t.opening_hours, cuisine: t.cuisine, brand: t.brand, operator: t.operator, ref: t.ref, stationExit: t.railway === 'subway_entrance' ? t.ref : undefined, nameZh: t['name:zh'], checkDate: t.check_date }),
      osm: `${e.type}/${e.id}`, lastEdit: e.timestamp?.slice(0, 10) });
  }
  places.sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
  const groups = places.reduce((c, p) => ((c[p.group] = (c[p.group] ?? 0) + 1), c), {});
  writeFileSync(`${ROOT}data/osm-names/${id}.json`, JSON.stringify({ region: id, source: 'OpenStreetMap', licence: 'ODbL 1.0', osm_base: raw.osm_base, origin: map.origin, count: places.length, groups, places }, null, 1));
  console.log(id, places.length, groups);
}
