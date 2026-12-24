import type { OrderStatus } from '@prisma/client'

export function isAdmin(user: { app_metadata?: Record<string, unknown> }) {
  return user.app_metadata?.role === 'ADMIN'
}

export const transitions: Record<OrderStatus, OrderStatus[]> = {
  SUBMITTED: ['UNDER_REVIEW', 'QUOTE_SENT', 'CANCELLED'],
  UNDER_REVIEW: ['QUOTE_SENT', 'CANCELLED'],
  QUOTE_SENT: ['PAID', 'CANCELLED'],
  PAID: ['PRINTING'],
  PRINTING: ['QC'],
  QC: ['SHIPPED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
}

export function stage(status: OrderStatus) {
  switch (status) {
    case 'SUBMITTED': case 'UNDER_REVIEW': return 'Review'
    case 'QUOTE_SENT': return 'Quoted'
    case 'PAID': case 'PRINTING': case 'QC': return 'Production'
    case 'SHIPPED': return 'Shipped'
    default: return 'Closed'
  }
}
