'use client'
import { useRef,useState } from 'react'
import { ArrowUpRight, ArrowDown, CheckCircle2, Package, Layers3, FlaskConical, ShieldCheck } from 'lucide-react'
import Brand from '../brand'
import {filamentMaterials} from '@/lib/filament'
import s from './filament.module.css'

export default function FilamentPage(){
 const id=useRef<string>()
 const [result,setResult]=useState<{reference?:string;error?:string}>({})
 const [busy,setBusy]=useState(false)
 async function send(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(busy)return
  const form=new FormData(e.currentTarget)
  if(!id.current)id.current=crypto.randomUUID()
  const price=String(form.get('targetPrice')||'').trim()
  const data={requestId:id.current,name:form.get('name'),organisation:form.get('organisation'),email:form.get('email'),city:form.get('city'),material:form.get('material'),monthlyKg:Number(form.get('monthlyKg')),colours:form.get('colours'),targetPrice:price?Number(price):null,timeframe:form.get('timeframe'),notes:form.get('notes'),consent:form.get('consent')==='on',website:form.get('website')}
  setBusy(true);setResult({})
  try{
   const response=await fetch('/api/filament',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
   const body=await response.json()
   if(!response.ok||!body.accepted){setResult({error:body.error||'No enquiry was confirmed. Please try again.'});return}
   setResult({reference:body.reference})
  }catch{setResult({error:'Connection interrupted. Please retry; the same request reference prevents duplicate submissions.'})}
  finally{setBusy(false)}
 }
 return <main className={s.root}>
  <header className={s.header}><div className={s.wrap}><Brand/><nav><a href="/">Print studio</a><a href="#enquiry" className={s.cta}>Share requirement <ArrowUpRight size={17}/></a></nav></div></header>
  <section className={s.hero}><div className={s.wrap+' '+s.heroGrid}>
   <div><p className={s.kicker}><span/> FILAMENT / EARLY ACCESS</p><h1>Better supply.<br/> <em>Built around you.</em></h1>
   <p className={s.lead}>SliceDynamics is exploring a reliable, locally sourced filament supply for print farms, makerspaces and prototyping teams in India.</p><a href="#enquiry" className={s.cta}>Register bulk interest <ArrowDown size={18}/></a><p className={s.small}>No payment. No stock promise. Help shape our pilot.</p></div>
   <div className={s.visual} aria-label="Illustration of filament spools"><div className={s.gridOverlay}/><div className={s.spool}><div/></div><div className={s.spool2}><div/></div><div className={s.visualLabels}><span>01 / SUPPLY STUDY</span><strong>PLA + PETG</strong><small>Proposed starting materials · 1.75 mm target</small></div></div>
  </div></section>
  <section className={s.wrap+' '+s.features}><p className={s.kicker}><span/> WHAT WE'RE VALIDATING</p><h2>Not another generic spool.</h2><div className={s.cards}>
    <article><Package/><h3>Repeat supply</h3><p>Tell us your monthly usage, preferred colours and stock challenges.</p></article><article><FlaskConical/><h3>Quality targets</h3><p>We plan to validate dimensional consistency, printing behaviour and packaging before finalising a product.</p></article><article><Layers3/><h3>Bulk requirements</h3><p>Share the material and target price that would make a pilot worthwhile for your team.</p></article></div>
  </section>
  <section id="enquiry" className={s.enquiry}><div className={s.wrap+' '+s.enquiryGrid}><div><p className={s.kicker}><span/> INTEREST FORM</p><h2>What does your workshop need?</h2><p className={s.lead}>Your feedback helps us assess viable materials, colours and batch sizes. This is a market study, not a quotation or purchase order.</p><div className={s.callout}><ShieldCheck aria-hidden size={21}/><p>Contact details are used only to follow up about the filament pilot. Requirements are not publicly displayed.</p></div></div>
    {result.reference ? <div className={s.form}><CheckCircle2 size={42} color="#16823b"/><h3>Interest registered</h3><p>Reference: <strong>{result.reference}</strong></p><p>Thank you. This is not a confirmed order, supply commitment or quote.</p></div> : <form onSubmit={send} className={s.form}>
       <h3>Bulk filament interest</h3><div className={s.fields}>
       <label>Your name<input name="name" required minLength={2} maxLength={100} autoComplete="name"/></label>
       <label>Company / lab<input name="organisation" required minLength={2} maxLength={150} autoComplete="organization"/></label>
       <label>Work email<input name="email" type="email" required maxLength={254} autoComplete="email"/></label>
       <label>City<input name="city" required minLength={2} maxLength={100} autoComplete="address-level2"/></label>
       <label>Primary material<select name="material" defaultValue="PLA">{filamentMaterials.map(m=><option key={m}>{m}</option>)}</select></label>
       <label>Monthly usage (kg)<input name="monthlyKg" type="number" min=".5" max="10000" step=".5" required placeholder="e.g. 10"/></label>
       <label>Preferred colours<input name="colours" required maxLength={180} placeholder="Black, white, grey…"/></label>
       <label>Target ₹ / kg (optional)<input type="number" min="50" max="50000" step="1" name="targetPrice" placeholder="Your current budget"/></label>
       <label className={s.full}>Purchase timeframe<select name="timeframe">{['Exploring options','Within 30 days','1–3 months','Ongoing requirement'].map(t=><option key={t}>{t}</option>)}</select></label>
       <label className={s.full}>Quality needs or current supply issues<textarea name="notes" maxLength={800} rows={3} placeholder="Optional"/></label>
       </div><label className={s.trap} aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off"/></label>
       <label className={s.consent}><input type="checkbox" name="consent" required/> I agree to be contacted about the filament pilot. This is a non-binding enquiry.</label>
       {result.error&&<p role="alert" className={s.error}>{result.error}</p>}
       <button className={s.cta} disabled={busy}>{busy?'Submitting…':'Register interest'} <ArrowUpRight size={19}/></button>
    </form>}
  </div></section>
  <footer className={s.footer}><div className={s.wrap}><Brand/><p>SliceDynamics · Filament pilot and research</p><a href="/">Back to print studio ↑</a></div></footer>
 </main>
}
