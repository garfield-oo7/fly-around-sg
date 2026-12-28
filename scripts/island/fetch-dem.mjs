// Saves the GEDTM30 window for the whole island as data/raw/island/dem.json (decimetres).
// Needs `npm install` in scripts/data. node scripts/island/fetch-dem.mjs [path to geotiff module]
import { writeFileSync } from 'node:fs';
const { fromUrl } = await import(process.argv[2] ?? '../data/node_modules/geotiff/dist-module/geotiff.js');
const URL_ = 'https://s3.opengeohub.org/global/edtm/gedtm_rf_m_30m_s_20060101_20151231_go_epsg.4326.3855_v20250611.tif';
const [s, w, n, e] = [1.125, 103.55, 1.50, 104.13];
for (let t = 0; ; t++) try {
  const img = await (await fromUrl(URL_)).getImage();
  const [ox, oy] = img.getOrigin(), [rx, ry] = img.getResolution();
  const x0 = Math.floor((w - ox) / rx), x1 = Math.ceil((e - ox) / rx), y0 = Math.floor((n - oy) / ry), y1 = Math.ceil((s - oy) / ry);
  const [d] = await img.readRasters({ window: [x0, y0, x1, y1] });
  const nodata = img.getGDALNoData();
  writeFileSync(new URL('../../data/raw/island/dem.json', import.meta.url), JSON.stringify({ source: URL_, fetched: new Date().toISOString(), lon0: ox + (x0 + .5) * rx, lat0: oy + (y0 + .5) * ry, dlon: rx, dlat: ry, nx: x1 - x0, ny: y1 - y0,
    dm: Array.from(d, (v) => (v === nodata || !Number.isFinite(v) || Math.abs(v) > 90000 ? null : v)) }));
  console.log(x1 - x0, y1 - y0); break;
} catch (err) { if (t > 5) throw err; await new Promise((r) => setTimeout(r, 1000 * 2 ** t)); }
