import { createHmac, timingSafeEqual } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { reconcile } from '@/lib/store'
import { checkout, online } from '@/lib/payments'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  if (!online()) return new Response(null,{status:503})
  const body = await req.text()
  const signature = req.headers.get('x-razorpay-signature')
  try {
    if (signature !== null) {
      const expected = createHmac('sha256',process.env.RAZORPAY_WEBHOOK_SECRET!).update(body).digest()
      if (!/^[a-f0-9]{64}$/.test(signature) || !timingSafeEqual(expected,Buffer.from(signature,'hex'))) return new Response(null,{status:403})
      const event = JSON.parse(body)
      const link = event.payload?.payment_link?.entity
      if (link?.id && typeof link.notes?.sale==='string' && ['payment_link.paid','payment_link.expired','payment_link.cancelled'].includes(event.event))
        await reconcile(link.notes.sale,link.id)
      else if (link?.id && link.notes?.orderId && ['payment_link.paid','payment_link.cancelled','payment_link.expired'].includes(event.event))
        await checkout(link.notes.orderId,undefined,link.id)
      return new Response(null,{status:204})
    }
    if (!req.headers.get('content-type')?.startsWith('application/json')) return new Response(null,{status:400})
    const {data:{user}} = await createClient().auth.getUser()
    if (!user) return new Response(null,{status:401})
    const {id} = JSON.parse(body)
    if (typeof id !== 'string') return new Response(null,{status:400})
    const result = await checkout(id,user.id)
    return result ? NextResponse.json(result) : new Response(null,{status:409})
  } catch { return new Response(null,{status:502}) }
}
