import { createClient } from '@/lib/supabase/server'
import { isAdmin } from '@/lib/portal'
import { listOrders } from '@/lib/orders'
import { usage } from '@/lib/usage'

export const dynamic = 'force-dynamic'
export async function GET(req: Request) {
  const {
    data: { user },
  } = await createClient().auth.getUser()
  if (!user) return new Response(null, { status: 401 })
  const admin = isAdmin(user)
  const dashboard = new URL(req.url).searchParams.has('orders')
  const orders = dashboard ? await listOrders(user).catch(() => null) : null
  const stats = dashboard && admin ? await usage().catch(() => null) : null
  return Response.json(
    { admin, email: user.email, orders, stats },
    { headers: { 'Cache-Control': 'private, no-store' } },
  )
}
