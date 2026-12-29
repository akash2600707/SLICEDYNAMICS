import Operations from '@/app/operations'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import PortalHeader from '@/app/portal-header'
import OrderBoard from '@/app/order-board'
import { Briefs } from '@/app/briefs'
import { listOrders } from '@/lib/orders'
import { isAdmin } from '@/lib/portal'

export default async function CustomerDashboard({ searchParams }: { searchParams: { access?: string, sent?: string } }) {
  const { data: { user } } = await createClient().auth.getUser()
  if (!user) redirect('/login')
  if (isAdmin(user)) redirect('/admin')
  const orders = await listOrders(user)
  return <>
    <PortalHeader email={user.email}/>
    <main className="max-w-6xl mx-auto px-5 py-8 space-y-6">
      {searchParams.access === 'client' && <p role="alert" className="rounded-xl bg-orange-100 p-4">This account has client access only. Sign out to use a staff account.</p>}
      {orders?.some(o => o.orderNumber === searchParams.sent) && <p role="status" className="rounded-xl bg-green-100 p-4">Request received. Open your order below to track the quote.</p>}
      <section className="bg-white border rounded-2xl p-7 md:p-10 flex items-center justify-between gap-5">
        <div>
          <p className="font-mono text-xs text-primary tracking-widest mb-3">/// CLIENT PORTAL</p>
          <h1 className="text-4xl md:text-6xl font-semibold tracking-tighter">My prints<span className="text-primary">.</span></h1>
          <p className="my-4 text-muted-foreground">Request a quote, check pricing and follow your print to delivery.</p>
          <Link href="/new-order" className="inline-flex bg-primary text-white px-5 py-3 rounded-xl font-semibold text-sm">+ New quote request</Link>
          <Link href="/studio" className="inline-flex px-5 py-3 text-sm font-semibold">Design studio →</Link>
        </div>
        <Image alt="" src="/impeller.webp" unoptimized width={300} height={200} className="hidden md:block brightness-110 contrast-125"/>
      </section>
      <OrderBoard orders={orders}/>
      <Operations orders={orders}/>
      <Briefs/>
    </main>
  </>
}
