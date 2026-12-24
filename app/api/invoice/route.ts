import { NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isAdmin } from '@/lib/portal'
import { prisma } from '@/lib/prisma'
import { invoice } from '@/lib/invoice'

export async function GET(req: NextRequest) {
  const { data: { user } } = await createClient().auth.getUser()
  if (!user) return new Response(null, { status: 401 })
  const order = await prisma.order.findFirst({
    where: { id: req.nextUrl.searchParams.get('id') || '', ...(!isAdmin(user) && { userId: user.id }) },
    include: { quote: true, user: { select: { email: true } } },
  })
  const document = order && await invoice(order)
  if (!document) return new Response(null, { status: 404 })
  return new Response(Buffer.from(document.bytes), { headers: {
    'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="'+document.name+'"',
    'Cache-Control': 'private, no-store',
  } })
}
