# Working with the Singapore map

The repository contains a playable snapshot. A normal build needs the files in [public/island](../public/island), [data](../data) and [src](../src) and runs entirely from those inputs after `npm ci`. For reuse, read the [source and licence inventory](../DATA_LICENSES.md). The compiled tiles include several independent sources with distinct terms.

## Find a location

The main origin is 1.285° N, 103.856° E. In the game, x increases east, z increases south and y increases upward. Distances in the world are metres. The projection and its inverse are in [common.py](../scripts/island/common.py).

Tiles are 512 metres across. For world coordinates `x` and `z`, take `i = Math.floor(x / 512)` and `j = Math.floor(z / 512)`. Use floor even for negative coordinates. The tile’s northwest corner is `(512i, 512j)`. Merlion Park at `x = -241.5, z = 88` lies in `-1_0`.

The [island index](../public/island/index.json) lists the available tiles. Each row starts with `i, j` followed by summary information described by `columns`. Read a tile from the repository root with Node.js.

```sh
node --input-type=module <<'JS'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'

const file = 'public/island/t/-1_0.gz'
const tile = JSON.parse(gunzipSync(readFileSync(file)))
console.log(tile.i, tile.j, tile.b?.length, tile.r?.length)
console.log(tile.r?.find(road => road.n))
JS
```

## Decode a tile

The compact fields are defined in [format.ts](../src/island/format.ts). Empty layers are omitted. Most positions use whole **decimetres** relative to the northwest corner. Divide by ten before adding the tile origin. A footprint can overhang a tile. Keep all its points, including those outside 0–5120.

| Key | Meaning |
| --- | --- |
| `v`, `i`, `j` | Format version and integer tile coordinates |
| `land` | Dry land mask. Zero means water, one means land, otherwise it contains polygons |
| `b` | Buildings. `p` is an outer ring and `H` contains holes. `h` and `m` are height and minimum height in metres. `s` records the height source. `po` marks an outline rendered by parts and `pr` links a part to its parent |
| `a` | Areas, including parks and water. Water surface `y` is in decimetres above sea level |
| `r`, `rd` | Road or path centrelines and asphalt polygons. Road width `w` is in metres. Deck samples `y` follow the positions in `p` and use decimetres above sea level |
| `via`, `track` | Elevated and at-grade railway lines |
| `kerb`, `lane`, `arrow`, `lamp`, `rail`, `guard`, `wall`, `foot`, `cross`, `bus`, `bollard` | Surveyed street features. `lane2`, `arrow2` and `lamp2` are elevated features |
| `link`, `over` | Covered links and overhead pedestrian crossings |
| `t` | Groups of five values for x, z, height, crown radius and species. The first four use decimetres. `t0` is the starting array offset of procedural trees, and `tt` is their count |

When a feature crosses a boundary, check both neighbours and any shared corners. A road under a bridge can share the same plan coordinates and have a different floor. The runtime also applies local corrections and hand-built replacements, so a visible gap needs verification in the game.

## Inspect separate layers

Run `npm run map:layers`. The [exporter](../scripts/map-layers.mjs) reads the existing tiles, writes five gzip JSON files per tile under `tmp/map-layers/`, then reads them back and checks each combined record against the original. It leaves the playable files alone. Each file has its own `i` and `j`. Each layer uses the same file name, for example `map/-1_0.gz` and `streets/-1_0.gz`.

- `map` supplies the base geometry, road and building arrays, and map attributes.
- `housing.blocks` contains pairs of a building array index and the HDB fields to attach to that building. `data/hdb-labels.json` records which building numbers came from HDB.
- `streets` contains the survey fields listed above.
- `vegetation` contains the tree samples and procedural planting markers.
- `derived.facades` and `derived.covered` refer to positions in the building and road arrays. `derived.rd` holds the asphalt polygons.

Keep the order of both arrays when joining the layers. The export separates source fields for inspection. Some derived features use more than one dataset. Refer to [DATA_LICENSES.md](../DATA_LICENSES.md) before redistributing them.

## What the build adds

[Vite](../vite.config.ts) packs several files for streaming. It hashes input files and generated chunks for cache versioning. A change to a texture or a map file should reach the player on the next build.

- `terrain.bin` contains gzipped, little-endian signed 16-bit heights spaced 30 metres apart. The index gives dimensions, origin and scale. [elevations.ts](../src/island/elevations.ts) encodes the same samples in `relief.gz`.
- [Tile packets](../scripts/island/packets.ts) in `t2/` combine each tile with its estate and shop names in one request. The original `t/` files remain available for tools and older clients.
- `far.bin` stores a simplified skyline. The [reader](../src/island/farFile.ts) indexes buildings in 4,096-metre squares. The [skyline builder](../scripts/island/skyline.ts) emits files that let a phone fetch only the squares it needs. The build also packs the entire skyline in `far/all.gz`.
- `signs.bin` holds survey signs and painted words. The [survey builder](../scripts/island/survey.ts) groups them with shared terrain borders and path endpoints.
- [Foundations](../scripts/island/foundations.ts) store small, finished terrain grids for distant landmarks. The streaming system replaces them when the surrounding full tile arrives.
- `working.bin` describes the port and industrial features. `zones.bin` adds industrial land-use polygons. `estate/` and `names/` hold additional local details.
- The region files in `data/areas/` supply the hand-built districts. The production build writes a smaller downtown file for the first view.

Run `npm test` after changing the data, the worker or the build pipeline. It compares the built terrain, survey records and skyline to their source files, verifies every tile and runs the bridge and terrain checks. For the live border check, run `npm run dev` and, from another terminal with Playwright Chromium installed, run `node scripts/island/rims.mjs`. Its `--write` option replaces border records. Use it only when you intend to regenerate them.

## Optional map generation

The [island scripts](../scripts/island) are tools for researchers and contributors. They depend on separately obtained inputs, including large geospatial extracts and survey rasters. Raw downloads, reference photos and intermediate caches are excluded. The supplied snapshot is what the build uses. A fresh run against today’s data will produce a different map.

- [scripts/data](../scripts/data) contains an independent Node package for regional extracts. Install its dependencies with `npm ci --prefix scripts/data` if you use it.
- [scripts/island/common.py](../scripts/island/common.py) resolves inputs in `data/raw/island/` and optionally `ISLAND_RAW`. The Python tools need geospatial packages such as NumPy, Shapely, SciPy, pyproj and pyosmium. Some stages use Unix process forking. Only load caches you created yourself.
- Start with the OSM geometry, terrain and height stages. Then build the transport network, street survey, vegetation, land and façade attributes before cutting tiles. Further stages adjust shorelines, footbridges and industrial areas. The file headers describe the inputs and outputs.
- [scripts/street](../scripts/street) contains sign and gantry processing. [scripts/assets](../scripts/assets) contains texture and lettering tools, some of which use Blender.

The public release has been tested from the processed snapshot. The optional pipeline has not been rerun from raw sources end to end.
