import { createClient } from '@/lib/supabase/server'

export async function POST(request: Request) {
  const supabase = createClient()
  await supabase.auth.signOut()
  return Response.redirect(new URL('/', request.url), 303)
}
