import {mkdtemp, rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {rolldown} from 'rolldown'

// Use the same extensionless TypeScript imports as the game.
const dir = await mkdtemp(join(tmpdir(), 'fly-around-sg-'))
try {
  for (const test of ['terrain', 'bridge-ends', 'footbridges', 'coast', 'connection']) {
    const file = join(dir, test + '.mjs')
    const bundle = await rolldown({input: 'scripts/check/' + test + '.ts', platform: 'node'})
    try {
      await bundle.write({file, format: 'es'})
    } finally {
      await bundle.close()
    }
    await import(pathToFileURL(file).href)
  }
} finally {
  await rm(dir, {recursive: true, force: true})
}
