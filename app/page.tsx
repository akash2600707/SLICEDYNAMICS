'use client'

import LayerDemo from './layer-demo'
import ContinueQuote from './continue-quote'
import Image from 'next/image'
import { useRef, useState } from 'react'
import { ArrowUpRight, ArrowRight, Upload, Menu, X, Plus, Minus, LockKeyhole, Layers3, Scan, FileDown, ChevronDown } from 'lucide-react'
import { FINISH_MULTIPLIERS, calculateEstimate, formatCurrency } from '@/lib/utils'
import QuoteReview from './quote-review'
import ModelInput, { type SelectedModel } from './model-input'
import Brand from './brand'
import { Briefs } from './briefs'
import s from './studio.module.css'

const parts = [
  { name: 'Turbine impeller', image: '/impeller.webp', material: 'PETG', use: 'Flow testing', color: '#ff5512' },
  { name: 'Helix vase', image: '/part-0.webp', material: 'PLA', use: 'Product design', color: '#2440d9' },
  { name: 'Lattice slip-on', image: '/part-1.webp', material: 'TPU', use: 'Flexible prototypes', color: '#e2d7bf' },
  { name: 'Motor bracket', image: '/part-2.webp', material: 'ABS', use: 'Functional parts', color: '#343638' },
  { name: 'Spur gear', image: '/part-3.webp', material: 'NYLON', use: 'Mechanical parts', color: '#ff5512' },
]
const materials: Record<string, string> = {
  PLA: 'An economical choice for design models, visual prototypes and decorative pieces. Keep away from high heat.',
  PETG: 'Tough and moisture resistant. A good fit for enclosures, brackets and everyday parts.',
  ABS: 'Heat-resistant plastic for rigid housings and functional prototypes.',
  TPU: 'A flexible, rubber-like material for grips, soft feet and impact protection.',
  NYLON: 'Wear-resistant plastic for moving parts, hinges and gears.',
  RESIN: 'Captures intricate surfaces and small details in miniatures and presentation models.',
}
const colors = {Orange:'#ff5512', Cobalt:'#2440d9', Sand:'#e2d7bf', Carbon:'#343638', Sage:'#76947a', White:'#ffffff'}
const links = [['AI design','/studio?account=1'], ['Print studio','#pricing'], ['Materials','#materials'], ['Filament','/filament'], ['How it works','#process'], ['Admin','/admin']]
const steps = [
  [Scan, 'Inspect your file', 'Drop in a model or try the sample. Rotate it and move the section slider to inspect the geometry.'],
  [Layers3, 'Configure your part', 'Compare materials, pick a surface finish and adjust infill and quantity. Check the dimensions before pricing.'],
  [FileDown, 'Approve your quote', 'Send a request in the client portal. Check the final total or request changes. Production starts after approval and full payment.'],
] as const
const faqs = [
  ['What files can I use?', 'Upload one STL, OBJ, STEP or STP file up to 100 MB. Simplify very detailed models to 500,000 triangles or fewer. For assemblies, export each printable part separately.'],
  ['How is my estimate calculated?', 'The estimate includes a ₹50 setup fee plus a volume-based material charge adjusted for infill, finish and quantity. We approximate the outer walls as 20% of solid volume. Resin is priced as solid. Supports, finishing labour and shipping can affect the final quote.'],
  ['What if I don’t know the volume?', 'Choose Review without volume. You can configure your print and save the specifications without a price. If you have a CAD measurement, enter the solid volume in cm³ instead.'],
  ['Does uploading my model place an order?', 'No. The studio runs locally in your browser. It does not send your model or place an order. Sign in to the client portal to send a quote request. The team will contact you for the model.'],
]

