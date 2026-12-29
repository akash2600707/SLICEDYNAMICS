import test from 'node:test'
import assert from 'node:assert/strict'
import { blueprint, initial, kinds, cm3 } from '../lib/blueprint.ts'
import { obj } from '../lib/solid.ts'
import { measure } from '../lib/mesh.ts'
for (const shape of kinds)
  test('watertight ' + shape, () => {
    const part = blueprint.parse({
      ...initial,
      shape,
      height: 15,
      pixels: shape === 'relief' ? Array.from({ length: 4096 }, (_, i) => i % 256) : undefined,
    })
    const model = measure('part.obj', new TextEncoder().encode(obj(part)).buffer)
    assert.ok(model.volume, model.notice)
    assert.ok(Math.abs(model.volume / 1000 / cm3(part) - 1) < 0.01)
  })
test('reject impossible dimensions and missing images', () => {
  for (const change of [
    { inset: 2 },
    { width: 10 },
    { shape: 'tray' },
    { shape: 'relief' },
    { shape: 'spacer', hole: 100 },
  ]) {
    assert.equal(blueprint.safeParse({ ...initial, ...change }).success, false)
  }
})
