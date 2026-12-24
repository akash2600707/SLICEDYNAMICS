import test from 'node:test'
import assert from 'node:assert/strict'
import { approved, readQuotes, printerFit } from '../lib/revisions.ts'

test('price and latest decision both gate payment', () => {
  const old = { price: 450, decision: 'approved' }
  assert.equal(approved([old],450),true)
  assert.equal(approved([old],550),false)
  assert.equal(approved([old,{...old,decision:'pending'}],450),false)
  assert.equal(approved([old,{...old,decision:'changes'}],450),false)
  assert.deepEqual(readQuotes('internal').revisions,[])
})
test('Neptune bed and height check',()=>{
  assert.match(printerFit([320,320,385]),/Within/)
  assert.match(printerFit([360,310,300]),/Rotate/)
  assert.match(printerFit([390,310,300]),/Oversize/)
})
