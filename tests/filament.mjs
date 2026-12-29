import test from 'node:test'
import assert from 'node:assert/strict'
import { enquirySchema } from '../lib/filament.ts'
const fixture={requestId:'f8a88d59-8788-4ed1-8bbf-ea0c4aa49e67',name:'Test buyer',organisation:'Demo workshop',email:'  BUYER@example.test ',city:'Coimbatore',material:'PLA',monthlyKg:10,colours:'Black and white',targetPrice:600,timeframe:'Exploring options',notes:'Sample test only',consent:true,website:''}
test('normalizes contact email and accepts a nonbinding bulk requirement',()=>{const r=enquirySchema.parse(fixture);assert.equal(r.email,'buyer@example.test');assert.equal(r.monthlyKg,10)})
test('allows optional price and note',()=>assert.ok(enquirySchema.safeParse({...fixture,targetPrice:null,notes:''}).success))
test('rejects invalid numbers, missing consent, unrecognized materials, and honeypot',()=>{
  for(const delta of [{monthlyKg:0},{monthlyKg:Infinity},{monthlyKg:10001},{targetPrice:-1},{consent:false},{material:'Mystery'},{website:'spam'},{email:'invalid'},{notes:'a'.repeat(801)},{requestId:'not-a-uuid'}])assert.equal(enquirySchema.safeParse({...fixture,...delta}).success,false)
})
