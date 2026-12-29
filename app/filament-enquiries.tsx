'use client'
import {useState} from 'react'
type Lead={id:string;created:string;data:{name:string;organisation:string;email:string;city:string;material:string;monthlyKg:number;colours:string;targetPrice:number|null;timeframe:string;notes:string}}
export default function FilamentEnquiries(){
 const [rows,setRows]=useState<Lead[]|null>(null)
 const [error,setError]=useState('')
 const [loading,setLoading]=useState(false)
 async function load(){
   setLoading(true);setError('')
   try{const response=await fetch('/api/filament',{cache:'no-store'});const body=await response.json();if(!response.ok)throw Error(body.error||'Unable to load enquiries');setRows(body.enquiries)}
   catch(e){setError(e instanceof Error?e.message:'Unable to load enquiries')}finally{setLoading(false)}
 }
 return <section id="filament" className="bg-white rounded-xl border p-5 md:p-8 my-5"><div className="flex flex-wrap gap-4 justify-between items-center"><div><p className="text-orange-600 font-mono text-xs tracking-widest">/// MATERIAL SUPPLY PILOT</p><h2 className="text-2xl md:text-3xl font-semibold mt-2">Filament enquiries</h2><p className="text-neutral-600 text-sm mt-2">Non-binding buyer requirements; staff access only.</p></div><button className="bg-black text-white rounded-lg px-4 py-3" disabled={loading} onClick={load}>{loading?'Loading…':'Load / refresh'}</button></div>
 {error&&<p role="alert" className="text-red-700 mt-4">{error}</p>}
 {rows&&<><p className="text-sm mt-5 text-neutral-500">Latest {rows.length} enquiries{rows.length===200?' (limited to 200)':''}.</p>{rows.length===0?<p className="py-6">No enquiries received yet.</p>:<div className="overflow-auto mt-4"><table className="text-sm w-full text-left min-w-[750px]"><thead><tr className="text-neutral-500 border-b"><th className="p-3">Organisation / contact</th><th className="p-3">Material / usage</th><th className="p-3">Target price</th><th className="p-3">Timing / notes</th></tr></thead><tbody>{rows.map(r=><tr key={r.id} className="border-b align-top"><td className="p-3"><strong>{r.data.organisation}</strong><div>{r.data.name}</div><div className="break-all">{r.data.email}</div><small>{r.data.city} · {new Date(r.created).toLocaleDateString()}</small></td><td className="p-3">{r.data.material} · {r.data.monthlyKg} kg/month<div>{r.data.colours}</div></td><td className="p-3">{r.data.targetPrice?'₹'+r.data.targetPrice+'/kg':'Not stated'}</td><td className="p-3"><div>{r.data.timeframe}</div><p className="max-w-xs whitespace-pre-wrap">{r.data.notes}</p></td></tr>)}</tbody></table></div>}</>}
 </section>
}
