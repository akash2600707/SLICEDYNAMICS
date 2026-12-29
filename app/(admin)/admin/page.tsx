'use client'
import {useSession,Waiting} from '@/app/session'
import StudioUsage from '@/app/studio-usage'
import Operations from '@/app/operations'
import Workshop from '@/app/workshop'
import FilamentEnquiries from '@/app/filament-enquiries'
import { stage } from '@/lib/portal'
import PortalHeader from '@/app/portal-header'
import OrderBoard from '@/app/order-board'
import { ScanLine, Receipt, Printer, Truck } from 'lucide-react'

export default function Dashboard(){
  const {user,error}=useSession('admin')

  if(!user)return <Waiting error={error}/>
  const {orders}=user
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
              <button key={label} onClick={()=>{document.getElementById("queue-"+label)?.click();document.getElementById("queue")?.scrollIntoView()}} className="text-left hover:bg-white/20 bg-white/10 border border-white/15 p-4 md:p-6 rounded-xl">
                <Icon className="text-orange-400 float-right" size={19}/>
                <p className="text-xs font-medium">{label}</p>
                <p className="text-4xl font-semibold mt-4">{orders?.filter(o => stage(o.status) === label).length ?? '—'}</p>
              </button>)}
          </div>
        </div>
      </div>
      <div className="max-w-6xl mx-auto px-5 -mt-14"><nav className="flex flex-wrap gap-4 rounded-xl p-5 bg-orange-500 text-black font-semibold text-sm mb-5">
        <a href="#queue">Order queue</a><a href="#fulfilment">Fulfilment</a><a href="#usage">AI usage</a><a href="#workshop">Printers & inventory</a><a href="#filament">Filament pilot</a>
      </nav><OrderBoard orders={orders} admin/><div id="fulfilment"><Operations orders={orders} admin/></div><div id="usage"><StudioUsage stats={user.stats}/></div><div id="workshop"><Workshop printing={orders?.filter(o=>o.status==='PRINTING').length ?? 0}/></div><FilamentEnquiries/></div>
    </main>
  </>
}
