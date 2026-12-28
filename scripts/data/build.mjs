// Turns raw OSM into data/areas/<id>.json. node scripts/data/build.mjs [region...]
import { writeFileSync } from 'node:fs';
import { regionIds, ROOT } from './regions.mjs';
import { loadRaw, polygons, isClosed, num } from './raw.mjs';
import { area, boxPoly, centroid, clipLine, dist, finish, inPoly, inRing, interiorPoint, intersect, r2, signedArea, stitch, subtract, union } from './geo.mjs';

// Marina Reservoir and the Singapore River are inland water in OSM. They are cut out of the land so the bay has a real edge.
const CARVE = new Set(['r9542146', 'r9569901']);
// The renderer only needs crossing markings. Keep free-form contact data out of the game.
const ROAD_TAGS = new Set(["crossing","crossing_ref","crossing:markings"]);
const ROAD_WIDTH = { motorway: 14, motorway_link: 7, trunk: 14, trunk_link: 7, primary: 13, primary_link: 6.5, secondary: 10.5, secondary_link: 6, tertiary: 8, tertiary_link: 5, residential: 7, unclassified: 6.5, service: 4.5, living_street: 5.5, busway: 7, pedestrian: 6, track: 3, cycleway: 2.5, footway: 2.5, path: 1.8, steps: 2.5, corridor: 4, bridleway: 2 };
const FLOOR = { apartments: 3, residential: 3, dormitory: 3, house: 3.3, detached: 3.3, semidetached_house: 3.3, terrace: 3.3, hotel: 3.5, office: 4.1, commercial: 4.1, retail: 4.5, parking: 3, warehouse: 5, industrial: 5, school: 3.8, hospital: 4.2 };
const LEVELS_GUESS = { house: 2, detached: 2, semidetached_house: 2, terrace: 3, apartments: 10, residential: 6, office: 8, commercial: 4, retail: 2, hotel: 6, industrial: 2, warehouse: 2, parking: 4, school: 4, church: 3, temple: 2, mosque: 2 };
// Storeys from HDB Property Information on data.gov.sg, for the one block OpenStreetMap leaves without a height.
const HDB_STOREYS = { '37 Telok Blangah Rise': 25 };
const SMALL = { roof: 4, shelter: 3, hut: 3, kiosk: 3, toilets: 3.5, shed: 3, garage: 3, carport: 3, guardhouse: 3, pavilion: 4, service: 4, tent: 5, train_station: 5, construction: 6 };
const LINE_KIND = { subway: 'subway', light_rail: 'light_rail', rail: 'rail', monorail: 'monorail', tram: 'tram', funicular: 'funicular', miniature: 'miniature_rail' };
const AERIAL_KIND = { gondola: 'cable_car', cable_car: 'cable_car', chair_lift: 'chair_lift', zip_line: 'zip_line' };
const NATURAL = { water: 'water', beach: 'beach', sand: 'sand', wood: 'wood', scrub: 'scrub', wetland: 'wetland', grassland: 'grass', heath: 'scrub', bare_rock: 'rock', rock: 'rock', reef: 'reef', cliff: 'cliff', shingle: 'sand' };
const LANDUSE = { grass: 'grass', meadow: 'grass', village_green: 'grass', recreation_ground: 'grass', forest: 'wood', flowerbed: 'flowerbed', reservoir: 'water', basin: 'water', plant_nursery: 'garden', allotments: 'garden' };
const LEISURE = { park: 'park', garden: 'garden', pitch: 'pitch', playground: 'playground', swimming_pool: 'pool', golf_course: 'golf_course', track: 'track', marina: 'marina', water_park: 'water_park', dog_park: 'dog_park', nature_reserve: 'park', resort: 'resort', fitness_station: 'fitness_station', stadium: 'stadium', sports_centre: 'sports_centre' };

