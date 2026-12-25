import assert from 'node:assert/strict'
import test from 'node:test'
import { design,suggest } from '../lib/design.ts'
import { layers } from '../lib/layers.ts'
import { measure } from '../lib/mesh.ts'
function inspect(shape){
 const points=[]
 const m=measure('draft.obj',new TextEncoder().encode(design(shape,30,12,8)).buffer,(a,b,c)=>points.push(...a,...b,...c))
 return [m,layers(new Float32Array(points),1,.2)]
}
test('block layers have exact dimensions and no unsupported surfaces',()=>{
 const [m,l]=inspect('block')
 assert.equal(m.volume,2880)
 assert.equal(l.count,40)
 assert.equal(l.risk,0)
 assert.ok(l.lengths.every(n=>Math.abs(n-84)<.01))
})
test('spacer preserves bore across layers',()=>{
 const [m,l]=inspect('spacer')
 assert.ok(Math.abs(m.volume-8*Math.PI*(225-36))<5)
 assert.ok(Math.abs(l.lengths[12]-42*Math.PI)<.1)
 assert.throws(()=>design('spacer',20,21,5))
 assert.ok(inspect('cylinder')[0].volume>m.volume)
})
test('prompt recommendations stay local and allow no match',()=>{
 assert.deepEqual(suggest('Outdoor spacer 30 × 12 × 8 mm'),{shape:'spacer',material:'PETG',sizes:[30,12,8]})
 assert.equal(suggest('unknown').material,undefined)
})
