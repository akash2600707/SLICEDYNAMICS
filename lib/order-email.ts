import { Resend } from 'resend'
import { prisma } from './prisma'
import { invoice } from './invoice'
import { readQuotes } from './revisions'

export async function notifyClient(id: string) {
  const { RESEND_API_KEY, EMAIL_FROM, NEXT_PUBLIC_APP_URL } = process.env
  if (!RESEND_API_KEY || !EMAIL_FROM || !NEXT_PUBLIC_APP_URL?.startsWith('https://')) return 'disabled'
  try {
    const order = await prisma.order.findUniqueOrThrow({
      where: { id }, include: { quote: true, user: { select: { email: true } } },
    })
    const revisions = readQuotes(order.quote?.adminNotes ?? null).revisions
    const latest = revisions.at(-1)
    if (!latest || latest.decision === 'changes') return 'skipped'
    const doc = await invoice(order)
    const title = doc ? order.quote?.paidAt ? 'Payment receipt' : 'Pro forma invoice' : 'Quote ready for review'
    const result = await new Resend(RESEND_API_KEY).emails.send({
      from: EMAIL_FROM, to: order.user.email,
      subject: 'SliceDynamics · '+title+' · '+order.orderNumber,
      text: [title, 'Revision '+revisions.length+' · INR '+latest.price.toFixed(2), latest.message,
        'Check your current order details in the client portal.', new URL('/dashboard', NEXT_PUBLIC_APP_URL).href].join('\n\n'),
      attachments: doc ? [{ filename: doc.name, content: Buffer.from(doc.bytes) }] : undefined,
    })
    return result.error ? 'failed' : 'sent'
  } catch { return 'failed' }
}
