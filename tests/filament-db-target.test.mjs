import test from 'node:test'
import assert from 'node:assert/strict'
import { isFilamentProductionTarget as valid } from '../lib/filament-db-target.ts'

const app = 'https://a.slicedynamics.com/api/filament'
const ref = 'tjccfrodijlpfjehzvkk'
const pool = 'aws-0-ap-south-1.pooler.supabase.com'
const goodDirect = `postgresql://postgres:dummy@db.${ref}.supabase.co:5432/postgres?sslmode=require`
const goodPool = `postgres://postgres.${ref}:dummy@${pool}:6543/postgres?pgbouncer=true&connection_limit=1&sslmode=require`
const cases = [
  ['direct target', app, goodDirect, true],
  ['shared transaction pooler', app, goodPool, true],
  ['shared session pooler with custom role', app, `postgresql://app_role.${ref}:dummy@${pool}:5432/postgres`, true],
  ['wrong Supabase direct project', app, 'postgres://postgres:dummy@db.wrong-project.supabase.co:5432/postgres', false],
  ['wrong Supabase pooler project', app, `postgres://postgres.wrong-project:dummy@${pool}:6543/postgres`, false],
  ['lookalike ref', app, `postgres://postgres.${ref}-other:dummy@${pool}:6543/postgres`, false],
  ['lookalike pooler host', app, `postgres://postgres.${ref}:dummy@${pool}.evil.invalid:6543/postgres`, false],
  ['lookalike direct host', app, `postgres://postgres:dummy@db.${ref}.supabase.co.evil.invalid:5432/postgres`, false],
  ['preview host', 'https://feature-filament-demand-pilot.a.slicedynamics.com/api/filament', goodPool, false],
  ['workers.dev host', 'https://slicedynamics.akashramesh2607.workers.dev/api/filament', goodPool, false],
  ['non-https request', 'http://a.slicedynamics.com/api/filament', goodPool, false],
  ['host lookalike', 'https://a.slicedynamics.com.evil.invalid/api/filament', goodPool, false],
  ['database host override', app, goodDirect + '&host=db.wrong-project.supabase.co', false],
  ['database user override', app, goodPool + '&user=postgres.wrong-project', false],
  ['encoded query key override', app, goodPool + '&%75ser=postgres.wrong-project', false],
  ['duplicate connection option', app, goodDirect + '&sslmode=disable', false],
  ['wrong protocol', app, goodDirect.replace('postgresql:', 'https:'), false],
  ['missing URL', app, undefined, false],
  ['malformed URL', app, 'not a url', false],
  ['wrong DB name', app, goodDirect.replace('/postgres?', '/different?'), false],
  ['wrong port', app, goodDirect.replace(':5432/', ':9876/'), false],
  ['bare shared pooler domain', app, `postgres://postgres.${ref}:dummy@pooler.supabase.com:6543/postgres`, false],
  ['missing pooler ref', app, `postgres://postgres:dummy@${pool}:6543/postgres`, false]
]

for (const [name, request, db, expected] of cases) {
  test(name, () => assert.equal(valid(request, db), expected))
}
