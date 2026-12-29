import { createClient } from '@/lib/supabase/server'
import { online } from '@/lib/payments'
import { purchase, reconcile } from '@/lib/store'
import { versions } from '@/lib/studio'
import { prisma } from '@/lib/prisma'
import { isAdmin } from '@/lib/portal'
import { z } from 'zod'
export async function POST(req: Request) {
  const {
    data: { user },
  } = await createClient().auth.getUser()
  if (!user || isAdmin(user)) return new Response(null, { status: 403 })
  const body = z
    .union([
      z.object({ design: z.string().uuid().nullable() }).strict(),
      z.object({ check: z.string().uuid() }).strict(),
    ])
    .safeParse(await req.json().catch(() => null))
  if (!body.success || !online()) return new Response(null, { status: 400 })
  try {
    if ('check' in body.data) {
      const [s] = await prisma.$queryRaw<
        { state: string }[]
      >`SELECT state FROM slice_private.sales WHERE id=${body.data.check} AND owner=${user.id}`
      if (!s) return new Response(null, { status: 404 })
      return Response.json(
        s.state === 'paid' ? { paid: true } : ((await reconcile(body.data.check)) ?? { paid: false }),
      )
    }
    const design = body.data.design
    if (design && !(await versions(user.id)).some((v) => v.id === design && !v.unlocked))
      return new Response(null, { status: 403 })
    const result = await purchase(user.id, design)
    return result ? Response.json(result) : new Response(null, { status: 409 })
  } catch {
    return new Response(null, { status: 502 })
  }
}
