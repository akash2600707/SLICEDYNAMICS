import { online } from './payments'
import { readQuotes } from './revisions'
import type { User } from '@supabase/supabase-js'
import { prisma } from './prisma'
import { isAdmin } from './portal'

export async function listOrders(user: User) {
  const admin = isAdmin(user)
  const rows = await prisma.order.findMany({
    where: admin ? {} : { userId: user.id },
    select: {
      updatedAt: true, id: true, orderNumber: true, status: true, createdAt: true, quantity: true,
      material: true, color: true, finish: true, infill: true, notes: true,
      files: { select: { id: true, fileName: true, fileSize: true } },
      user: admin && { select: { email: true } },
      quote: { select: { adminNotes: true, confirmedPrice: true, estimatedPrice: true, currency: true } },
    },
    orderBy: { createdAt: 'desc' },
  }).catch(() => null)
  if (!rows) return null
  const linked=await prisma.$queryRaw<{job:string,design:string}[]>`SELECT p.job,p.design FROM slice_private.prints p JOIN public.orders o ON o.id=p.job WHERE ${admin} OR o."userId"=${user.id}`.catch(()=>[])
  const designs=new Map(linked.map(l=>[l.job,l.design]))
  return rows.map(({quote, ...row}) => ({
    ...row, design:designs.get(row.id),
    online: online(), locked: !!readQuotes(quote?.adminNotes ?? null).paymentRef,
    quote: quote && { confirmedPrice: quote.confirmedPrice, estimatedPrice: quote.estimatedPrice, currency: quote.currency },
    history: readQuotes(quote?.adminNotes ?? null).revisions,
  }))
}

export type PrintOrder = NonNullable<Awaited<ReturnType<typeof listOrders>>>[number]
