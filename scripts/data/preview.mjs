// Draws data/areas/<id>.json as a labelled map: node scripts/data/preview.mjs [region...]
// A close-up, for checking: node scripts/data/preview.mjs downtown --crop=-200,-300,900,700 --out=/some/file.png
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import { regionIds, ROOT } from './regions.mjs';
import { interiorPoint } from './geo.mjs';

const args = process.argv.slice(2);
const flag = (k) => args.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
const AREA = { park: '#cfe8b8', garden: '#b9dfa0', grass: '#c4e3a4', wood: '#8fc07e', scrub: '#a8cf95', wetland: '#9cc9b0', beach: '#f3e2a2', sand: '#f3e2a2', pitch: '#8ed0a8', track: '#d9a58a', playground: '#e6c7e0', plaza: '#e4dccb', parking: '#d5d5da',
  water: '#7fb8dd', river: '#7fb8dd', canal: '#7fb8dd', pool: '#4fc0ea', fountain: '#4fc0ea', dock: '#7fb8dd', pier: '#b99a77', bridge_deck: '#c9c2b4', breakwater: '#8d8d8d', groyne: '#8d8d8d', golf_course: '#bfe39b', flowerbed: '#e79ac0', attraction: '#f4dcc4', platform: '#c5c5cc', rock: '#a89f92', construction: '#dccfae', service_area: '#dcdce0', resort: '#efe6d2', water_park: '#cfeaf5' };
const ROAD = { motorway: '#e8735c', motorway_link: '#e8735c', trunk: '#f09a5b', trunk_link: '#f09a5b', primary: '#f5c04f', primary_link: '#f5c04f', secondary: '#f7de7d', secondary_link: '#f7de7d', tertiary: '#ffffff', residential: '#ffffff', unclassified: '#ffffff', service: '#f4f4f4', pedestrian: '#d8c9ae', footway: '#c4703f', path: '#9a6b3c', cycleway: '#4a78d0', steps: '#b03030', corridor: '#d6b8e8' };
const LINE = { cable_car: '#d02060', monorail: '#8030b0', fence: '#999', wall: '#666', retaining_wall: '#555', breakwater: '#444', groyne: '#444', subway: '#b090c8', tree_row: '#5fa050', canal: '#5a9cc8', drain: '#5a9cc8', stream: '#5a9cc8', river: '#5a9cc8' };
const shade = (h) => { const t = Math.min(1, Math.sqrt(h / 200)); return `rgb(${[230, 205, 190].map((c, i) => Math.round(c + ([60, 40, 90][i] - c) * t)).join(',')})`; };
const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

