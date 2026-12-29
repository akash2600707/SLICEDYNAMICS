import StudioUsage from '@/app/studio-usage'
import Operations from '@/app/operations'
import Workshop from '@/app/workshop'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { isAdmin, stage } from '@/lib/portal'
import { listOrders } from '@/lib/orders'
import PortalHeader from '@/app/portal-header'
import OrderBoard from '@/app/order-board'
import { ScanLine, Receipt, Printer, Truck } from 'lucide-react'

export default async function AdminDashboard() {
  const { data: { user } } = await createClient().auth.getUser()
  if (!user) redirect('/login?portal=admin')
  if (!isAdmin(user)) redirect('/dashboard?access=client')
  const orders = await listOrders(user)
  return <>
    <PortalHeader admin email={user.email}/>
    <main className="pb-14">
      <div className="bg-neutral-950 text-white pt-11 pb-24">
        <div className="max-w-6xl mx-auto px-5">
          <p className="text-orange-400 font-mono text-xs tracking-widest">/// OPERATIONS</p>
          <h1 className="text-4xl md:text-6xl font-semibold tracking-tighter mt-3">Production desk<span className="text-orange-500">.</span></h1>
          <p className="text-neutral-300 mt-3">Review specifications, publish quotes and track fulfilment.</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-8">
            {([['Review', ScanLine], ['Quoted', Receipt], ['Production', Printer], ['Shipped', Truck]] as const).map(([label, Icon]) =>
              <div key={label} className="bg-white/10 border border-white/15 p-4 md:p-6 rounded-xl">
                <Icon className="text-orange-400 float-right" size={19}/>
                <p className="text-xs font-medium">{label}</p>
                <p className="text-4xl font-semibold mt-4">{orders?.filter(o => stage(o.status) === label).length ?? '—'}</p>
              </div>)}
          </div>
        </div>
      </div>
      <div className="max-w-6xl mx-auto px-5 -mt-14"><OrderBoard orders={orders} admin/><Operations orders={orders} admin/><StudioUsage/><Workshop printing={orders?.filter(o=>o.status==='PRINTING').length ?? 0}/></div>
    </main>
  </>
}
