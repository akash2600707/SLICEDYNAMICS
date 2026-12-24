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

test('aligns reversed faces even if the first face is reversed', () => {
  for (const model of [cube.replace('1 4 3 2', '2 3 4 1'), cube.replace('5 6 7 8', '8 7 6 5')]) {
    assert.equal(read(model).volume, 1000)
    assert.match(read(model).notice, /aligned/)
  }
})

test('requires manual volume for open and non-manifold meshes', () => {
  const open = read(cube.slice(0, cube.lastIndexOf('f')))
  assert.equal(open.volume, undefined)
  assert.match(open.notice, /4 open edges/)
  const duplicate = read(cube + '\nf 1 4 3 2')
  assert.equal(duplicate.volume, undefined)
  assert.match(duplicate.notice, /share an edge/)
})

test('rejects invalid files', () => {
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

test('binary and text STL tolerate a reversed triangle and trailing newline', () => {
  const points = [[0,0,0], [3,0,0], [0,2,0], [0,0,1]]
  const faces = [[0,2,1], [0,1,3], [0,3,2], [3,2,1]]
  const binary = new ArrayBuffer(84 + 50 * faces.length + 1)
  const view = new DataView(binary)
  view.setUint32(80, faces.length, true)
  view.setUint8(binary.byteLength - 1, 10)
  const lines = ['solid tetrahedron']
  faces.forEach((face, f) => {
    lines.push('facet normal 0 0 0', 'outer loop')
    face.forEach((index, v) => {
      lines.push('vertex ' + points[index].join(' '))
      points[index].forEach((n, i) => view.setFloat32(96 + f*50 + v*12 + i*4, n, true))
    })
    lines.push('endloop', 'endfacet')
  })
  lines.push('endsolid tetrahedron')
  for (const file of [binary, new TextEncoder().encode(lines.join('\r')).buffer]) {
    const measured = measure('tetra.STL', file)
    assert.equal(measured.volume, 1)
    assert.match(measured.notice, /aligned/)
  }
})

test('CAD triangle buffer gives the same dimensions and volume as a unit tetrahedron', () => {
  const vertices = new Float32Array([
    0,0,0, 0,2,0, 3,0,0,
    0,0,0, 3,0,0, 0,0,1,
    0,0,0, 0,0,1, 0,2,0,
    3,0,0, 0,2,0, 0,0,1,
  ])
  const model = measure('part.step', new ArrayBuffer(0), undefined, vertices)
  assert.equal(model.volume, 1)
  assert.deepEqual(model.dimensions, [3,2,1])
})

test('viewer receives the same triangles as the estimator', () => {
  const preview = []
  const model = measure('part.obj', new TextEncoder().encode(cube).buffer, (...face) => preview.push(...face.flat()))
  assert.equal(preview.length, 12*9)
  assert.equal(measure('part.stp', new ArrayBuffer(0), undefined, new Float32Array(preview)).volume, model.volume)
})
