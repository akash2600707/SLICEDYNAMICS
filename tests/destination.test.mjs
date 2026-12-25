import {destination} from '../lib/destination.ts'
import test from 'node:test'
import assert from 'node:assert/strict'

test('sign-in and registration preserve the requested workflow',()=>{
  assert.equal(destination('studio'),'/new-order?studio=1')
  assert.equal(destination('order'),'/new-order')
  assert.equal(destination('partners'),'/dashboard#partners')
})
test('return targets cannot navigate outside the client portal',()=>{
  for(const next of [undefined,null,'/admin','//example.org','https://example.org','constructor',['order']])
    assert.equal(destination(next),'/dashboard')
})
