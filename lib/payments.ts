import { prisma } from './prisma'
import { approved, readQuotes } from './revisions'
import { notifyClient } from './order-email'
import { randomUUID } from 'node:crypto'

export function online() {
  return !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && process.env.RAZORPAY_WEBHOOK_SECRET && process.env.NEXT_PUBLIC_APP_URL?.startsWith('https://'))
}
export async function gateway(path: string, data?: object) {
  const auth = Buffer.from(process.env.RAZORPAY_KEY_ID + ':' + process.env.RAZORPAY_KEY_SECRET).toString('base64')
  const result = await fetch('https://api.razorpay.com/v1/payment_links'+path, {
    method: data ? 'POST' : 'GET', cache: 'no-store', signal: AbortSignal.timeout(9000),
    headers: { Authorization: 'Basic '+auth, 'Content-Type': 'application/json' },
    body: data ? JSON.stringify(data) : undefined,
  })
  if (!result.ok) throw new Error('Payment gateway unavailable')
  return result.json()
}

export async function checkout(id: string, userId?: string, eventLink?: string): Promise<{paid?:boolean,url?:string}|null> {
  if (!online() || (!userId && !eventLink)) return null
  const order = await prisma.order.findFirst({ where: { id, userId, status: 'QUOTE_SENT' }, include: { quote: true } })
  const q = order?.quote
  if (!order || !q?.confirmedPrice || q.status !== 'CONFIRMED' || q.currency !== 'INR') return null
  const record = readQuotes(q.adminNotes)
  if (!approved(record.revisions,q.confirmedPrice)) return null
  const amount = Math.round(q.confirmedPrice*100)
  const ref = record.paymentRef
  if (!ref) {
    if (eventLink) return null
    // Reserve the revision before requesting a link. A network retry reuses the same reference.
    record.paymentRef = randomUUID()
    const reserved = await prisma.$transaction(async tx => {
      const lock = await tx.order.updateMany({ where: {id,updatedAt:order.updatedAt,status:'QUOTE_SENT'},data:{status:'QUOTE_SENT'} })
      if (!lock.count) return false
      await tx.quote.update({where:{id:q.id},data:{adminNotes:JSON.stringify(record)}})
      return true
    })
    if (!reserved) return null
    return checkout(id,userId)
  }
  const matches = await gateway('?reference_id='+encodeURIComponent(ref))
  let link = matches.payment_links?.find((item:{reference_id:string})=>item.reference_id===ref)
  if (!link && !eventLink) {
    link = await gateway('', {
      reference_id:ref, amount, currency:'INR', accept_partial:false,
      description:'SliceDynamics '+order.orderNumber,
      notes:{orderId:id}, callback_method:'get',
      callback_url:new URL('/dashboard?payment=return',process.env.NEXT_PUBLIC_APP_URL).href,
    })
  }
  if (!link || link.reference_id!==ref || link.amount!==amount || link.currency!=='INR' || (eventLink && link.id!==eventLink)) return null
  if (link.status==='paid' && link.amount_paid===amount) {
    const saved = await prisma.$transaction(async tx => {
      const changed = await tx.order.updateMany({where:{id,updatedAt:order.updatedAt,status:'QUOTE_SENT'},data:{status:'PAID'}})
      if (!changed.count) return false
      await tx.quote.update({where:{id:q.id},data:{status:'PAID',paidAt:new Date()}})
      return true
    })
    if (saved) await notifyClient(id)
    return { paid:true }
  }
  if (['cancelled','expired'].includes(link.status)) {
    delete record.paymentRef
    await prisma.quote.updateMany({where:{id:q.id,updatedAt:q.updatedAt},data:{adminNotes:JSON.stringify(record)}})
    return null
  }
  if (link.status!=='created' || !/^https:\/\/(rzp\.io|rzp\.co|razorpay\.com|pages\.razorpay\.com)\//.test(link.short_url)) return null
  return { url:link.short_url }
}
