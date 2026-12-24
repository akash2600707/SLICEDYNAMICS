// Run with node --test tests/estimate.test.mjs on Node 24.
import test from 'node:test'
import assert from 'node:assert/strict'
import { measure } from '../lib/mesh.ts'
import { calculateEstimate } from '../lib/utils.ts'

const cube = `v 0 0 0
v 10 0 0
v 10 10 0
v 0 10 0
v 0 0 10
v 10 0 10
v 10 10 10
v 0 10 10
f 1 4 3 2
f 5 6 7 8
f 1 2 6 5
f 2 3 7 6
f 3 4 8 7
f 4 1 5 8`
const read = text => measure('model.obj', new TextEncoder().encode(text).buffer)

test('closed cube dimensions and volume are independent of translation', () => {
  const shifted = cube.replace(/^v (\d+)/gm, (_, x) => 'v ' + (Number(x) + 75))
  for (const mesh of [cube, shifted]) {
    assert.equal(read(mesh).volume, 1000)
    assert.deepEqual(read(mesh).dimensions, [10, 10, 10])
  }
})

test('rejects open, reversed-face and invalid meshes', () => {
  assert.throws(() => read(cube.slice(0, cube.lastIndexOf('f'))))
  assert.throws(() => read(cube.replace('1 4 3 2', '2 3 4 1')))
  assert.throws(() => read('invalid'))
})

test('STEP does not invent a volume', () => {
  const bytes = new TextEncoder().encode('ISO-10303-21;DATA;#1=EXAMPLE();ENDSEC;END-ISO-10303-21;')
  assert.equal(measure('part.step', bytes.buffer).volume, undefined)
})

test('material usage scales with volume, infill and finish, with one setup fee', () => {
  const price = changes => calculateEstimate({
    material: 'PLA', finish: 'STANDARD', quantity: 1, infill: 100, volumeCm3: 25, ...changes,
  })
  assert.equal(price({}), 200)
  assert.equal(price({ quantity: 2 }), 350)
  assert.equal(price({ volumeCm3: 50 }), 350)
  assert.equal(price({ infill: 20 }), 104)
  assert.equal(price({ finish: 'POLISHED' }), 350)
  assert.equal(price({ material: 'RESIN', infill: 20 }), 350)
})
