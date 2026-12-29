'use client'
import {useSession,Waiting,useQuery} from '@/app/session'
import Operations from '@/app/operations'
import { stage } from '@/lib/portal'
import PortalHeader from '@/app/portal-header'
import OrderBoard from '@/app/order-board'
import { Briefs } from '@/app/briefs'

export default function Dashboard(){
  const {user,error}=useSession('dashboard')
  const searchParams=useQuery()
  if(!user)return <Waiting error={error}/>
  const {orders}=user
  return <>
    <PortalHeader email={user.email}/>
    <main className="max-w-6xl mx-auto px-5 py-8 space-y-6">
      {searchParams.access === 'client' && <p role="alert" className="rounded-xl bg-orange-100 p-4">This account has client access only. Sign out to use a staff account.</p>}
      {orders?.some(o => o.orderNumber === searchParams.sent) && <p role="status" className="rounded-xl bg-green-100 p-4">Request received. Open your order below to track the quote.</p>}
      <section className="bg-white border rounded-2xl p-7 md:p-10 flex flex-col md:flex-row items-center justify-between gap-5">
        <div>
          <p className="font-mono text-xs text-primary tracking-widest mb-3">/// CLIENT PORTAL</p>
          <h1 className="text-4xl md:text-6xl font-semibold tracking-tighter">My prints<span className="text-primary">.</span></h1>
          <p className="my-4 text-muted-foreground">Request a quote, check pricing and follow your print to delivery.</p>
          <a href="/new-order" className="inline-flex bg-primary text-white px-5 py-3 rounded-xl font-semibold text-sm">+ New quote request</a>
          <a href="/studio?account=1" className="inline-flex px-5 py-3 text-sm font-semibold">AI design studio →</a>
        </div>
        <div className="grid grid-cols-2 gap-2 w-full md:max-w-sm">
          {['Review','Quoted','Production','Shipped'].map(label=><button key={label} className="text-left p-4 bg-orange-50 hover:bg-orange-100 rounded-xl text-sm" onClick={()=>{document.getElementById("queue-"+label)?.click();document.getElementById("queue")?.scrollIntoView()}}>
            {label}<strong className="block text-3xl">{orders?.filter(o=>stage(o.status)===label).length ?? '—'}</strong>
          </button>)}
        </div>
      </section>
      <OrderBoard orders={orders}/>
      <Operations orders={orders}/>
      <Briefs/>
    </main>
  </>
}
