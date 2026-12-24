import test from 'node:test'
import assert from 'node:assert/strict'
import { sliced, batchCost, workshop } from '../lib/workshop.ts'
test('slicer reads time and filament without executing commands',()=>{
  assert.deepEqual(sliced('; filament used [g] = 65.25\n; estimated printing time (normal mode) = 1h 2m 5s'),{minutes:63,grams:65.25})
  assert.deepEqual(sliced('G28\n;TIME:3700'),{grams:0,minutes:62})
})
test('batch rates include margin and block missing configuration',()=>{
  const shop = workshop.parse({mode:'Available',rate:30,setup:20,margin:20,stock:[{material:'PLA',color:'Blue',kg:1000,grams:250}]})
  assert.equal(batchCost(shop,0,100,60),188)
  assert.equal(batchCost(shop,0,0,60),null)
  assert.equal(workshop.safeParse({...shop,margin:100}).success,false)
})