export default function LandingPage() {
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [design, setDesign] = useState(false)
  const [material, setMaterial] = useState('PLA')
  const [color, setColor] = useState(colors.Orange)
  const [finish, setFinish] = useState('STANDARD')
  const [quantity, setQuantity] = useState(1)
  const [infill, setInfill] = useState(20)
  const [selection, setSelection] = useState<SelectedModel | null>(null)
  const [reviewing, setReviewing] = useState(false)
  const volume = selection?.volume
  const price = (type: string) => volume ? calculateEstimate({material:type, finish, infill, quantity, volumeCm3:volume}) : null
  const estimate = reviewing ? price(material) : null
  const colorName = Object.keys(colors).find(name => colors[name as keyof typeof colors] === color)

  return (
    <main className={s.studio} id="top">
      <header className={s.header}>
        <div className={s.wrap}>
          <Brand/>
          <nav id="navigation" className={open ? s.open : ''}>
            {links.map(([label, href]) => <a key={label} href={href} onClick={() => setOpen(false)}>{label}</a>)}
          </nav>
          <div className={s.account}>
            <a href="/login">Client login</a>
            <a href="#pricing" className={s.dark}>Get a quote <ArrowUpRight size={17}/></a>
            <button className={s.menu} aria-label="Toggle navigation" aria-expanded={open} aria-controls="navigation" onClick={() => setOpen(!open)}>
              {open ? <X/> : <Menu/>}
            </button>
          </div>
        </div>
      </header>
      <section className={s.hero}>
        <div className={s.wrap}>
          <div className={s.copy}>
            <p className={s.eyebrow}>SliceDynamics V2 · Made in India</p>
            <h1>From idea to<br/><span>real part.</span></h1>
            <p className={s.intro}>Get a print estimate from your model or turn a description into a part with Claude. We review every design before printing.</p>
            <div className={s.tabs}>
              <button aria-pressed={!design} onClick={()=>setDesign(false)}>Upload a model</button>
              <button aria-pressed={design} onClick={()=>setDesign(true)}>Design with AI</button>
            </div>
            <div hidden={design}>
              <button className={s.drop} onClick={() => {document.getElementById('pricing')?.scrollIntoView();input.current?.click()}}>
                <Upload size={24}/><span>Upload 3D file<small>STL, OBJ, STEP · Up to 100 MB</small></span><ArrowUpRight/>
              </button>
              <a className={s.note} href="/studio">Prefer manual CAD? Open the free studio →</a>
            </div>
            <form hidden={!design} onSubmit={e=>{
              e.preventDefault()
              const brief=String(new FormData(e.currentTarget).get('brief')).trim()
              if (brief.length<3)return
              try{ sessionStorage.setItem('sd-design-brief',brief) }catch{window.alert('Browser storage unavailable. Open the AI design link and paste your brief there.');return}
              location.assign('/studio?account=1')
            }}>
              <textarea aria-label="Describe your part" name="brief" required minLength={3} maxLength={1200} placeholder="A 100 × 60 mm mounting plate with four 5 mm holes…" />
              <button className={s.orange}>Continue to studio <ArrowRight size={17}/></button>
              <small className={s.note}>Sign in to review your brief. Asking Claude uses 1 credit.</small>
            </form>
          </div>
          <LayerDemo/>
        </div>
      </section>

      <div className={s.rail}><div className={s.wrap}>
        <a href="/studio"><b>01</b> Manual CAD <ArrowUpRight aria-hidden="true" className="inline-block" size={14}/></a>
        <a href="/new-order"><b>02</b> Request a quote <ArrowUpRight aria-hidden="true" className="inline-block" size={14}/></a>
        <a href="/dashboard"><b>03</b> My orders <ArrowUpRight aria-hidden="true" className="inline-block" size={14}/></a>
        <a href="/dashboard?join=1#partners"><b>04</b> Print with us <ArrowUpRight aria-hidden="true" className="inline-block" size={14}/></a>
      </div></div>
      <section id="pricing" className={s.pricing}>
        <div className={s.wrap}>
          <p className={s.eyebrow}>Print studio</p>
          <h2>Design & estimate<span>.</span></h2>
          <div className={s.workbench}>
            <div className={s.file}>
              <ModelInput material={setMaterial} inputRef={input} color={color} onChange={value => {setSelection(value);setReviewing(false)}}/>
              <p className={s.privacy}><LockKeyhole size={15}/> Your model stays on this device.</p>
            </div>
            <div className={s.panel}>
              <h3>Material</h3>
              <div className={s.choices}>
                {Object.keys(materials).map(m => (
                  <button key={m} disabled={m==='RESIN'} aria-pressed={material === m} onClick={() => setMaterial(m)}>
                    {m === 'RESIN' ? 'SLA · Soon' : m}{m !== 'RESIN' && reviewing && volume && <small>{formatCurrency(price(m)!)}</small>}
                  </button>
                ))}
              </div>
              <p aria-live="polite">{materials[material]}</p>
              <div className={s.row}>Colour
                <div className={s.swatches}>{Object.entries(colors).map(([name,hex]) =>
                  <button key={name} aria-label={name} title={name} aria-pressed={hex===color} style={{background:hex}} onClick={() => setColor(hex)}/>
                )}</div>
              </div>
              <label className={s.row}>Finish
                <select value={finish} onChange={e => setFinish(e.target.value)}>
                  {Object.keys(FINISH_MULTIPLIERS).map(f => <option key={f} value={f}>{f[0]+f.slice(1).toLowerCase()}</option>)}
                </select>
              </label>
              {material !== 'RESIN' ? <label className={s.row}>Infill {infill}%
                <input type="range" min="10" max="100" step="5" value={infill} onChange={e => setInfill(+e.target.value)}/>
              </label> : <p>Resin is estimated as solid.</p>}
              <div className={s.row}>Quantity
                <div className={s.counter}>
                  <button aria-label="Decrease quantity" disabled={quantity === 1} onClick={() => setQuantity(quantity - 1)}><Minus size={16}/></button>
                  {quantity}
                  <button aria-label="Increase quantity" disabled={quantity >= 1000} onClick={() => setQuantity(quantity + 1)}><Plus size={16}/></button>
                </div>
              </div>
              {!selection ? <p>Choose a model and confirm any measured volume to continue.</p> : !reviewing ? (
                <button className={s.orange} onClick={() => setReviewing(true)}>
                  {volume === null ? 'Review without volume' : 'Calculate estimate'} <ArrowRight size={18}/>
                </button>
              ) : <>
                {estimate !== null && <div className={s.total}>Estimated total <output>{formatCurrency(estimate)}</output></div>}
                <QuoteReview file={selection.name} {...{material,finish,quantity,infill,estimate,volume}} color={colorName}/>
                <ContinueQuote className={s.orange} draft={{selection,material,finish,color,quantity,infill}}/>
              </>}
            </div>
          </div>
          <div className="mt-5 empty:hidden"><Briefs hideEmpty/></div>
        </div>
      </section>
      <section className={s.wrap + ' ' + s.gallery} id="materials">
        <div className={s.heading}>
          <h2>Explore materials<span>.</span></h2>
          <a href="#pricing">Compare options <ArrowUpRight size={17}/></a>
        </div>
        <div className={s.tiles}>
          {parts.slice(1).map(item => (
            <a key={item.name} href="#pricing" onClick={() => {setColor(item.color); setMaterial(item.material)}}>
              <div><Image unoptimized src={item.image} width={627} height={627} alt={item.name}/><ArrowUpRight size={32}/></div>
              <h3>{item.material}</h3>
              <p>{item.use}</p>
            </a>
          ))}
        </div>
      </section>

      <section className="bg-neutral-950 text-white py-16">
        <div className={s.wrap + ' grid gap-10 md:grid-cols-2 items-center'}>
          <div>
            <p className="font-mono text-orange-400 text-xs tracking-widest mb-5">/// WORKSHOP SETUP</p>
            <h2 className="text-4xl tracking-tighter font-semibold">Neptune 4 Plus<span className="text-orange-500">.</span></h2>
            <p className="text-neutral-300 my-5 max-w-md">Print capacity is being prepared. Request a feasibility review before committing to any production or delivery dates.</p>
            <a className="inline-flex bg-white text-black rounded-xl px-5 py-3 font-semibold" href="/dashboard">Track my prints <ArrowUpRight aria-hidden="true" className="inline-block" size={14}/></a>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {['320 × 320 mm','385 mm','FDM','SLA'].map((value,i)=><div key={value} className="bg-neutral-900 rounded-xl border border-white/15 p-4 md:p-6">
              <p className="text-neutral-400 text-sm mb-3">{['Print bed','Build height','Setup pending','Coming soon'][i]}</p>
              <strong className="text-xl md:text-2xl tracking-tight">{value}</strong>
            </div>)}
          </div>
        </div>
      </section>
      <section id="process" className={s.wrap + ' ' + s.process}>
        <h2>How it works<span>.</span></h2>
        <ol>{steps.map(([Icon,title,detail],i) => (
          <li key={title}><div><Icon size={28} strokeWidth={1.6}/>0{i+1}</div><h3>{title}</h3><p>{detail}</p></li>
        ))}</ol>
      </section>
      <section id="faq" className={s.wrap + ' ' + s.faq}>
        <h2>FAQs<span>.</span></h2>
        <div>{faqs.map(([q,a]) => <details key={q}><summary>{q}<ChevronDown size={18}/></summary><p>{a}</p></details>)}</div>
      </section>
      <footer className={s.footer}>
        <div className={s.wrap}><Brand/><a href="/dashboard">Client portal <ArrowUpRight aria-hidden="true" className="inline-block" size={14}/></a><a href="/admin">Admin console <ArrowUpRight aria-hidden="true" className="inline-block" size={14}/></a><a href="#top">Back to top ↑</a></div>
      </footer>
    </main>
  )
}
