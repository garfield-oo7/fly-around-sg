// Saves the elevation windows each region needs to data/raw/<id>.dem.json. node scripts/data/fetch-dem.mjs [region...]
// ground: GEDTM30, a bare-earth model (buildings and trees mostly removed).
import { writeFileSync } from 'node:fs';
import { fromUrl } from 'geotiff';
import { REGIONS, regionIds, ROOT } from './regions.mjs';

const SOURCES = {
  ground: 'https://s3.opengeohub.org/global/edtm/gedtm_rf_m_30m_s_20060101_20151231_go_epsg.4326.3855_v20250611.tif',
};
const PAD = 0.0015;

// The server drops long-lived connections now and then.
async function retry(job) {
  for (let i = 0; ; i++) {
    try { return await job(); } catch (e) { if (i === 5) throw e; await new Promise((r) => setTimeout(r, 1000 * 2 ** i)); }
  }
}

const images = {};
for (const [k, url] of Object.entries(SOURCES)) images[k] = await retry(async () => (await fromUrl(url)).getImage());

for (const id of regionIds(process.argv.slice(2))) {
  const [s, w, n, e] = REGIONS[id].box;
  const out = { fetched: new Date().toISOString() };
  for (const [k, img] of Object.entries(images)) {
    const [ox, oy] = img.getOrigin(), [rx, ry] = img.getResolution();
    const x0 = Math.floor((w - PAD - ox) / rx), x1 = Math.ceil((e + PAD - ox) / rx);
    const y0 = Math.floor((n + PAD - oy) / ry), y1 = Math.ceil((s - PAD - oy) / ry);
    const [data] = await retry(() => img.readRasters({ window: [x0, y0, x1, y1] }));
    const scale = 0.1, nodata = img.getGDALNoData(); // GEDTM30 stores decimetres as integers.
    out[k] = { source: SOURCES[k], lon0: ox + (x0 + 0.5) * rx, lat0: oy + (y0 + 0.5) * ry, dlon: rx, dlat: ry, nx: x1 - x0, ny: y1 - y0,
      heights: Array.from(data, (v) => (v === nodata || !Number.isFinite(v) || Math.abs(v * scale) > 9000 ? null : Math.round(v * scale * 10) / 10)) };
    const v = out[k].heights.filter((h) => h !== null);
    console.log(id, k, out[k].nx, out[k].ny, 'min', Math.min(...v), 'max', Math.max(...v), 'empty', out[k].heights.length - v.length);
  }
  writeFileSync(`${ROOT}data/raw/${id}.dem.json`, JSON.stringify(out));
}