const tagsOf = (t) => Object.fromEntries(Object.entries(t).filter(([k]) => ROAD_TAGS.has(k)));
const opt = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== false && v !== ''));
const ref = (e) => e.type[0] + e.id;
const nameOf = (t) => t.name ?? t['name:en'];
const underground = (t) => t.location === 'underground' || t.tunnel === 'yes' || num(t.layer) < 0 || num(t.level) < 0;

function areaKind(t, relation) {
  if (['pedestrian', 'footway', 'path', 'steps', 'service', 'cycleway'].includes(t.highway) && (t.area === 'yes' || relation)) return t.highway === 'service' ? 'service_area' : 'plaza';
  if (t.highway && t.highway !== 'rest_area') return;
  if (t.man_made === 'pier') return 'pier';
  if (t.man_made === 'bridge') return 'bridge_deck';
  if (['breakwater', 'groyne', 'embankment'].includes(t.man_made)) return t.man_made;
  if (t.amenity === 'fountain') return 'fountain';
  if (LEISURE[t.leisure]) return LEISURE[t.leisure];
  if (t.natural === 'water') return t.water === 'river' || t.water === 'canal' ? t.water : 'water';
  if (NATURAL[t.natural]) return NATURAL[t.natural];
  if (['dock', 'riverbank', 'boatyard'].includes(t.waterway)) return t.waterway === 'riverbank' ? 'river' : t.waterway;
  if (LANDUSE[t.landuse]) return LANDUSE[t.landuse];
  if (t.amenity === 'parking' && !['underground', 'multi-storey'].includes(t.parking)) return 'parking';
  if (t.place === 'square') return 'plaza';
  if (t.railway === 'platform' || t.public_transport === 'platform') return 'platform';
  if (['theme_park', 'attraction', 'zoo', 'aquarium'].includes(t.tourism)) return 'attraction';
  if (t.landuse && t.landuse !== 'yes') return t.landuse;
}

function buildingHeights(t, kind, footprint) {
  const minH = num(t.min_height) ?? (num(t['building:min_level']) ?? 0) * (FLOOR[kind] ?? 3.5);
  const levels = num(t['building:levels']) ?? HDB_STOREYS[`${t['addr:housenumber']} ${t['addr:street']}`];
  const roofH = num(t['roof:height']) ?? (t['roof:levels'] ? num(t['roof:levels']) * 3 : undefined);
  const tagged = num(t.height) || num(t['building:height']);
  if (tagged > 0 && tagged > minH) return { h: tagged, minH, levels, roofH, hSource: 'height' };
  if (levels > 0) return { h: Math.max(levels * (FLOOR[kind] ?? 3.5) + (roofH ?? 0) + (levels > 3 ? 1.5 : 0.5), minH + 1), minH, levels, roofH, hSource: 'levels' };
  const small = SMALL[kind] ?? (footprint < 40 ? 3.2 : footprint < 120 ? 4.5 : undefined);
  // A small residential footprint is a landed house, not a block of flats.
  const landed = ['residential', 'apartments'].includes(kind) && footprint < 350;
  const h = small ?? (landed ? 3 : LEVELS_GUESS[kind] ?? (footprint < 400 ? 2 : 3)) * (FLOOR[kind] ?? 3.5) + 0.5;
  return { h: Math.max(h, minH + 1), minH, levels, roofH, hSource: 'estimate' };
}

