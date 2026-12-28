// The game streams several source layers in one request. This offline exporter
// separates them without changing the compressed tiles used in play.
import assert from 'node:assert/strict'
import {mkdirSync, readFileSync, readdirSync, writeFileSync, copyFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync, gzipSync} from 'node:zlib'

const root = 'public/island'
const index = JSON.parse(readFileSync(join(root, 'index.json')))
const hdb = new Set(JSON.parse(readFileSync('data/hdb-labels.json')))
const streets = new Set('kerb lane lane2 rail guard wall foot cross arrow arrow2 lamp lamp2 bus bollard link over'.split(' '))
const map = new Set('v i j land a via track'.split(' '))
const trees = new Set(['t', 'tt', 't0'])
const folder = process.argv[2] === '--check' ? null : 'tmp/map-layers'
const names = ['map', 'streets', 'vegetation', 'housing', 'derived']
if (folder) {
  for (const name of names) mkdirSync(join(folder, name), {recursive: true})
  copyFileSync('DATA_LICENSES.md', join(folder, 'DATA_LICENSES.md'))
  copyFileSync(join(root, 'index.json'), join(folder, 'index.json'))
}

let floors = 0, labels = 0, buildings = 0
const seen = new Set()
function split(tile) {
  const parts = {map: {}, streets: {}, vegetation: {}, housing: {}, derived: {}}
  for (const [key, value] of Object.entries(tile)) {
    if (map.has(key)) parts.map[key] = value
    else if (streets.has(key)) parts.streets[key] = value
    else if (trees.has(key)) parts.vegetation[key] = value
    else if (key === 'rd') parts.derived.rd = value
    else if (key === 'b') {
      const styles = [], blocks = []
      parts.map.b = value.map(({f, ...b}, slot) => {
        buildings++
        if (f !== undefined) styles.push([slot, f])
        const fields = {}
        if (b.s === 'd') {
          for (const k of ['s', 'h', 'l']) {
            if (k in b) fields[k] = b[k]
            delete b[k]
          }
          floors++
        }
        if (hdb.has(b.id)) {
          assert(b.no !== undefined, 'HDB label missing on ' + b.id)
          fields.no = b.no
          delete b.no
          seen.add(b.id)
          labels++
        }
        if (Object.keys(fields).length) blocks.push([slot, fields])
        return b
      })
      if (styles.length) parts.derived.facades = styles
      if (blocks.length) parts.housing.blocks = blocks
    } else if (key === 'r') {
      const covered = []
      parts.map.r = value.map(({in: inside, ...r}, slot) => {
        if (inside !== undefined) covered.push([slot, inside])
        return r
      })
      if (covered.length) parts.derived.covered = covered
    } else throw Error('Unknown tile field ' + key + '. Assign the source before exporting.')
  }
  return parts
}

function combine({map, streets, vegetation, housing, derived}) {
  const tile = {...map, ...streets, ...vegetation}
  for (const [k, block] of housing.blocks ?? []) Object.assign(tile.b[k], block)
  for (const [k, f] of derived.facades ?? []) tile.b[k].f = f
  for (const [k, inside] of derived.covered ?? []) tile.r[k].in = inside
  if (derived.rd !== undefined) tile.rd = derived.rd
  return tile
}

const files = new Set(readdirSync(join(root, 't')).filter(f => f.endsWith('.gz')))
for (const [i, j] of index.tiles) {
  assert(Number.isSafeInteger(i) && Number.isSafeInteger(j))
  const file = i + '_' + j + '.gz'
  assert(files.delete(file), 'Missing or duplicate tile ' + file)
  const tile = JSON.parse(gunzipSync(readFileSync(join(root, 't', file))))
  assert(tile.i === i && tile.j === j, 'Wrong origin in ' + file)
  const parts = split(tile)
  if (folder) for (const name of names) {
    const out = join(folder, name, file)
    writeFileSync(out, gzipSync(JSON.stringify({i, j, ...parts[name]})))
    const {i: x, j: z, ...body} = JSON.parse(gunzipSync(readFileSync(out)))
    assert(x === i && z === j)
    parts[name] = name === 'map' ? {i, j, ...body} : body
  }
  assert.deepEqual(combine(parts), tile, 'Layer round trip failed for ' + file)
}
assert.equal(files.size, 0, 'Unindexed tiles')
assert.deepEqual(seen, hdb, 'The HDB label index needs regenerating')
console.log('Verified map layers', {tiles: index.tiles.length, buildings, hdbLabels: labels, hdbStoreys: floors})
if (folder) console.log('Wrote the five layers to ' + folder)
