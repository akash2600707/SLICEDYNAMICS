import type { User } from '@supabase/supabase-js'
import { prisma } from './prisma'
import { isAdmin } from './portal'

export async function listOrders(user: User) {
  const admin = isAdmin(user)
  return prisma.order.findMany({
    where: admin ? {} : { userId: user.id },
    select: {
      id: true, orderNumber: true, status: true, createdAt: true, quantity: true,
      material: true, color: true, finish: true, infill: true, notes: true,
      user: admin && { select: { email: true } },
      quote: { select: { confirmedPrice: true, estimatedPrice: true, currency: true } },
    },
    orderBy: { createdAt: 'desc' },
  }).catch(() => null)
}

export type PrintOrder = NonNullable<Awaited<ReturnType<typeof listOrders>>>[number]
