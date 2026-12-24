// Keep the underlying transport failure before the SDK replaces it with status 0.
// Only report fixed codes, never request headers, bodies, URLs or credentials.
export function transportCode(error: unknown) {
  const cause = error instanceof Error ? error.cause : null
  const code = cause && typeof cause === 'object' && 'code' in cause ? cause.code : ''
  switch (code) {
    case 'ENOTFOUND': case 'EAI_AGAIN': return 'DNS'
    case 'ETIMEDOUT': case 'UND_ERR_CONNECT_TIMEOUT': return 'TIMEOUT'
    case 'ECONNREFUSED': case 'ECONNRESET': return 'CONNECTION'
    case 'CERT_HAS_EXPIRED': case 'UNABLE_TO_VERIFY_LEAF_SIGNATURE': return 'TLS'
    default: return error instanceof Error && error.name === 'TimeoutError' ? 'TIMEOUT' : 'NETWORK'
  }
}

export function authFailure(code: string) {
  console.error('Supabase auth unavailable', code)
  return { error: `Account service unavailable (${code}). Please contact support with this code.` }
}
