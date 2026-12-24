'use client'
import { useEffect, useState } from 'react'
import { batchCost, sliced, type Shop } from '@/lib/workshop'
import { formatCurrency } from '@/lib/utils'

export default function Workshop({ printing }: { printing:number }) {
  const [shop,set] = useState<Shop>({mode:'Available',rate:0,setup:0,margin:0,stock:[]})
  const [version,revision] = useState(-1)
  const [message,say] = useState('Loading workshop…')
  const [services,health] = useState<Record<string,string>>({})
  const [index,pick] = useState(0)
  const [job,measure] = useState({grams:0,minutes:0})
  const cost = batchCost(shop,index,job.grams,job.minutes)
  useEffect(()=>{
    fetch('/api/workshop').then(async res=>{
      if (!res.ok) throw new Error()
      const data = await res.json()
      if (data.settings) set(data.settings)
      revision(data.version)
      health(data.services)
      say('')
    }).catch(()=>say('Workshop unavailable. Check the database connection and run scripts/workshop.sql once.'))
  },[])
  async function save(){
    say('Saving…')
    const res = await fetch('/api/workshop',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({settings:shop,version})}).catch(()=>null)
    if (res?.ok) {revision(version+1);say('Settings saved.')}
    else say(res?.status===409?'Settings changed elsewhere. Reload first.':'Unable to save. Check stock names and numeric values.')
  }
  const spool=shop.stock[index]
  return <details className="bg-white rounded-2xl border p-5 mt-5 space-y-5 text-sm">
    <summary className="cursor-pointer text-lg font-semibold">Workshop · Neptune 4 Plus <span className="text-primary text-sm ml-2">{printing ? printing+' printing' : version>=0 ? shop.mode : ''}</span></summary>
    <div className="flex flex-wrap gap-4">{Object.entries(services).map(([label,value])=><span key={label} className="rounded-lg p-2 bg-stone-100">{label} · {value}</span>)}</div>
    <fieldset disabled={version<0} className="space-y-5 [&_input]:border [&_input]:rounded-lg [&_input]:p-2 [&_input]:w-full [&_select]:border [&_select]:p-2 [&_select]:rounded-lg">
      <div className="grid sm:grid-cols-4 gap-3">
        <label>Machine status<select className="block w-full" value={shop.mode} onChange={e=>set({...shop,mode:e.target.value as Shop['mode']})}>{['Available','Maintenance','Offline'].map(m=><option key={m}>{m}</option>)}</select></label>
        {(['rate','setup','margin'] as const).map(k=><label key={k}>{{rate:'Machine ₹/hour',setup:'Batch overhead ₹',margin:'Margin % (0–95)'}[k]}<input type="number" min="0" value={shop[k]||''} onChange={e=>set({...shop,[k]:Number(e.target.value)})}/></label>)}
      </div>
      <h3 className="font-semibold text-lg">Filament stock</h3>
      {shop.stock.map((s,i)=><div key={i} className="grid grid-cols-2 md:grid-cols-5 items-end gap-3">
        <label>Material<select className="block w-full" value={s.material} onChange={e=>set({...shop,stock:shop.stock.map((r,j)=>j===i?{...r,material:e.target.value as typeof s.material}:r)})}>{['PLA','ABS','PETG','TPU','NYLON'].map(m=><option key={m}>{m}</option>)}</select></label>
        {(['color','grams','kg'] as const).map(k=><label key={k}>{{color:'Colour / spool',grams:'Remaining g',kg:'₹ per kg'}[k]}<input type={k==='color'?'text':'number'} value={s[k]||''} onChange={e=>set({...shop,stock:shop.stock.map((r,j)=>j===i?{...r,[k]:k==='color'?e.target.value:Number(e.target.value)}:r)})}/></label>)}
        <button className="p-2 text-red-700" onClick={()=>{pick(0);set({...shop,stock:shop.stock.filter((_,j)=>i!==j)})}}>Remove</button>
      </div>)}
      <button className="border rounded-lg p-3 mr-3" onClick={()=>set({...shop,stock:[...shop.stock,{material:'PLA',grams:0,kg:0,color:''}]})}>+ Add spool</button>
      <button className="bg-black text-white rounded-lg p-3" onClick={save}>Save workshop</button>
      <section className="bg-stone-100 p-4 rounded-xl space-y-3">
        <h3 className="font-semibold text-lg">Slicer cost calculator</h3>
        <p>Import a sliced batch locally or enter totals from your slicer. Verify both values before quoting. Stock is updated manually.</p>
        <input aria-label="Import G-code" type="file" accept=".gcode" onChange={async e=>{
          const f=e.target.files?.[0]
          if (!f) return
          const result=sliced(await f.slice(0,65536).text()+'\n'+await f.slice(-65536).text())
          measure(result)
          say(result.grams && result.minutes ? 'Review imported values.' : 'Missing slicer metadata. Fill in both totals manually.')
        }}/>
        <div className="grid sm:grid-cols-3 gap-3">
          <label>Spool<select className="block w-full" value={index} onChange={e=>pick(Number(e.target.value))}>{shop.stock.map((s,i)=><option key={i} value={i}>{s.material} · {s.color}</option>)}</select></label>
          {(['grams','minutes'] as const).map(k=><label key={k}>Batch {k}<input type="number" min="0" value={job[k]||''} onChange={e=>measure({...job,[k]:Number(e.target.value)})}/></label>)}
        </div>
        <output className="block font-semibold">{cost ? 'Suggested batch price '+formatCurrency(cost)+' before shipping and taxes' : 'Enter rates, spool and batch totals.'}</output>
        {spool && job.grams>spool.grams && <p className="text-red-700">Insufficient stock for this batch.</p>}
      </section>
    </fieldset>
    <p role="status">{message}</p>
  </details>
}
