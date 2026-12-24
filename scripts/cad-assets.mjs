import { mkdirSync, copyFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const source = dirname(createRequire(import.meta.url).resolve('occt-import-js'))
const publicDir = 'public/cad'
mkdirSync(publicDir, { recursive: true })
for (const file of ['occt-import-js.js', 'occt-import-js.wasm', 'license.occt-import-js.txt', 'license.occt.txt']) {
  copyFileSync(join(source, file), join(publicDir, file))
}
