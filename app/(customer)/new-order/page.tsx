'use client'
import type { Draft } from '@/app/continue-quote'
import { useState, useEffect } from 'react'
import {useSession,Waiting} from '@/app/session'
import Brand from '@/app/brand'
import QuoteReview from '@/app/quote-review'
import ModelInput, { type SelectedModel } from '@/app/model-input'
import { FINISH_MULTIPLIERS, calculateEstimate, formatCurrency } from '@/lib/utils'
import type { Material, Finish } from '@/types'

const MATERIALS: { value: Material; label: string; desc: string }[] = [
  { value: 'PLA', label: 'PLA', desc: 'General purpose, biodegradable' },
  { value: 'ABS', label: 'ABS', desc: 'Strong & heat resistant' },
  { value: 'RESIN', label: 'Resin', desc: 'SLA · Coming soon' },
  { value: 'PETG', label: 'PETG', desc: 'Tough & moisture resistant' },
  { value: 'TPU', label: 'TPU', desc: 'Rubber-like, flexible' },
  { value: 'NYLON', label: 'Nylon', desc: 'Industrial strength' },
]

const FINISHES: { value: Finish; label: string; desc: string }[] = [
  { value: 'STANDARD', label: 'Standard', desc: 'As-printed surface' },
  { value: 'SMOOTH', label: 'Smooth', desc: 'Sanded & polished' },
  { value: 'PAINTED', label: 'Painted', desc: 'Custom colour coat' },
  { value: 'POLISHED', label: 'Polished', desc: 'Mirror finish' },
]

const COLORS = ['#2440d9','#e2d7bf','#343638','#76947a','#ff5512', '#ffffff', '#000000', '#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#8b5cf6', '#06b6d4']

