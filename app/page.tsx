'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { ArrowUpRight, ArrowDown, Box, Layers, SlidersHorizontal, Truck, Menu, X, Plus, Minus, Scan } from 'lucide-react'
import { FINISH_MULTIPLIERS, calculateEstimate, formatCurrency } from '@/lib/utils'
import QuoteReview from '@/app/quote-review'
import ModelInput, { type SelectedModel } from './model-input'
import Brand from './brand'
import styles from './studio.module.css'

const colors = [
  { name: 'Volt', color: '#c0ff18', filter: 'none' },
  { name: 'Orange', color: '#ff7333', filter: 'hue-rotate(-55deg) saturate(1.6) brightness(.85)' },
  { name: 'Blue', color: '#6c99ff', filter: 'hue-rotate(146deg) brightness(.83)' },
  { name: 'Pearl', color: '#efefeb', filter: 'grayscale(1)' },
]
const steps = [
  { icon: Box, title: 'Choose a model', detail: 'STL, OBJ or STEP up to 100 MB' },
  { icon: Layers, title: 'Pick a material', detail: 'Six options from PLA to nylon' },
  { icon: SlidersHorizontal, title: 'Set the finish', detail: 'Choose texture, colour and infill' },
  { icon: Truck, title: 'Track your print', detail: 'Follow each stage in your dashboard' },
]
const materials: Record<string, string> = {
  PLA: 'A good starting point for concept models and display pieces.',
  ABS: 'Heat-resistant plastic for housings and functional prototypes.',
  RESIN: 'Fine details for miniatures and intricate surfaces.',
  PETG: 'Tough and moisture-resistant for brackets and enclosures.',
  TPU: 'Flexible, rubber-like material for grips and bumpers.',
  NYLON: 'Wear-resistant material for moving parts and gears.',
}
const links = [['How it works', '#process'], ['Materials', '#materials'], ['Pricing', '#pricing']]

export default function LandingPage() {
  const [open, setOpen] = useState(false)
  const [sample, setSample] = useState(colors[0])
  const [material, setMaterial] = useState('PLA')
  const [finish, setFinish] = useState('STANDARD')
  const [quantity, setQuantity] = useState(1)
  const [infill, setInfill] = useState(20)
  const [selection, setSelection] = useState<SelectedModel | null>(null)
  const volume = selection?.volume ?? null
  const [reviewing, setReviewing] = useState(false)
  const estimate = !reviewing || volume === null ? null : calculateEstimate({ material, finish, infill, quantity, volumeCm3: volume })

  return (
    <main className={styles.studio}>
      <header className={styles.header}>
        <Brand />
        <nav id="navigation" className={open ? styles.open : ''}>
          {links.map(([label, href]) => <a key={label} href={href} onClick={() => setOpen(false)}>{label}</a>)}
        </nav>
        <div className="flex items-center gap-5 text-sm font-medium">
          <Link href="/login">Sign in</Link>
          <Link className={styles.signup} href="/register">Get started <ArrowUpRight size={17}/></Link>
          <button className={styles.menu} aria-label="Toggle navigation" aria-expanded={open} aria-controls="navigation" onClick={() => setOpen(!open)}>
            {open ? <X/> : <Menu/>}
          </button>
        </div>
      </header>

      <section className={styles.hero}>
        <div>
          <p className={styles.kicker}><span/> On-demand 3D printing</p>
          <h1>Your vision.<br/><em>3D printed.</em></h1>
          <p className={styles.intro}>Turn your 3D files into real parts. Choose your material, get an instant estimate and track your print from start to finish.</p>
          <div className={styles.actions}>
            <a href="#pricing">Get an estimate <ArrowUpRight size={20}/></a>
            <a href="#process">How it works <ArrowDown size={17}/></a>
          </div>
        </div>
        <figure className={styles.stage}>
          <div className={styles.frame}>
            <Plus/><Plus/><Plus/><Plus/>
            <Image priority unoptimized width={1254} height={1254} src="/gyroid.webp" alt={sample.name + ' gyroid lattice cube'} style={{filter: sample.filter}}/>
          </div>
          <figcaption>
            <span><Scan size={17}/> Gyroid cube</span>
            <div role="group" aria-label="Preview colour">
              {colors.map(c => <button key={c.name} aria-label={c.name} title={c.name} aria-pressed={sample === c} onClick={() => setSample(c)}><i style={{background: c.color}}/></button>)}
            </div>
          </figcaption>
        </figure>
      </section>

      <ol id="process" className={styles.steps}>
        {steps.map(({icon: Icon, title, detail}) => (
          <li key={title}><Icon size={28} strokeWidth={1.6}/><div><strong>{title}</strong><p>{detail}</p></div></li>
        ))}
      </ol>

      <section id="pricing" className={styles.pricing}>
        <div id="materials">
          <p className={styles.kicker}><span/> Material guide</p>
          <h2>Price your print.</h2>
          <div className={styles.choices}>
            {Object.keys(materials).map(m => <button key={m} aria-pressed={material === m} onClick={() => setMaterial(m)}>{m}</button>)}
          </div>
          <p aria-live="polite">{materials[material]}</p>
        </div>
        <div className={styles.panel}>
          <ModelInput onChange={value => { setSelection(value); setReviewing(false) }}/>
          <div className="mt-5">Material <strong>{material}</strong></div>
          {material !== 'RESIN' ? <label>Infill {infill}%
            <input type="range" min="10" max="100" step="5" value={infill} onChange={e => setInfill(Number(e.target.value))}/>
          </label> : <p>Resin is estimated as solid.</p>}
          <label>Finish
            <select value={finish} onChange={e => setFinish(e.target.value)}>
              {Object.keys(FINISH_MULTIPLIERS).map(f => <option key={f} value={f}>{f[0] + f.slice(1).toLowerCase()}</option>)}
            </select>
          </label>
          <div>Quantity
            <div className="flex gap-4 items-center">
              <button aria-label="Decrease quantity" disabled={quantity === 1} onClick={() => setQuantity(quantity - 1)}><Minus size={16}/></button>
              {quantity}
              <button aria-label="Increase quantity" disabled={quantity >= 1000} onClick={() => setQuantity(quantity + 1)}><Plus size={16}/></button>
            </div>
          </div>
          {!selection ? <p>Choose a model and confirm any measured volume to continue.</p> : !reviewing ? (
            <button className="w-full text-primary font-semibold" onClick={() => setReviewing(true)}>
              {volume === null ? 'Review without volume →' : 'Calculate estimate'}
            </button>
          ) : estimate === null ? (
            <QuoteReview file={selection.name} {...{ material, finish, quantity, infill }}/>
          ) : <>
            <div>Estimated total <output>{formatCurrency(estimate)}</output></div>
            <p>Indicative only. Includes ₹50 setup and approximate material usage. Supports, shipping and final review may change the quote.</p>
          </>}
          {selection && reviewing && <Link href="/register">Create an account <ArrowUpRight size={18}/></Link>}
        </div>
      </section>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t py-8"><Brand/><Link href="/dashboard">My dashboard ↗</Link></footer>
    </main>
  )
}
