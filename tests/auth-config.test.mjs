import test from 'node:test'
import assert from 'node:assert/strict'
import { authConfig } from '../lib/supabase/config.ts'
import { transportCode } from '../lib/supabase/diagnostics.ts'

const env = process.env
delete env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
test('normalizes quoted API settings and accepts publishable keys', () => {
  env.NEXT_PUBLIC_SUPABASE_URL = ' "https://project.supabase.co/rest/v1/" '
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY = ' "test" '
  assert.deepEqual(authConfig(), { url: 'https://project.supabase.co', key: 'test' })
  env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_example'
  assert.equal(authConfig().key, 'sb_publishable_example')
  delete env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
})

test('rejects project mismatch, expired and private keys', () => {
  env.NEXT_PUBLIC_SUPABASE_URL = 'https://project.supabase.co'
  const jwt = claims => 'eyJ.' + Buffer.from(JSON.stringify(claims)).toString('base64url') + '.test'
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY = jwt({ role: 'anon', ref: 'wrong' })
  assert.throws(authConfig, /PROJECT_MISMATCH/)
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY = jwt({ role: 'anon', exp: 1 })
  assert.throws(authConfig, /KEY_EXPIRED/)
  env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'sb_secret_example'
  assert.throws(authConfig, /PRIVATE_KEY/)
})

test('classifies network errors without reflecting upstream details', () => {
  const failure = code => transportCode(new Error('private', { cause: { code } }))
  assert.equal(failure('ENOTFOUND'), 'DNS')
  assert.equal(failure('ECONNRESET'), 'CONNECTION')
  assert.equal(failure('UND_ERR_CONNECT_TIMEOUT'), 'TIMEOUT')
  assert.equal(failure('private'), 'NETWORK')
})
