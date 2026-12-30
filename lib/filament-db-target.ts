// This check gates only the filament pilot. It never logs or returns the DB URL.
// Supabase direct and shared pooler URL formats:
// https://supabase.com/docs/guides/database/connecting-to-postgres
const EXPECTED_PROJECT = 'tjccfrodijlpfjehzvkk'
const PRODUCTION_ORIGIN = 'https://a.slicedynamics.com'
const SAFE_QUERY_KEYS = new Set([
  'sslmode', 'ssl', 'sslaccept', 'sslrootcert', 'sslcert', 'sslkey',
  'pgbouncer', 'connection_limit', 'connect_timeout', 'pool_timeout',
  'application_name', 'statement_timeout'
])

export function isFilamentProductionTarget(requestUrl: string, databaseUrl?: string): boolean {
  try {
    if (new URL(requestUrl).origin !== PRODUCTION_ORIGIN || !databaseUrl) return false
    // Avoid parser differentials and options that could redirect connection settings.
    if (databaseUrl !== databaseUrl.trim() || /[\u0000-\u0020\u007f\\]/.test(databaseUrl)) return false
    const db = new URL(databaseUrl)
    if (!['postgres:', 'postgresql:'].includes(db.protocol) || db.hash ||
        !db.username || !db.password || db.pathname !== '/postgres' ||
        (db.port && !['5432', '6543'].includes(db.port))) return false
    let validQuery = true
    db.searchParams.forEach((_value, key) => {
      if (!SAFE_QUERY_KEYS.has(key) || db.searchParams.getAll(key).length !== 1) validQuery = false
    })
    if (!validQuery) return false
    const host = db.hostname.toLowerCase()
    const user = decodeURIComponent(db.username)
    if (host === `db.${EXPECTED_PROJECT}.supabase.co`) return true
    if (!/^[a-z0-9-]+\.pooler\.supabase\.com$/.test(host)) return false
    return user.endsWith(`.${EXPECTED_PROJECT}`) && user.length > EXPECTED_PROJECT.length + 1
  } catch {
    return false
  }
}

export function isFilamentAuthTarget(supabaseUrl?: string): boolean {
  // Staff authorization must come from the same Supabase project as enquiry storage.
  try {
    if (!supabaseUrl || /[\u0000-\u0020\u007f\\?#]/.test(supabaseUrl)) return false
    const url = new URL(supabaseUrl)
    return url.origin === `https://${EXPECTED_PROJECT}.supabase.co` &&
      !url.username && !url.password && !url.search && !url.hash &&
      /^\/(?:auth\/v1\/?|rest\/v1\/?)?$/.test(url.pathname)
  } catch {
    return false
  }
}
