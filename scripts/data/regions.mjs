// The three map regions. box = [south, west, north, east], origin = [lat, lon].
export const REGIONS = {
  downtown: { box: [1.277, 103.8455, 1.2935, 103.87], origin: [1.285, 103.856] },
  south: { box: [1.24, 103.793, 1.274, 103.835], origin: [1.258, 103.816] },
  eastcoast: { box: [1.297, 103.905, 1.313, 103.952], origin: [1.304, 103.928] },
};

// WGS84 metres per degree at a latitude.
export function metresPerDegree(lat) {
  const p = (lat * Math.PI) / 180;
  return {
    lat: 111132.92 - 559.82 * Math.cos(2 * p) + 1.175 * Math.cos(4 * p) - 0.0023 * Math.cos(6 * p),
    lon: 111412.84 * Math.cos(p) - 93.5 * Math.cos(3 * p) + 0.118 * Math.cos(5 * p),
  };
}

// lat/lon <-> metres. x = east, z = south.
export function projector([lat0, lon0]) {
  const m = metresPerDegree(lat0);
  return {
    to: (lat, lon) => [(lon - lon0) * m.lon, -(lat - lat0) * m.lat],
    from: (x, z) => [lat0 - z / m.lat, lon0 + x / m.lon],
  };
}

export function regionIds(argv) {
  const ids = argv.length ? argv : Object.keys(REGIONS);
  for (const id of ids) if (!REGIONS[id]) throw new Error(`unknown region ${id}`);
  return ids;
}

export const ROOT = new URL('../../', import.meta.url).pathname;
