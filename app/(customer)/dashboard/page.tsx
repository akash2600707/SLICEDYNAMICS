import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import Brand from '@/app/brand'
import { Briefs } from '@/app/briefs'
import { formatDate, ORDER_STATUS_LABELS } from '@/lib/utils'
import { prisma } from '@/lib/prisma'

export default async function CustomerDashboard() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const orders = await prisma.order.findMany({
    where: { userId: user.id },
    select: { orderNumber: true, status: true, createdAt: true, material: true, quantity: true },
    orderBy: { createdAt: 'desc' },
  }).catch(() => null)

  return (
    <div className="min-h-screen">
      <nav className="border-b bg-card">
        <div className="max-w-6xl mx-auto px-6 h-20 flex items-center justify-between gap-3">
          <Brand/>
          <span className="hidden sm:block text-muted-foreground ml-auto truncate">{user.email}</span>
          <form action="/api/auth/signout" method="POST">
            <button className="font-medium text-sm hover:text-primary">Sign out</button>
          </form>
        </div>
      </nav>
      <main className="max-w-6xl mx-auto px-5 py-10 space-y-6">
        <section className="bg-white border rounded-2xl p-7 md:p-12 flex items-center justify-between gap-8">
          <div>
            <h1 className="text-4xl md:text-6xl font-semibold tracking-tighter">My prints<span className="text-primary">.</span></h1>
            <p className="my-5 text-muted-foreground">Inspect a new design, save a print brief or check your orders.</p>
            <Link href="/new-order" className="inline-flex bg-foreground text-background px-6 py-3 rounded-xl font-semibold text-sm">Configure a print ↗</Link>
          </div>
          <Image alt="" src="/impeller.webp" unoptimized width={330} height={220} className="hidden md:block brightness-110 contrast-125"/>
        </section>
        <Briefs/>
        <section className="bg-white border rounded-2xl p-6 md:p-10">
          <h2 className="text-2xl font-semibold tracking-tight mb-4">Your orders</h2>
          {!orders ? <p>Order history is unavailable. Please try again later.</p> : !orders.length ? <p>No orders submitted yet.</p> :
            orders.map(order => <div key={order.orderNumber} className="border-t py-4 flex justify-between gap-4 flex-wrap">
              <div><p className="font-semibold break-all">{order.orderNumber}</p><p className="text-muted-foreground text-sm">{formatDate(order.createdAt)} · {order.quantity} × {order.material}</p></div>
              <span>{ORDER_STATUS_LABELS[order.status]}</span>
            </div>)}
        </section>
      </main>
    </div>
  )
}
