import test from 'node:test'
import assert from 'node:assert/strict'
import { isAdmin, transitions, stage } from '../lib/portal.ts'

test('only a trusted admin role grants staff permissions', () => {
  assert.equal(isAdmin({ user_metadata: { role: 'ADMIN' } }), false)
  assert.equal(isAdmin({ app_metadata: { role: 'CUSTOMER' } }), false)
  assert.equal(isAdmin({ app_metadata: { role: 'ADMIN' } }), true)
})

test('every path to production requires a quote and recorded payment', () => {
  const incoming = status => Object.keys(transitions).filter(key => transitions[key].includes(status))
  assert.deepEqual(incoming('PRINTING'), ['PAID'])
  assert.deepEqual(incoming('PAID'), ['QUOTE_SENT'])
  assert.deepEqual(transitions.DELIVERED, [])
  assert.deepEqual(transitions.CANCELLED, [])
  assert.equal(stage('QC'), 'Production')
  assert.equal(stage('UNDER_REVIEW'), 'Review')
})
