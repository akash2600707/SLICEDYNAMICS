function clean(value?: string) {
  return value?.trim().replace(/^(['"])(.*)\1$/, '$2').trim() ?? ''
}

export class AuthConfigError extends Error {}

export function authConfig() {
  // Static preview pages must not sign in or register against the live project.
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('.a.slicedynamics.com'))
    throw new AuthConfigError('PREVIEW_DISABLED')
  const base = clean(process.env.NEXT_PUBLIC_SUPABASE_URL)
  const key = clean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) ||
    clean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  if (!base) throw new AuthConfigError('URL_MISSING')
  if (!key) throw new AuthConfigError('KEY_MISSING')
  if (key.startsWith('sb_secret_')) throw new AuthConfigError('PRIVATE_KEY')

  let url: URL
  try {
    url = new URL(base)
  } catch {
    throw new AuthConfigError('URL_INVALID')
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
  if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:')) ||
      url.username || url.password || url.search || url.hash ||
      !/^\/(?:auth\/v1\/?|rest\/v1\/?)?$/.test(url.pathname)) {
    throw new AuthConfigError('URL_INVALID')
  }

  // Detect accidental project/key mixups before submitting credentials.
  if (key.startsWith('eyJ')) {
    let claims
    try {
      const encoded = key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
      claims = JSON.parse(atob(encoded))
    } catch {
      throw new AuthConfigError('KEY_INVALID')
    }
    if (claims?.role !== 'anon') throw new AuthConfigError('KEY_INVALID')
    if (claims.exp && claims.exp * 1000 <= Date.now()) throw new AuthConfigError('KEY_EXPIRED')
    if (claims.ref && /^[^.]+\.supabase\.co$/.test(url.hostname) &&
        url.hostname !== claims.ref + '.supabase.co') {
      throw new AuthConfigError('PROJECT_MISMATCH')
    }
  }
  return { url: url.origin, key }
}
