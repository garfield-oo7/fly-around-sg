// Fails if a region file is wrong. node scripts/data/check.mjs [region...]
import { readFileSync } from 'node:fs';
import { regionIds, ROOT } from './regions.mjs';
import { loadRaw } from './raw.mjs';
import { area, inPoly, interiorPoint, signedArea } from './geo.mjs';

const WET = new Set(['water', 'river', 'canal', 'pool', 'dock']);
let failures = 0;
const say = (ok, what, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what} ${detail}`); };

for (const id of regionIds(process.argv.slice(2))) {
  console.log(`\n== ${id}`);
  const d = JSON.parse(readFileSync(`${ROOT}data/areas/${id}.json`)), t = JSON.parse(readFileSync(`${ROOT}data/areas/${id}.terrain.json`));
  const { proj } = loadRaw(id);
  const dry = (p) => d.land.some((l) => inPoly(p, l));
  const ground = ([x, z]) => t.heights[Math.round((z - t.z0) / t.cell) * t.nx + Math.round((x - t.x0) / t.cell)];
  const find = (re, list = [...d.buildings, ...d.areas, ...d.points]) => { const f = list.find((o) => re.test(o.name ?? '')); if (!f) throw new Error(`${id}: no ${re}`); return f.poly ? interiorPoint(f) : [f.x, f.z]; };
  const spots = {
    downtown: () => [['Merlion', find(/^Merlion/, d.areas.filter((a) => a.kind === 'fountain')), true], ['Marina Bay Sands Tower 2', find(/Sands Tower 2/), true], ['ArtScience Museum', find(/^ArtScience Museum$/), true], ['bay between Merlion and ArtScience Museum', [98, -157], false], ['mid bay 1.2855,103.8570', proj.to(1.2855, 103.857), false], ['Raffles Place', find(/^Raffles Place$/), true], ['Flower Dome', find(/^Flower Dome$/), true]],
    south: () => [['Palawan Beach', find(/^Palawan Beach$/, d.areas), true], ['300 m south of it', find(/^Palawan Beach$/, d.areas).map((v, i) => v + (i ? 300 : 0)), false], ['VivoCity', find(/^VivoCity$/), true], ['Siloso Beach', find(/^Siloso Beach$/), true], ['Fort Siloso', find(/^Mount Siloso$/), true], ['Labrador', find(/^Labrador Nature Reserve$/), true], ['Keppel Harbour 1.2615,103.8150', proj.to(1.2615, 103.815), false], ['Sentosa Cove sea 1.2450,103.8150', proj.to(1.245, 103.815), false]],
    eastcoast: () => [['East Coast Park beach', interiorPoint(d.areas.filter((a) => a.kind === 'beach').sort((a, b) => area(b.poly) - area(a.poly))[0]), true], ['Seafood Centre', find(/Seafood Centre/), true], ['sea off Bedok 1.3000,103.9400', proj.to(1.3, 103.94), false], ['Marine Parade', find(/^Parkway Parade$|^Marine Terrace$|^Marine Parade/), true]],
  }[id]();
  for (const [name, p, want] of spots) say(dry(p) === want && ground(p) > 0 === want, `${name} is ${want ? 'land' : 'water'}`, `at ${p.map(Math.round)} ground ${ground(p)} m`);

  const polys = [...d.buildings, ...d.areas, ...d.land];
  say(polys.every((p) => p.poly.length > 2 && signedArea(p.poly) < 0 && (p.holes ?? []).every((h) => signedArea(h) > 0)), 'ring directions');
  say(d.buildings.every((b) => b.h > b.minH && b.h < 320 && b.minH >= 0), 'building heights', `tallest ${Math.max(...d.buildings.map((b) => b.h))}`);
  const ids = new Set(), dups = [];
  for (const { id } of d.buildings) {
    if (dups.length < 5 && ids.has(id)) dups.push(id);
    ids.add(id);
  }
  say(ids.size === d.buildings.length, 'building ids are unique', dups.join(' '));
  say(d.buildings.every((b) => !b.parent || ids.has(b.parent)), 'every parent exists');
  const kidsOf = Map.groupBy(d.buildings.filter((b) => b.parent), (b) => b.parent);
  const floating = d.buildings.filter((b) => b.partsOnly && b.kind !== 'roof' && Math.min(...kidsOf.get(b.id).map((k) => k.minH)) > 0.5);
  say(!floating.length, 'no building hangs in the air', floating.map((b) => b.name ?? b.id).join(', '));
  say(!JSON.stringify(d).includes('null'), 'no nulls');
  const { bounds: b } = d;
  say(d.roads.every((r) => r.pts.length > 1 && r.pts.every(([x, z]) => x >= b.x0 - 0.02 && x <= b.x1 + 0.02 && z >= b.z0 - 0.02 && z <= b.z1 + 0.02)), 'roads stay inside bounds');
  say(t.heights.length === t.nx * t.nz && t.heights.every(Number.isFinite), 'terrain grid is complete');
  const inside = ([x, z]) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;
  const afloat = d.buildings.filter((q) => !q.part && inside(interiorPoint(q)) && !dry(interiorPoint(q)));
  if (id === 'south') say(ground(find(/^VivoCity$/)) < 5, 'VivoCity stands near sea level', `ground ${ground(find(/^VivoCity$/))} m`);
  if (id === 'eastcoast') say(ground(find(/Seafood Centre/)) < 5 && ground(find(/^Parkway Parade$/)) < 5, 'reclaimed land is flat');
  console.log(`note ${afloat.length} buildings over water:`, afloat.map((q) => q.name ?? q.id).slice(0, 30).join(', '));
  const wetAreas = d.areas.filter((a) => !WET.has(a.kind) && area(a.poly) > 300 && !dry(interiorPoint(a)));
  console.log(`note ${wetAreas.length} non-water areas over water:`, wetAreas.map((a) => `${a.kind}:${a.name ?? a.id}`).slice(0, 30).join(', '));
}
console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exitCode = failures ? 1 : 0;
