// Downloads raw OpenStreetMap data for each region into data/raw/<id>.osm.json.gz.
// node scripts/data/fetch.mjs [region...]
import { gzipSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { REGIONS, regionIds, ROOT } from './regions.mjs';

const SERVERS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];
const KEYS = ['building', 'building:part', 'highway', 'railway', 'aerialway', 'natural', 'landuse', 'leisure', 'man_made',
  'waterway', 'water', 'barrier', 'amenity', 'tourism', 'historic', 'bridge', 'place', 'shop', 'office', 'craft',
  'public_transport', 'attraction', 'indoor', 'seamark:type'];

async function overpass(query) {
  for (let attempt = 0; attempt < 12; attempt++) {
    const url = SERVERS[attempt % 3 === 0 ? 0 : attempt % SERVERS.length];
    try {
      const r = await fetch(url, {
        method: 'POST',
        headers: { 'User-Agent': 'osm-extract-script/1.0', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(query),
        signal: AbortSignal.timeout(170000),
      });
      const text = await r.text();
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const json = JSON.parse(text);
      // Overpass reports a timeout or memory stop in `remark` while still answering 200.
      if (json.remark) throw new Error(json.remark);
      if (!json.elements.length) throw new Error('empty result');
      return { json, url };
    } catch (e) {
      const wait = Math.min(60, 3 * 2 ** Math.floor(attempt / 2));
      console.log(`${url}: ${e.message}; retry in ${wait}s`);
      await sleep(wait * 1000);
    }
  }
  throw new Error('every Overpass server failed');
}

for (const id of regionIds(process.argv.slice(2))) {
  const box = REGIONS[id].box.join(',');
  const q = `[out:json][timeout:160][maxsize:1000000000][bbox:${box}];(${KEYS.map((k) => `nwr["${k}"];`).join('')});out meta geom;`;
  const { json, url } = await overpass(q);
  for (const e of json.elements) { delete e.user; delete e.uid; delete e.changeset; }
  const out = { region: id, box: REGIONS[id].box, server: url, fetched: new Date().toISOString(), osm_base: json.osm3s.timestamp_osm_base,
    licence: 'ODbL 1.0', attribution: '© OpenStreetMap contributors', elements: json.elements };
  const gz = gzipSync(JSON.stringify(out), { level: 9 });
  writeFileSync(`${ROOT}data/raw/${id}.osm.json.gz`, gz);
  console.log(id, json.elements.length, 'elements', (gz.length / 1e6).toFixed(2), 'MB', out.osm_base);
}
