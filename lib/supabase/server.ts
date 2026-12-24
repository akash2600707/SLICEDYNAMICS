import { authConfig } from '@/lib/supabase/config'
import { createServerClient, type SetAllCookies } from '@supabase/ssr'
import { cookies } from 'next/headers'

export function createClient(request?: typeof fetch) {
  const { url, key } = authConfig()
  const cookieStore = cookies()
  return createServerClient(
    url, key,
    {
      global: request ? { fetch: request } : undefined,
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet: Parameters<SetAllCookies>[0]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {}
        },
      },
    }
  )
}
