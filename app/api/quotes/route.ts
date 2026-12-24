import { OrderStatus } from '@prisma/client'
import { z } from 'zod'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { isAdmin, transitions } from '@/lib/portal'

const update = z.object({
  id: z.string().min(1),
  from: z.nativeEnum(OrderStatus),
  to: z.nativeEnum(OrderStatus),
  price: z.number().positive().max(1000000000).multipleOf(0.01).optional(),
})
const failure = (error: string, status: number) => NextResponse.json({ error }, { status })

export async function PATCH(req: NextRequest) {
  const { data: { user } } = await createClient().auth.getUser()
  if (!user) return failure('Sign in again.', 401)
  if (!isAdmin(user)) return failure('Admin access required.', 403)
  const data = update.safeParse(await req.json().catch(() => null))
  if (!data.success) return failure('Check the status and price.', 400)
  const { id, from, to, price } = data.data
  if (!transitions[from].includes(to) || (to === 'QUOTE_SENT') !== (price !== undefined))
    return failure('Invalid order update.', 400)

  try {
    const saved = await prisma.$transaction(async tx => {
      const result = await tx.order.updateMany({
        where: { id, status: from, ...(to === 'PAID' && {
          quote: { is: { status: 'CONFIRMED', confirmedPrice: { gt: 0 } } },
        }) },
        data: { status: to },
      })
      if (!result.count) return false
      if (price !== undefined) {
        const quote = { confirmedPrice: price, confirmedBy: user.id, confirmedAt: new Date(), status: 'CONFIRMED' as const }
        await tx.quote.upsert({
          where: { orderId: id }, update: quote,
          // The existing schema requires a number even for manual-only quotes.
          create: { orderId: id, estimatedPrice: 0, ...quote },
        })
      }
      if (to === 'PAID') await tx.quote.update({
        where: { orderId: id }, data: { status: 'PAID', paidAt: new Date() },
      })
      return true
    })
    return saved ? NextResponse.json({ status: to }) : failure('Order changed. Refresh the queue.', 409)
  } catch {
    return failure('Could not update this order. Refresh and try again.', 503)
  }
}
