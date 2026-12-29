import { notifyClient } from '@/lib/order-email'
import { readQuotes, approved } from '@/lib/revisions'
import { OrderStatus } from '@prisma/client'
import { z } from 'zod'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { isAdmin, transitions } from '@/lib/portal'

const update = z.object({
  reviewed: z.boolean().optional(),
  message: z.string().trim().max(1000).default(''),
  version: z.string().datetime(),
  id: z.string().min(1),
  from: z.nativeEnum(OrderStatus),
  to: z.nativeEnum(OrderStatus),
  price: z.number().positive().max(1000000000).multipleOf(0.01).optional(),
})
const failure = (error: string, status: number) => NextResponse.json({ error }, { status })

export async function PATCH(req: NextRequest) {
  const { data: { user } } = await createClient().auth.getUser()
  if (!user) return failure('Sign in again.', 401)
  const input = await req.json().catch(() => null)
  if (!isAdmin(user)) {
    const parsed = update.pick({ id: true, version: true, message: true }).extend({
      decision: z.enum(['approved','changes']),
    }).safeParse(input)
    if (!parsed.success) return failure('Client response required.', 403)
    const { id, version, decision, message } = parsed.data
    if (decision === 'changes' && !message) return failure('Describe your requested changes.', 400)
    try {
      const saved = await prisma.$transaction(async tx => {
        const order = await tx.order.findFirst({
          where: { id, userId: user.id, updatedAt: new Date(version), status: 'QUOTE_SENT' },
          include: { quote: true },
        })
        if (!order?.quote?.confirmedPrice) return false
        const record = readQuotes(order.quote.adminNotes)
        const last = record.revisions.at(-1)
        if (!last || last.decision !== 'pending' || last.price !== order.quote.confirmedPrice) return false
        const result = await tx.order.updateMany({
          where: { id, updatedAt: order.updatedAt, status: 'QUOTE_SENT' },
          data: { status: decision === 'changes' ? 'UNDER_REVIEW' : 'QUOTE_SENT' },
        })
        if (!result.count) return false
        Object.assign(last, { decision, feedback: message, responded: new Date().toISOString() })
        await tx.quote.update({ where: { orderId: id }, data: { adminNotes: JSON.stringify(record) } })
        return true
      })
      return saved ? NextResponse.json({ decision, email: decision === 'approved' ? await notifyClient(id) : undefined }) : failure('Quote changed. Refresh the page.', 409)
    } catch { return failure('Unable to save your decision.', 503) }
  }
  const data = update.safeParse(input)
  if (!data.success) return failure('Check the status and price.', 400)
  const { id, from, to, price } = data.data
  if (!(from === 'QUOTE_SENT' && to === 'QUOTE_SENT') && !transitions[from].includes(to) || (to === 'QUOTE_SENT') !== (price !== undefined))
    return failure('Invalid order update.', 400)

  try {
    const saved = await prisma.$transaction(async tx => {
      if (to === 'PRINTING') {
        const [machine] = await tx.$queryRaw<{mode:string}[]>`SELECT settings->>'mode' AS mode FROM slice_private.workshop WHERE id=1 FOR UPDATE`
        if (!machine || (machine.mode && machine.mode !== 'Available') || await tx.order.count({where:{status:'PRINTING'}})) return 'busy'
      }
      const current = await tx.quote.findUnique({ where: { orderId: id } })
      const record = readQuotes(current?.adminNotes ?? null)
      if (from === 'QUOTE_SENT' && record.paymentRef) return false
      if (to === 'PAID' && !approved(record.revisions, current?.confirmedPrice ?? null)) return false
      const result = await tx.order.updateMany({
        where: { id, updatedAt: new Date(data.data.version), status: from, ...(to === 'PAID' && {
          quote: { is: { status: 'CONFIRMED', confirmedPrice: { gt: 0 } } },
        }) },
        data: { status: to },
      })
      if (!result.count) return false
      if (price !== undefined) {
        const [studio]=await tx.$queryRaw<{design:string}[]>`SELECT design FROM slice_private.prints WHERE job=${id}`
        if(studio){
          if(!data.data.reviewed)throw Error('Engineering review required')
          await tx.$executeRaw`UPDATE slice_private.prints SET reviewed_by=${user.id},reviewed_at=now() WHERE job=${id}`
        }
        record.revisions.push({ price, issued: new Date().toISOString(), message: data.data.message, decision: 'pending', feedback: '' })
        const quote = { adminNotes: JSON.stringify(record), confirmedPrice: price, confirmedBy: user.id, confirmedAt: new Date(), status: 'CONFIRMED' as const }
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
    if (saved === 'busy') return failure('Printer busy or unavailable. Check the workshop.',409)
    return saved ? NextResponse.json({ status: to, email: to === 'QUOTE_SENT' || to === 'PAID' ? await notifyClient(id) : undefined }) : failure('Order changed. Refresh the queue.', 409)
  } catch (error) {
    if(error instanceof Error && error.message==='Engineering review required')return failure('Engineering review required.',409)
    return failure('Could not update this order. Refresh and try again.', 503)
  }
}