for (const id of regionIds(args.filter((a) => !a.startsWith('--')))) {
  const d = JSON.parse(readFileSync(`${ROOT}data/areas/${id}.json`));
  const crop = flag('crop')?.split(',').map(Number);
  const [x0, z0, x1, z1] = crop ?? [d.bounds.x0, d.bounds.z0, d.bounds.x1, d.bounds.z1];
  const w = x1 - x0, h = z1 - z0, W = 2000, px = w / W;
  const see = (pts) => pts.some(([x, z]) => x > x0 && x < x1 && z > z0 && z < z1);
  const ring = (r) => `M${r.map((p) => p.join(' ')).join('L')}Z`;
  const poly = (p, attrs) => `<path fill-rule="evenodd" d="${ring(p.poly)}${(p.holes ?? []).map(ring).join('')}" ${attrs}/>`;
  const line = (pts, attrs) => `<path fill="none" d="M${pts.map((p) => p.join(' ')).join('L')}" ${attrs}/>`;
  const s = [`<rect x="${x0}" y="${z0}" width="${w}" height="${h}" fill="#7fb8dd"/>`];
  for (const p of d.land) s.push(poly(p, `fill="#efece4" stroke="#5b6b78" stroke-width="${px}"`));
  const terrain = `${ROOT}data/areas/${id}.terrain.json`;
  for (const a of d.areas) if (AREA[a.kind] && !a.underground) s.push(poly(a, `fill="${AREA[a.kind]}"`));
  if (existsSync(terrain) && args.includes('--hills')) {
    const t = JSON.parse(readFileSync(terrain));
    for (let k = 0; k < t.nz; k++) for (let i = 0; i < t.nx; i++) { const y = t.heights[k * t.nx + i]; if (y > 4) s.push(`<rect x="${t.x0 + (i - 0.5) * t.cell}" y="${t.z0 + (k - 0.5) * t.cell}" width="${t.cell}" height="${t.cell}" fill="#803000" fill-opacity="${Math.min(0.75, y / 110).toFixed(2)}"/>`); }
  }
  const order = (r) => (r.layer ?? 0) * 100 + (ROAD[r.cls] ? Object.keys(ROAD).length - Object.keys(ROAD).indexOf(r.cls) : 0);
  for (const r of [...d.roads].sort((a, b) => order(a) - order(b))) {
    if (r.tunnel || r.layer < 0 || r.indoor || !see(r.pts)) continue;
    const thin = ['footway', 'path', 'cycleway', 'steps', 'corridor'].includes(r.cls);
    const lw = thin ? Math.max(1.4 * px, r.width * (px < 0.7 ? 0.6 : 0.3)) : Math.max(r.width, 2 * px);
    if (!thin) s.push(line(r.pts, `stroke="#8a8a8a" stroke-width="${lw + 2 * px}" stroke-linejoin="round"`));
    s.push(line(r.pts, `stroke="${ROAD[r.cls] ?? '#fff'}" stroke-width="${lw}" stroke-linejoin="round"`));
  }
  for (const b of [...d.buildings].sort((a, c) => a.h - c.h)) if (see(b.poly) && !b.partsOnly) s.push(poly(b, `fill="${shade(b.h)}" stroke="${b.hSource === 'estimate' ? '#d03030' : '#4a3b3b'}" stroke-width="${0.7 * px}" ${b.kind === 'roof' ? 'fill-opacity="0.6"' : ''}`));
  for (const l of d.lines) if (LINE[l.kind] && see(l.pts)) s.push(line(l.pts, `stroke="${LINE[l.kind]}" stroke-width="${(['cable_car', 'monorail'].includes(l.kind) ? 3 : 1.2) * px}" ${l.tunnel || l.kind === 'subway' ? `stroke-dasharray="${6 * px} ${5 * px}" stroke-opacity="0.6"` : ''}`));
  for (const t of d.trees) if (see([[t.x, t.z]])) s.push(`<circle cx="${t.x}" cy="${t.z}" r="${Math.max(2.2, 1.6 * px)}" fill="#2f7d32" fill-opacity="0.8"/>`);
  // Labels: big or tall buildings and attractions, skipping any that would overlap one already placed.
  const cands = [...d.buildings.filter((b) => b.name && !b.part).map((b) => ({ name: b.name, at: interiorPoint(b), rank: b.h + 20 })),
    ...d.areas.filter((a) => a.name).map((a) => ({ name: a.name, at: interiorPoint(a), rank: 75 })),
    ...d.points.filter((p) => p.name && ['attraction', 'viewpoint', 'museum', 'station', 'monument', 'theme_park', 'peak', 'island'].includes(p.kind)).map((p) => ({ name: p.name, at: [p.x, p.z], rank: 150 }))].sort((a, b) => b.rank - a.rank);
  const placed = [], fs = 13 * px;
  for (const c of cands) {
    const lw = c.name.length * fs * 0.5, bx = [c.at[0] - lw / 2, c.at[1] - fs, c.at[0] + lw / 2, c.at[1] + fs * 0.3];
    if (!see([c.at]) || placed.some((q) => bx[0] < q[2] && bx[2] > q[0] && bx[1] < q[3] && bx[3] > q[1])) continue;
    placed.push(bx);
    s.push(`<text x="${c.at[0]}" y="${c.at[1]}" font-size="${fs}" text-anchor="middle" font-family="Helvetica, Arial Unicode MS" stroke="#fff" stroke-width="${3 * px}" paint-order="stroke" fill="#111">${esc(c.name)}</text>`);
  }
  const bar = w > 2500 ? 500 : 100;
  s.push(`<rect x="${x0 + 20 * px}" y="${z1 - 30 * px}" width="${bar}" height="${6 * px}" fill="#111"/><text x="${x0 + 20 * px}" y="${z1 - 38 * px}" font-size="${18 * px}" font-family="Helvetica" fill="#111">${bar} m, north up. © OpenStreetMap contributors</text>`);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${z0} ${w} ${h}" width="${W}" height="${Math.round(h / px)}">${s.join('')}</svg>`;
  const out = flag('out') ?? `${ROOT}data/preview/${id}.png`;
  writeFileSync(out, new Resvg(svg, { font: { loadSystemFonts: true } }).render().asPng());
  console.log(out);
}
