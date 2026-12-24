import { authConfig } from '@/lib/supabase/config'
import { createBrowserClient } from '@supabase/ssr'

export function createClient() {
  const { url, key } = authConfig()
  return createBrowserClient(
    url, key
  )
}
