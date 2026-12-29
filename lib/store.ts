import { prisma } from './prisma'
import { gateway } from './payments'
import { setting } from './studio'
type Sale = {
  id: string
  owner: string
  design: string | null
  amount: number
  credits: number
  state: string
}
export async function purchase(owner: string, design: string | null) {
  const amount = setting(design ? 'STUDIO_EXPORT_PAISE' : 'STUDIO_PACK_PAISE')
  if (amount < 100) return null
  if (design) {
    const [allowed] =
      (await prisma.$queryRaw`SELECT id FROM slice_private.designs WHERE id=${design} AND owner=${owner}`) as {
        id: string
      }[]
    if (!allowed) return null
  }
  const id = crypto.randomUUID()
  await prisma.$executeRaw`INSERT INTO slice_private.sales(id,owner,design,amount,credits) VALUES(${id},${owner},${design},${amount},${design ? 0 : 10}) ON CONFLICT DO NOTHING`
  const [sale] = await prisma.$queryRaw<
    Sale[]
  >`SELECT * FROM slice_private.sales WHERE owner=${owner} AND design IS NOT DISTINCT FROM ${design} AND state='pending'`
  if (!sale) return null
  return reconcile(sale.id, undefined, amount)
}
export async function reconcile(id: string, eventLink?: string, expected?: number) {
  const [s] = await prisma.$queryRaw<
    Sale[]
  >`SELECT * FROM slice_private.sales WHERE id=${id} AND state='pending'`
  if (!s) return null
  const result = await gateway('?reference_id=' + encodeURIComponent(id))
  let link = result.payment_links?.find((l: { reference_id: string }) => l.reference_id === id)
  if (!link && !eventLink && expected === s.amount) {
    link = await gateway('', {
      reference_id: id,
      amount: s.amount,
      currency: 'INR',
      accept_partial: false,
      notes: { sale: id },
      description: s.design ? 'SliceDynamics OBJ export' : 'SliceDynamics 10 design credits',
      callback_method: 'get',
      callback_url: new URL('/studio?payment=' + id, process.env.NEXT_PUBLIC_APP_URL).href,
    })
  }
  if (
    !link ||
    link.reference_id !== id ||
    link.currency !== 'INR' ||
    link.amount !== s.amount ||
    link.notes?.sale !== id ||
    (eventLink && link.id !== eventLink)
  )
    return null
  if (link.status === 'paid' && link.amount_paid === s.amount) {
    await prisma.$executeRaw`UPDATE slice_private.sales SET state='paid' WHERE id=${id} AND state='pending'`
    return { paid: true }
  }
  if (['expired', 'cancelled'].includes(link.status)) {
    await prisma.$executeRaw`UPDATE slice_private.sales SET state='closed' WHERE id=${id} AND state='pending'`
    return { closed: true }
  }
  if (
    link.status === 'created' &&
    expected === s.amount &&
    /^https:\/\/(rzp\.io|rzp\.co|razorpay\.com|pages\.razorpay\.com)\//.test(link.short_url)
  )
    return { url: link.short_url }
  return null
}
