'use client'
import { useEffect,useState } from 'react'
import type { Partner, Job } from '@/lib/operations'
import type { PrintOrder } from '@/lib/orders'
import { formatCurrency } from '@/lib/utils'

type Data={partners:Partner[],jobs:Job[],offers:{id:string,material:string,quantity:number,finish:string,accepted:boolean}[]}
function Monitor(){
  const [text,set]=useState('Checking printer…')
  useEffect(()=>{
    let active=true
    async function poll(){
      let next='Printer unreachable'
      try{
        const res=await fetch('/api/telemetry')
        if(res.status===503) next='Connect Moonraker to see live temperatures and progress.'
        else if(res.ok){
          const d=await res.json()
          next=[d.print_stats.state,Math.round(100*d.display_status.progress)+'%', 'Nozzle '+Math.round(d.extruder.temperature)+'°C','Bed '+Math.round(d.heater_bed.temperature)+'°C',new Date().toLocaleTimeString()].join(' · ')
        }
      }catch{}
      if(active){set(next);if(!next.startsWith('Connect')) timer=setTimeout(poll,15000)}
    }
    let timer:ReturnType<typeof setTimeout>
    poll()
    return ()=>{active=false;clearTimeout(timer)}
  },[])
  return <p className="font-mono text-xs bg-neutral-950 text-orange-300 p-4 rounded-xl">NEPTUNE 4 PLUS · {text}</p>
}
export default function Operations({orders,admin=false}:{orders:PrintOrder[]|null,admin?:boolean}){
  const [data,set]=useState<Data>()
  const [notice,say]=useState('')
  const [id,pick]=useState('')
  const [busy,lock]=useState(false)
  async function load(){
    try{
      const r=await fetch('/api/operations')
      if(!r.ok) throw Error()
      set(await r.json())
    }catch{say('Operations unavailable. Check the database connection and permissions.')}
  }
  useEffect(()=>{void load()},[orders])
  useEffect(()=>{if(data && location.hash==='#partners'){
    const el=document.getElementById('partners')
    el?.setAttribute('open','');el?.scrollIntoView()
  }},[data])
  async function send(action:string,fields:object){
    lock(true)
    try{
      const response=await fetch('/api/operations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...fields})})
      if(!response.ok) throw Error()
      say('Saved.')
      await load()
    }catch{say('Unable to save. Check the fields and refresh the order.')}
    finally{lock(false)}
  }
  const jobs=orders||[]
  const paid=jobs.filter(o=>['PAID','PRINTING','QC','SHIPPED','DELIVERED'].includes(o.status))
  const sum=paid.reduce((n,o)=>n+(o.quote?.confirmedPrice||0),0)
  const detail=(key:string)=>data?.jobs.find(j=>j.id===key)
  const costed=paid.filter(o=>detail(o.id)?.cost!=null)
  const profit=costed.reduce((n,o)=>n+(o.quote?.confirmedPrice||0)-detail(o.id)!.cost!,0)
  const active=paid.find(o=>o.id===id)??paid[0]
  const job=active&&detail(active.id)
  const tracking=data?.jobs.filter(j=>j.tracking)
  return <section className="bg-white border rounded-2xl p-5 md:p-8 mt-5 space-y-4 text-sm [&_input]:border [&_input]:rounded-lg [&_input]:p-3 [&_input]:min-w-0 [&_select]:max-w-full [&_select]:rounded-lg [&_select]:p-3 [&_button]:rounded-lg [&_button]:bg-neutral-900 [&_button]:text-white [&_button]:p-3">
    {admin && <>
      <h2 className="text-2xl font-semibold tracking-tight">Production & earnings</h2>
      <Monitor/>
      {orders && data && <div className="grid sm:grid-cols-3 gap-3">
        {[['Collected',formatCurrency(sum)],['Gross profit · '+costed.length+'/'+paid.length+' costed',costed.length?formatCurrency(profit):'Add costs'],['Paid queue',String(paid.filter(o=>o.status==='PAID').length)]].map(([label,value])=><div key={label} className="rounded-xl bg-stone-100 p-4">{label}<p className="font-semibold text-xl mt-2">{value}</p></div>)}
      </div>}
    </>}
    {tracking?.map(j=><p className="break-all" key={j.id}>#{jobs.find(o=>o.id===j.id)?.orderNumber.slice(-8)} · {j.carrier} · {j.tracking}</p>)}
    {data && <fieldset disabled={busy} className="space-y-5">
      {admin && active && <details>
        <summary className="cursor-pointer font-semibold">Job costs, dispatch & partner offers</summary>
        <select className="my-4" aria-label="Paid job" value={active.id} onChange={e=>pick(e.target.value)}>{paid.map(o=><option value={o.id} key={o.id}>#{o.orderNumber.slice(-8)} · {o.material} · {o.status}</option>)}</select>
        <div key={active.id} className="space-y-3">
          <form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();send('cost',{id:active.id,cost:Number(new FormData(e.currentTarget).get('cost'))})}}>
            <input required name="cost" type="number" min="0" step="0.01" defaultValue={job?.cost??''} placeholder="Total costs ₹"/><button>Save cost</button>
          </form>
          {['QC','SHIPPED'].includes(active.status)&&<form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();send('tracking',{id:active.id,...Object.fromEntries(new FormData(e.currentTarget))})}}>
            <input required name="carrier" defaultValue={job?.carrier} placeholder="Courier or pickup point"/><input required name="tracking" defaultValue={job?.tracking} placeholder="Tracking or pickup reference"/><button>Save dispatch</button>
          </form>}
          {active.status==='PAID'&&<label>Offer capacity request · {job?.accepted?'Accepted':'Unconfirmed'} <select value={job?.partner||''} onChange={e=>send('offer',{id:active.id,partner:e.target.value||null})}>
            <option value="">In-house</option>{data.partners.filter(p=>p.approved).map(p=><option value={p.id} key={p.id}>{p.machine} · {p.city} · {p.email}</option>)}
          </select></label>}
        </div>
      </details>}
      <details id="partners" className="space-y-3">
        <summary className="cursor-pointer text-lg font-semibold tracking-tight">{admin?'Printing partners':'Join the printer network'}</summary>
        {!data.partners.length && (admin?<p>No applications yet.</p>:<form className="grid gap-3 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();send('apply',Object.fromEntries(new FormData(e.currentTarget)))}}>
          <input required name="city" placeholder="City"/><input required name="machine" placeholder="Printer model"/><input required name="materials" placeholder="Supported filaments"/><button>Submit application</button>
        </form>)}
        {data.partners.map(p=><div className="flex flex-wrap gap-3 items-center break-all" key={p.id}>
          {p.email} · {p.city} · {p.machine} · {p.materials} · {p.approved?'Approved':'Under review'}
          {admin&&<button onClick={()=>send('approve',{id:p.id,approved:!p.approved})}>{p.approved?'Suspend':'Approve partner'}</button>}
        </div>)}
        {data.offers.map(o=><div key={o.id}>#{o.id.slice(-6)} · {o.quantity} × {o.material} · {o.finish} {o.accepted?'Availability confirmed':<button onClick={()=>send('accept',{id:o.id})}>Confirm availability</button>}</div>)}
      </details>
    </fieldset>}
    <p role="status">{notice}</p>
  </section>
}