export default function NewOrderPage(){
  const {user,error}=useSession('order')
  return user?<OrderForm/>:<Waiting error={error}/>
}
function OrderForm(){
  const [selection, setSelection] = useState<SelectedModel | null>(null)
  const [attach, setAttach] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  async function submit() {
    if (!selection || sending) return
    setSending(true)
    setError('')
    try {
      let upload
      if (attach) {
        try {
          const ticket = await fetch('/api/models', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ext: selection.name.split('.').pop()?.toLowerCase() }),
          })
          if (!ticket.ok) throw new Error()
          const { url, token } = await ticket.json()
          const result = await fetch(url, { method: 'PUT', body: selection.source,
            headers: { 'Content-Type': 'application/octet-stream', 'x-upsert': 'false' } })
          if (!result.ok) throw new Error()
          upload = token
        } catch {
          setSending(false)
          setError('Model upload unavailable. Retry or uncheck the attachment to send specifications only.')
          return
        }
      }
      const response = await fetch('/api/orders', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ upload, file: selection.name, volumeCm3: volume, material, finish, color, infill, quantity, notes, delivery, pin }),
      })
      const data = await response.json()
      if (response.ok) {
        window.location.assign('/dashboard?sent=' + encodeURIComponent(data.orderNumber))
        return
      }
      setError(data.error)
    } catch {
      setError('Connection interrupted. Check your dashboard before retrying.')
    }
    setSending(false)
  }
  const volume = selection?.volume ?? null
  const [material, setMaterial] = useState<Material>('PLA')
  const [finish, setFinish] = useState<Finish>('STANDARD')
  const [color, setColor] = useState('#ff5512')
  const [infill, setInfill] = useState(20)
  const [quantity, setQuantity] = useState(1)
  const [delivery, setDelivery] = useState('India shipping')
  const [pin, setPin] = useState('')
  const [notes, setNotes] = useState('')
  const [step, setStep] = useState<1 | 2 | 3>(1)
  useEffect(()=>{
    window.scrollTo({top:0,behavior:'instant'})
  },[step])
  const [initial,setInitial] = useState<SelectedModel>()
  const [transfer,setTransfer] = useState('')
  useEffect(()=>{
    if(new URLSearchParams(location.search).get('studio')!=='1') return
    const opener=window.opener
    setTransfer('If the studio tab was closed or blocked, select your model again below.')
    if(!opener) return
    function receive(event:MessageEvent){
      if(event.source!==opener || ![location.origin,'https://a.slicedynamics.com','https://slicedynamics.com','https://www.slicedynamics.com'].includes(event.origin) || event.data?.type!=='slice:draft') return
      const d:Draft=event.data.draft
      const m=MATERIALS.find(m=>m.value===d?.material && m.value!=='RESIN')
      const f=FINISHES.find(f=>f.value===d?.finish)
      if(!m || !f || !(d.selection?.source instanceof File) || !COLORS.includes(d.color) ||
        !Number.isInteger(d.quantity) || d.quantity<1 || d.quantity>1000 ||
        !Number.isInteger(d.infill) || d.infill<10 || d.infill>100) return
      window.removeEventListener('message',receive)
      setInitial(d.selection)
      setMaterial(m.value)
      setFinish(f.value)
      setColor(d.color)
      setQuantity(d.quantity)
      setInfill(d.infill)
      setTransfer('Studio settings restored. Check the model size below to continue.')
    }
    window.addEventListener('message',receive)
    opener.postMessage('slice:ready','*')
    return ()=>window.removeEventListener('message',receive)
  },[])
  const estimate = volume === null ? null : calculateEstimate({ material, finish, infill, quantity, volumeCm3: volume })

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b border-border/50 bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <a href="/dashboard" className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
            ← Client portal
          </a>
          <Brand/>
        </div>
      </nav>

      <div className="max-w-3xl mx-auto px-6 py-10">
        <div className="mb-10">
          <h1 className="text-3xl font-bold">Configure a print</h1>
          <p className="text-muted-foreground mt-1">Inspect your model locally and send specifications for a quote.</p>
        </div>

        {/* Step Indicator */}
        <div className="flex flex-wrap items-center gap-2 mb-10">
          {[
            { n: 1, label: 'Model' },
            { n: 2, label: 'Configure' },
            { n: 3, label: 'Review' },
          ].map((s, i) => (
            <div key={s.n} className="flex items-center gap-3">
              <div className={`flex items-center gap-2 ${step >= s.n ? 'text-primary' : 'text-muted-foreground'}`}>
                <div className={`w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-bold transition-colors ${step >= s.n ? 'border-primary bg-primary/20 text-primary' : 'border-border'}`}>
                  {step > s.n ? '✓' : s.n}
                </div>
                <span className="text-xs sm:text-sm font-medium">{s.label}</span>
              </div>
              {i < 2 && <div className={`h-px hidden sm:block w-8 transition-colors ${step > s.n ? 'bg-primary' : 'bg-border'}`} />}
            </div>
          ))}
        </div>

        <div hidden={step !== 1}>
          {transfer && <p role="status" className="p-4 mb-4 rounded-xl bg-orange-50 text-orange-950 text-sm">{transfer}</p>}
          <ModelInput evaluate initial={initial} material={setMaterial} color={color} onChange={setSelection}/>
          <button disabled={!selection} onClick={() => setStep(2)} className="mt-6 bg-primary text-primary-foreground px-5 py-3 rounded-lg disabled:opacity-40">Configure print →</button>
        </div>
        {step === 2 && (
          <div className="space-y-8">
            <button onClick={() => setStep(1)} className="text-primary">← Change model · {volume === null ? 'Quote required' : Number(volume.toPrecision(6)) + ' cm³'}</button>
            {/* Material */}
            <div>
              <label className="text-sm font-semibold mb-3 block">Material</label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {MATERIALS.map(m => (
                  <button
                    disabled={m.value === 'RESIN'} key={m.value}
                    onClick={() => setMaterial(m.value)}
                    className={`p-4 rounded-xl border text-left transition-all ${
                      material === m.value ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/30'
                    }`}
                  >
                    <div className="font-semibold text-sm">{m.label}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">{m.desc}</div>

                  </button>
                ))}
              </div>
            </div>

            {/* Finish */}
            <div>
              <label className="text-sm font-semibold mb-3 block">Surface Finish</label>
              <div className="grid grid-cols-2 gap-3">
                {FINISHES.map(f => (
                  <button
                    key={f.value}
                    onClick={() => setFinish(f.value)}
                    className={`p-4 rounded-xl border text-left transition-all ${
                      finish === f.value ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/30'
                    }`}
                  >
                    <div className="font-semibold text-sm">{f.label}</div>
                    <div className="text-xs text-muted-foreground mt-0.5">{f.desc}</div>
                    <div className="text-xs text-primary mt-1">×{FINISH_MULTIPLIERS[f.value]}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Colour */}
            <div>
              <label className="text-sm font-semibold mb-3 block">Colour</label>
              <div className="flex gap-3 flex-wrap">
                {COLORS.map(c => (
                  <button
                    key={c} aria-label={c} aria-pressed={color === c}
                    onClick={() => setColor(c)}
                    style={{ backgroundColor: c }}
                    className={`w-8 h-8 rounded-full border-2 transition-all ${color === c ? 'border-primary scale-125' : 'border-transparent hover:scale-110'}`}
                  />
                ))}
              </div>
            </div>

            {/* Infill + Quantity */}
            <div className="grid sm:grid-cols-2 gap-6">
              <div>
                <label className="text-sm font-semibold mb-3 block">Infill: {material === 'RESIN' ? 100 : infill}%</label>
                <input
                  type="range" min={10} max={100} step={5}
                  disabled={material === 'RESIN'} value={material === 'RESIN' ? 100 : infill} onChange={e => setInfill(Number(e.target.value))}
                  className="w-full accent-primary"
                />
                <div className="flex justify-between text-xs text-muted-foreground mt-1">
                  <span>10% Light</span><span>100% Solid</span>
                </div>
              </div>
              <div>
                <label className="text-sm font-semibold mb-3 block">Quantity</label>
                <div className="flex items-center gap-3">
                  <button onClick={() => setQuantity(Math.max(1, quantity - 1))} className="w-8 h-8 rounded-lg border border-border hover:border-primary/50 flex items-center justify-center">−</button>
                  <span className="text-lg font-bold w-8 text-center">{quantity}</span>
                  <button onClick={() => setQuantity(Math.min(1000, quantity + 1))} className="w-8 h-8 rounded-lg border border-border hover:border-primary/50 flex items-center justify-center">+</button>
                </div>
              </div>
            </div>

            <section className="space-y-3">
              <h2 className="font-semibold">Delivery preference</h2>
              <div className="flex gap-2">{['India shipping','Local pickup'].map(mode =>
                <button key={mode} aria-pressed={delivery===mode} onClick={()=>setDelivery(mode)} className="flex-1 rounded-xl border p-3 text-sm aria-pressed:bg-neutral-900 aria-pressed:text-white">{mode}</button>)}</div>
              {delivery==='India shipping' ? <input aria-label="Delivery PIN code" className="w-full border rounded-lg p-3" inputMode="numeric" maxLength={6} value={pin} onChange={e=>setPin(e.target.value.replace(/[^0-9]/g,''))} placeholder="PIN code for shipping quote (optional)"/> : <p>Confirm the pickup location with the team before approval.</p>}
              {delivery === 'India shipping' && pin && !/^[1-9]\d{5}$/.test(pin) && <p>Enter a valid six-digit PIN or clear it.</p>}
            </section>
            <div>
              <label className="text-sm font-semibold mb-3 block">Additional Notes <span className="text-muted-foreground font-normal">(optional)</span></label>
              <textarea
                maxLength={4000} value={notes} onChange={e => setNotes(e.target.value)}
                placeholder="Tolerance requirements, special instructions, optional model sharing link..."
                rows={3}
                className="w-full bg-background border border-border rounded-lg px-4 py-3 text-sm focus:outline-none focus:border-primary transition-colors resize-none"
              />
            </div>

            <button disabled={delivery === 'India shipping' && !!pin && !/^[1-9]\d{5}$/.test(pin)} onClick={() => setStep(3)} className="w-full disabled:opacity-50 bg-primary text-primary-foreground py-3 rounded-xl font-semibold hover:bg-primary/90 transition-colors">
              Continue to Review →
            </button>
          </div>
        )}

        {/* Step 3: Review */}
        {step === 3 && selection && (
          <div className="space-y-6">
            <div className="bg-card border border-border rounded-2xl p-6 space-y-4">
              <h3 className="font-semibold">Order Summary</h3>
              {[
                { label: 'Delivery', value: delivery + (delivery === 'India shipping' ? ' '+pin : '') },
                { label: 'File', value: selection.name },
                { label: 'Volume', value: volume === null ? 'Unknown' : Number(volume.toPrecision(6)) + ' cm³' },
                { label: 'Material', value: material },
                { label: 'Colour', value: color },
                { label: 'Notes', value: notes || 'None' },
                { label: 'Finish', value: finish },
                { label: 'Infill', value: `${material === 'RESIN' ? 100 : infill}%` },
                { label: 'Quantity', value: quantity },
              ].map(row => (
                <div key={row.label} className="flex justify-between text-sm min-w-0">
                  <span className="text-muted-foreground">{row.label}</span>
                  <span className="font-medium break-all pl-3 text-right">{row.value}</span>
                </div>
              ))}
            </div>

            {estimate !== null && <div className="flex flex-wrap items-center justify-between">
              <span>Estimated total</span>
              <output className="text-2xl font-semibold">{formatCurrency(estimate)}</output>
            </div>}
            <QuoteReview file={selection.name} {...{ material, finish, infill, quantity, color, notes, estimate, volume }}/>

            <p className="text-sm">Send your file name, print settings, notes and account email to the print team. No payment is taken.</p>
            <label className="flex items-start gap-3 bg-white border rounded-xl p-5">
              <input type="checkbox" className="mt-1" disabled={sending} checked={attach} onChange={e=>{setAttach(e.target.checked);setError('')}}/>
              <span className="min-w-0 break-words"><strong>Attach model for private review</strong>
                <span className="block text-sm mt-1 text-muted-foreground">{attach ? selection.name + ' will be uploaded to private storage for you and staff.' : 'Your model stays on this device. Staff may contact you for the file.'}</span>
              </span>
            </label>

            {error && <p role="alert" className="text-destructive">{error}</p>}
            <button disabled={sending || (delivery === 'India shipping' && !!pin && !/^[1-9]\d{5}$/.test(pin))} onClick={submit} className="w-full bg-primary text-white font-semibold rounded-xl p-4 disabled:opacity-60">
              {sending ? 'Sending…' : 'Send quote request →'}
            </button>
            <div className="flex gap-3">
              <button disabled={sending} onClick={() => setStep(2)} className="flex-1 border border-border py-3 rounded-xl font-semibold text-sm hover:border-primary/50 transition-colors">
                ← Edit
              </button>
              <a className="flex-1 text-center py-3 text-primary" href="/dashboard">Dashboard</a>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