function build(id) {
  const { raw, origin, bounds, line, proj } = loadRaw(id);
  const box = boxPoly(bounds);
  const problems = [], log = { undergroundBuildings: [], heightFixes: [] };
  const els = raw.elements;
  const inBounds = ([x, z]) => x >= bounds.x0 && x <= bounds.x1 && z >= bounds.z0 && z <= bounds.z1;

  // ---- buildings ----
  const isBuilding = (t) => t.building && t.building !== 'no';
  const isPart = (t) => t['building:part'] && t['building:part'] !== 'no';
  const outlineTags = new Map(), partParent = new Map(), relationOnly = [];
  for (const e of els) {
    if (e.type !== 'relation' || e.tags?.type !== 'building') continue;
    const outlines = e.members.filter((m) => m.role === 'outline').map((m) => m.type[0] + m.ref);
    for (const o of outlines) outlineTags.set(o, e.tags);
    const parent = outlines.length === 1 ? outlines[0] : outlines.length ? undefined : ref(e);
    if (!outlines.length) relationOnly.push(e);
    if (parent) for (const m of e.members) if (m.role === 'part') partParent.set(m.type[0] + m.ref, parent);
  }
  // An outer way that repeats its relation's building tag would draw the same block twice.
  const covered = new Set();
  for (const e of els) if (e.type === 'relation' && e.tags?.type === 'multipolygon' && (isBuilding(e.tags) || isPart(e.tags)))
    for (const m of e.members) if (m.role === 'outer') covered.add(m.type[0] + m.ref);

  const buildings = [];
  const addBuilding = (bid, t, p, part, shape) => {
    const f = finish(p);
    if (f.poly.length < 3 || area(f.poly) < 1) return;
    const kind = (part ? t['building:part'] : t.building) === 'yes' ? (t.tourism === 'hotel' ? 'hotel' : t.office ? 'office' : t.shop ? 'retail' : t.amenity === 'place_of_worship' ? 'temple' : t.amenity === 'shelter' ? 'roof' : t.amenity === 'toilets' ? 'toilets' : 'yes') : part ? t['building:part'] : t.building;
    const hs = buildingHeights(t, kind, area(f.poly));
    // building=roof is a canopy on posts. Without a tagged underside, treat it as a thin slab, not a solid block.
    if (kind === 'roof' && !hs.minH) hs.minH = Math.max(hs.h - Math.max(hs.roofH ?? 0, 0.6), 0);
    if (hs.roofH > hs.h - hs.minH) { log.heightFixes.push(`${bid} roof ${hs.roofH} clamped`); hs.roofH = hs.h - hs.minH; }
    buildings.push({ id: bid, ...opt({ name: nameOf(t) }), kind, ...f, h: r2(hs.h), minH: r2(hs.minH), ...opt({ levels: hs.levels }), hSource: hs.hSource,
      ...opt({ roofShape: t['roof:shape'], roofH: hs.roofH && r2(hs.roofH), colour: t['building:colour'] ?? t['building:color'], material: t['building:material'], roofColour: t['roof:colour'], part: part || undefined, parent: part ? partParent.get(shape) : undefined, _zero: !part && !num(t.height) && !num(t['building:levels']) ? true : undefined }) });
  };
  for (const e of els) {
    const id0 = ref(e);
    let t = e.tags;
    if (!t || e.type === 'node' || t.type === 'building') continue;
    if (outlineTags.has(id0)) t = { ...outlineTags.get(id0), ...t };
    const part = !isBuilding(t) && isPart(t);
    if (!isBuilding(t) && !part) continue;
    if (e.type === 'way' && covered.has(id0)) continue;
    if (t.location === 'underground' || (t.underground === 'yes' && !num(t.height)) || (num(t.layer) < 0 && !num(t.height) && t.height !== '0' && t.location !== 'surface') || (num(t['building:levels']) === 0 && num(t['building:levels:underground']) > 0 && !num(t.height))) { log.undergroundBuildings.push(`${id0} ${nameOf(t) ?? ''}`.trim()); continue; }
    const polys = polygons(e, line, problems);
    polys.forEach((p, i) => addBuilding(polys.length > 1 ? `${id0}-${i}` : id0, t, p, part, id0));
  }
  for (const e of relationOnly) {
    if (!isBuilding(e.tags)) continue;
    const parts = buildings.filter((b) => b.parent === ref(e));
    const u = union(parts);
    if (u.length === 1) addBuilding(ref(e), e.tags, u[0], false, ref(e));
    else { u.forEach((p, i) => addBuilding(`${ref(e)}-${i}`, e.tags, p, false, ref(e))); parts.forEach((p) => delete p.parent); }
  }
  // Link each remaining part to the smallest outline that contains it, then describe how the outline and its parts relate.
  const outlines = buildings.filter((b) => !b.part).map((b) => ({ b, a: area(b.poly) })).sort((p, q) => p.a - q.a);
  const byId = new Map(buildings.map((b) => [b.id, b]));
  const kids = new Map();
  for (const p of buildings) {
    if (!p.part) continue;
    if (!byId.has(p.parent)) {
      delete p.parent;
      const votes = [interiorPoint(p), ...p.poly.map((q) => { const c = interiorPoint(p); return [q[0] + (c[0] - q[0]) * 0.15, q[1] + (c[1] - q[1]) * 0.15]; })];
      const host = outlines.find(({ b, a }) => a > area(p.poly) * 0.5 && votes.filter((v) => inRing(v, b.poly)).length >= votes.length * 0.6);
      if (host) p.parent = host.b.id;
    }
    if (p.parent) kids.set(p.parent, [...(kids.get(p.parent) ?? []), p]);
  }
  for (const b of buildings) {
    const ks = kids.get(b.id);
    if (ks) {
      const cov = union(ks).flatMap((p) => intersect(p, b)).reduce((s, p) => s + area(p.poly) - (p.holes ?? []).reduce((q, h) => q + area(h), 0), 0);
      b.partCover = r2(Math.min(1, cov / (area(b.poly) - (b.holes ?? []).reduce((q, h) => q + area(h), 0))));
      const measured = ks.filter((k) => k.hSource !== 'estimate');
      const top0 = b._zero && measured.length && b.partCover >= 0.5;
      // The parts replace the outline when they cover it, or when the outline has no height of its own.
      if (top0 || b.partCover >= 0.85) b.partsOnly = true;
      // Every part starts above the ground: keep the outline as the block they stand on, up to the lowest part.
      const lowest = Math.min(...ks.map((k) => k.minH));
      const lifted = b.partsOnly && lowest > 0.5 && b.kind !== 'roof';
      if (lifted) { delete b.partsOnly; b.h = r2(lowest); b.minH = 0; b.base = true; b.hSource = 'levels' === ks[0].hSource ? 'levels' : 'height'; }
      if (top0 && !lifted) { const top = measured.reduce((a, k) => (k.h > a.h ? k : a)); b.h = top.h; b.minH = 0; b.hSource = top.hSource; }
      // A part with no height of its own stands as tall as its building.
      for (const k of ks) if (k.hSource === 'estimate' && b.hSource !== 'estimate' && k.kind !== 'roof') { k.h = Math.max(b.h, k.minH + 1); k.hSource = b.hSource; }
    }
    delete b._zero;
  }

  // ---- roads, areas, lines, trees, points ----
  const roads = [], areas = [], lines = [], trees = [], points = [];
  const pushPoint = (e, t, [x, z]) => {
    const key = ['shop', 'amenity', 'tourism', 'historic', 'attraction', 'leisure', 'railway', 'highway', 'public_transport', 'man_made', 'office', 'craft', 'barrier', 'natural', 'place', 'aerialway', 'building', 'waterway', 'seamark:type', 'indoor'].find((k) => t[k] && t[k] !== 'yes');
    if (!key || !inBounds([x, z])) return;
    points.push({ id: ref(e), kind: t[key], ...opt({ name: nameOf(t) }), x: r2(x), z: r2(z), tags: tagsOf(t) });
  };
  const addLine = (e, kind, t) => clipLine(line(e.geometry), bounds).forEach((pts, i, all) => lines.push({ id: all.length > 1 ? `${ref(e)}-${i}` : ref(e), kind, ...opt({ name: nameOf(t) }), pts: pts.map(([x, z]) => [r2(x), r2(z)]), ...opt({ layer: num(t.layer), bridge: Boolean(t.bridge && t.bridge !== 'no'), tunnel: Boolean(t.tunnel && t.tunnel !== 'no'), h: num(t.height) }) }));

  for (const e of els) {
    const t = e.tags;
    if (!t) continue;
    if (e.type === 'node') {
      const p = proj.to(e.lat, e.lon);
      if (t.natural === 'tree') {
        if (inBounds(p)) trees.push({ x: r2(p[0]), z: r2(p[1]), ...opt({ h: num(t.height), species: t.species ?? t['species:en'] ?? t.taxon ?? t.genus ?? (t.leaf_type === 'palm' || t.type === 'palm' ? 'palm' : undefined) }) });
      } else pushPoint(e, t, p);
      continue;
    }
    const closed = isClosed(e), multi = e.type === 'relation' && t.type === 'multipolygon';
    const structure = isBuilding(t) || isPart(t);
    if ((closed || multi) && (nameOf(t) || t.tourism || t.historic)) {
      const ps = polygons(e, line);
      if (ps.length) pushPoint(e, t, interiorPoint(ps.at(-1)));
    }
    if (t.place && !['square', 'islet', 'island'].includes(t.place)) continue;
    const kind = !structure || t.man_made ? (closed || multi ? areaKind(t, multi) : undefined) : undefined;
    if (kind) {
      const ps = polygons(e, line, problems).flatMap((p) => { try { return intersect(p, box); } catch (err) { problems.push({ id: ref(e), error: err.message }); return []; } });
      ps.forEach((p, i) => { const f = finish(p); if (f.poly.length > 2 && area(f.poly) > 0.5) areas.push({ id: ps.length > 1 ? `${ref(e)}-${i}` : ref(e), kind, ...opt({ name: nameOf(t) }), ...f, ...opt({ layer: num(t.layer), level: t.level, underground: underground(t) || undefined, surface: t.surface, sport: t.sport }) }); });
    } else if (e.type === 'way' && t.highway && !['proposed', 'elevator', 'platform', 'rest_area', 'construction'].includes(t.highway) && !structure) {
      const lanes = num(t.lanes), oneway = ['yes', '1', '-1'].includes(t.oneway) || t.junction === 'roundabout' || t.highway === 'motorway';
      const base = ROAD_WIDTH[t.highway] ?? 4;
      const width = num(t.width) ?? (lanes && !['footway', 'path', 'cycleway', 'steps'].includes(t.highway) ? lanes * 3.4 : oneway && base > 5 ? Math.max(base * 0.6, 4) : base);
      clipLine(line(e.geometry), bounds).forEach((pts, i, all) => roads.push({ id: all.length > 1 ? `${ref(e)}-${i}` : ref(e), ...opt({ name: nameOf(t) }), cls: t.highway, pts: pts.map(([x, z]) => [r2(x), r2(z)]), width: r2(width),
        ...opt({ lanes, oneway, bridge: Boolean(t.bridge && t.bridge !== 'no'), tunnel: Boolean(t.tunnel && t.tunnel !== 'no' && t.tunnel !== 'building_passage'), layer: num(t.layer), surface: t.surface,
          covered: t.covered === 'yes' || t.covered === 'arcade' || t.covered === 'colonnade' || t.indoor === 'yes' || t.tunnel === 'building_passage' || t.highway === 'corridor', indoor: t.indoor === 'yes' || t.highway === 'corridor', level: t.level, footway: t.footway }) }));
    }
    if (e.type !== 'way') continue;
    if (LINE_KIND[t.railway]) addLine(e, LINE_KIND[t.railway], t);
    else if (AERIAL_KIND[t.aerialway]) addLine(e, AERIAL_KIND[t.aerialway], t);
    else if (t.barrier && !structure) addLine(e, t.barrier === 'yes' ? 'barrier' : t.barrier, t);
    else if (['breakwater', 'groyne'].includes(t.man_made) && !closed) addLine(e, t.man_made, t);
    else if (['canal', 'drain', 'stream', 'river', 'ditch', 'waterfall'].includes(t.waterway) && !closed) addLine(e, t.waterway, t);
    else if (t.natural === 'tree_row') {
      addLine(e, 'tree_row', t);
      const pts = line(e.geometry);
      let carry = 0;
      for (let i = 1; i < pts.length; i++) {
        const len = dist(pts[i - 1], pts[i]);
        for (let d = carry; d <= len; d += 8, carry = d - len) {
          const p = pts[i - 1].map((c, k) => c + ((pts[i][k] - c) * d) / (len || 1));
          if (inBounds(p)) trees.push({ x: r2(p[0]), z: r2(p[1]), ...opt({ h: num(t.height), species: t.species ?? t['species:en'] ?? t.genus }), row: ref(e) });
        }
      }
    }
  }
  areas.sort((a, b) => area(b.poly) - area(a.poly));

  // ---- land ----
  const coast = els.filter((e) => e.type === 'way' && e.tags?.natural === 'coastline');
  let land = [box];
  let coastCheck = null;
  if (coast.length) {
    const closedLand = stitch(coast.map((e) => line(e.geometry))).rings;
    const relations = els.filter((e) => e.type === 'relation' && ['island', 'islet'].includes(e.tags?.place)).flatMap((e) => polygons(e, line, problems));
    // Rings from coastline ways keep their drawing direction: land on the left, so a clockwise ring is water.
    const [islands, lagoons] = [closedLand.filter((r) => signedArea(r) < 0), closedLand.filter((r) => signedArea(r) > 0)].map((l) => l.map((poly) => ({ poly })));
    land = subtract(union([...relations, ...islands]), lagoons).flatMap((p) => intersect(p, box));
    let ok = 0; const bad = [];
    for (const e of coast) {
      const pts = line(e.geometry);
      for (let i = 1; i < pts.length; i++) {
        const [a, b] = [pts[i - 1], pts[i]], len = dist(a, b), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (len < 4 || !inBounds(m)) continue;
        const nx = ((b[1] - a[1]) / len) * 1.5, nz = (-(b[0] - a[0]) / len) * 1.5;
        const left = [m[0] + nx, m[1] + nz], right = [m[0] - nx, m[1] - nz];
        const on = (p) => land.some((l) => inPoly(p, l));
        if (on(left) && !on(right)) ok++; else bad.push({ way: e.id, at: m.map(Math.round), left: on(left), right: on(right) });
      }
    }
    coastCheck = { segments: ok + bad.length, ok, bad };
  }
  const cuts = els.filter((e) => CARVE.has(ref(e))).flatMap((e) => polygons(e, line)).flatMap((p) => intersect(p, box));
  land = subtract(land, cuts).map(finish).filter((p) => area(p.poly) > 2).sort((a, b) => area(b.poly) - area(a.poly));

  const out = { id, origin: { lat: origin[0], lon: origin[1] }, bounds: Object.fromEntries(Object.entries(bounds).map(([k, v]) => [k, r2(v)])),
    source: { osm_base: raw.osm_base, fetched: raw.fetched, licence: 'ODbL 1.0' }, buildings, roads, areas, land, lines, trees, points };
  const json = JSON.stringify(out);
  writeFileSync(`${ROOT}data/areas/${id}.json`, json);

  const src = (list) => list.reduce((c, b) => ((c[b.hSource] = (c[b.hSource] ?? 0) + 1), c), {});
  const whole = buildings.filter((b) => !b.part), parts = buildings.filter((b) => b.part);
  console.log(JSON.stringify({ id, MB: +(json.length / 1e6).toFixed(2), buildings: whole.length, heights: src(whole), parts: parts.length, partHeights: src(parts), orphanParts: parts.filter((p) => !p.parent).length,
    roads: roads.length, areas: areas.length, land: land.length, lines: lines.length, trees: trees.length, points: points.length, coast: coastCheck && { segments: coastCheck.segments, ok: coastCheck.ok, bad: coastCheck.bad.slice(0, 12) },
    problems, underground: log.undergroundBuildings, heightFixes: log.heightFixes.length }, null, 1));
}

for (const id of regionIds(process.argv.slice(2))) build(id);
