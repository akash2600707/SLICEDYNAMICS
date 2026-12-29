'use client'

import { useState } from 'react'
import { Box, ChevronDown, Search, RefreshCw, Inbox } from 'lucide-react'
import { formatCurrency, formatDate, ORDER_STATUS_LABELS } from '@/lib/utils'
import type { PrintOrder } from '@/lib/orders'
import { stage, transitions } from '@/lib/portal'

const filters = ['All', 'Review', 'Quoted', 'Production', 'Shipped', 'Closed']
const actions = {
  UNDER_REVIEW: 'Start review', QUOTE_SENT: 'Publish quote', PAID: 'Record payment',
  PRINTING: 'Start printing', QC: 'Send to QC', SHIPPED: 'Mark shipped',
  DELIVERED: 'Mark delivered', CANCELLED: 'Cancel request', SUBMITTED: 'Submit',
}
const hints = {
  SUBMITTED: 'Your specifications are in the review queue.',
  UNDER_REVIEW: 'The team is reviewing your print settings.',
  QUOTE_SENT: 'Your quote is ready. Arrange payment directly with the print team.',
  PAID: 'Payment recorded. Your print is in the production queue.',
  PRINTING: 'Your parts are being printed.', QC: 'Your parts are being checked.',
  SHIPPED: 'Your order is on its way.', DELIVERED: 'Delivery complete.',
  CANCELLED: 'This request is closed.',
}
function QuoteThread({ order, admin }: { order: PrintOrder, admin: boolean }) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const latest = order.history.at(-1)
  async function reply(decision: 'approved' | 'changes') {
    if (decision === 'approved' && !confirm('Approve this exact quote for ' + formatCurrency(latest!.price) + '?')) return
    setBusy(true)
    try {
      const res = await fetch('/api/quotes', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: order.id, version: order.updatedAt, decision, message }),
      })
      if (!res.ok) setError((await res.json()).error)
      else {
        const { email } = await res.json()
        if (email === 'failed') alert('Order updated. Email failed. Check the portal for the latest details.')
        window.dispatchEvent(new Event('orders-changed'))
      }
    } catch { setError('Check your connection and refresh.') }
    finally { setBusy(false) }
  }
  return <>
    {order.history.map((v,i) => <div key={v.issued} className="bg-white rounded-xl border p-4 space-y-2">
      <div className="flex flex-wrap justify-between font-semibold gap-2">
        <span>Quote {i+1} · {formatDate(v.issued)}</span><strong>{formatCurrency(v.price)}</strong>
      </div>
      <p className="whitespace-pre-wrap">{v.message}</p>
      <p className="text-primary font-medium">{v !== latest || order.status === 'CANCELLED' ? 'Archived · ' : ''}
        {{pending:'Awaiting approval',approved:'Approved',changes:'Changes requested'}[v.decision]} {v.responded && formatDate(v.responded)}</p>
      {v.feedback && <p className="whitespace-pre-wrap">Client · {v.feedback}</p>}
    </div>)}
    {!admin && order.online && order.status === 'QUOTE_SENT' && latest?.decision === 'approved' &&
      <button className="bg-primary text-white font-semibold rounded-xl p-3" disabled={busy} onClick={async()=>{
        if (!order.locked && !confirm('Opening payment locks this quote until the payment link is paid, cancelled or expired. Continue?')) return
        setBusy(true)
        try {
          const response = await fetch('/api/payment',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:order.id})})
          if (!response.ok) throw new Error()
          const result = await response.json()
          if (result.url) window.location.assign(result.url)
          else window.dispatchEvent(new Event('orders-changed'))
        } catch { alert('Unable to confirm payment. Refresh the order and check with staff before retrying.') }
        finally { setBusy(false) }
      }}>{order.locked ? 'Check or resume payment' : 'Pay in full with Razorpay'}</button>}
    {latest && admin && order.status === 'QUOTE_SENT' &&
      <a className="inline-block underline" href={'mailto:'+order.user.email+'?subject='+encodeURIComponent('SliceDynamics quote #'+order.orderNumber)+'&body='+encodeURIComponent('Quote '+order.history.length+' · '+formatCurrency(latest.price)+'\n'+latest.message+'\nSign in to your SliceDynamics client portal to review this quote.')}>Draft quote email ↗</a>}
    {!admin && order.status === 'QUOTE_SENT' && latest?.decision === 'pending' &&
      <fieldset disabled={busy} className="space-y-3">
        <textarea maxLength={1000} value={message} onChange={e=>setMessage(e.target.value)} className="w-full rounded-lg p-3 border" aria-label="Client feedback" placeholder="Questions or changes to this quote"/>
        <div className="flex gap-3 flex-wrap">
          <button className="bg-primary text-white px-4 py-3 rounded-lg" onClick={()=>reply('approved')}>Approve {formatCurrency(latest.price)}</button>
          <button className="border px-4 py-3 rounded-lg disabled:opacity-50" disabled={!message.trim()} onClick={()=>reply('changes')}>Request changes</button>
        </div>
        {error && <p role="alert">{error}</p>}
      </fieldset>}
  </>
}

function Controls({ order }: { order: PrintOrder }) {
  const [reviewed,check]=useState(false)
  const [price, setPrice] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const choices = [...transitions[order.status]].filter(to => to !== 'PAID' || order.history.at(-1)?.decision === 'approved')
  if (order.status === 'QUOTE_SENT') choices.unshift('QUOTE_SENT')
  async function change(to: PrintOrder['status']) {
    if (to === 'PAID' && !confirm('Has the full payment been received outside SliceDynamics?')) return
    if (to === 'CANCELLED' && !confirm('Cancel this request permanently?')) return
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/quotes', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: order.id, from: order.status, version: order.updatedAt, message, reviewed, to, price: to === 'QUOTE_SENT' ? Number(price) : undefined }),
      })
      if (!res.ok) setError((await res.json()).error)
      else {
        const { email } = await res.json()
        if (email === 'failed') alert('Order updated. Email failed. Check the portal for the latest details.')
        window.dispatchEvent(new Event('orders-changed'))
      }
    } catch { setError('Check the queue before retrying.') }
    finally { setBusy(false) }
  }
  if (order.locked && order.status === 'QUOTE_SENT') return <p>Razorpay checkout open. Cancel the link in Razorpay before revising this quote.</p>
  if (!choices.length) return null
  return <fieldset disabled={busy} className="flex flex-wrap gap-3 items-center text-sm font-semibold pt-4 border-t">
    {order.design && choices.includes('QUOTE_SENT') && <label className="w-full"><input type="checkbox" checked={reviewed} onChange={e=>check(e.target.checked)}/> I reviewed this design version, printer fit and material for production.</label>}
    {choices.includes('QUOTE_SENT') && <textarea maxLength={1000} aria-label="Quote details" placeholder="Lead time, shipping, cost breakdown or revision notes" className="border p-3 rounded-lg w-full font-normal" value={message} onChange={e=>setMessage(e.target.value)}/>}
    {choices.includes('QUOTE_SENT') && <label>Final total (₹)
      <input type="number" min="0.01" max="1000000000" step="0.01" placeholder="0.00" value={price}
        onChange={e => setPrice(e.target.value)} className="ml-2 border rounded-lg w-32 px-3 py-2"/>
    </label>}
    {choices.map(to => <button key={to} disabled={to === 'QUOTE_SENT' && (!(Number(price) > 0) || (!!order.design&&!reviewed))}
      className={'rounded-lg px-4 py-2 disabled:opacity-40 ' + (to === 'CANCELLED' ? 'text-destructive' : 'bg-neutral-900 text-white hover:bg-primary')}
      onClick={() => change(to)}>{to === 'QUOTE_SENT' && order.history.length ? 'Publish revision' : actions[to]}</button>)}
    {error && <p className="text-destructive" role="alert">{error}</p>}
  </fieldset>
}

export default function OrderBoard({ orders, admin = false }: { orders: PrintOrder[] | null, admin?: boolean }) {
  const [filter, setFilter] = useState('All')
  const [query, setQuery] = useState('')
  const matches = (o: PrintOrder, f: string) => f === 'All' || stage(o.status) === f
  const visible = orders?.filter(o => matches(o, filter) &&
    [o.orderNumber, o.user?.email, o.material, o.notes, ORDER_STATUS_LABELS[o.status]].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  return <section id="queue" className="rounded-2xl border bg-white p-5 md:p-8 space-y-6 shadow-sm">
    <div className="flex items-center gap-4 flex-wrap">
      <h2 className="font-semibold tracking-tight text-2xl mr-auto">{admin ? 'Order queue' : 'My requests & orders'}</h2>
      <label className="flex items-center gap-2 border px-3 py-2 rounded-lg text-sm max-w-full">
        <Search size={16}/><input type="search" aria-label="Search orders" value={query} onChange={e => setQuery(e.target.value)}
          className="min-w-0" placeholder={admin ? 'Order, client or material' : 'Order, model or material'}/>
      </label>
      <button aria-label="Refresh orders" onClick={() => window.dispatchEvent(new Event('orders-changed'))} className="border rounded-lg p-2"><RefreshCw size={17}/></button>
    </div>
    {orders && <div className="flex flex-wrap gap-2">
      {filters.map(f => <button id={"queue-"+f} key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}
        className="text-xs sm:text-sm rounded-lg py-2 px-3 font-medium bg-background aria-pressed:bg-neutral-900 aria-pressed:text-white">
        {f} <span className="ml-1 opacity-75">{orders.filter(o => matches(o, f)).length}</span>
      </button>)}
    </div>}
    {!orders ? <p role="alert">Orders unavailable. Try refreshing in a moment.</p> : !visible?.length ?
      <div className="text-center border-t pt-10 pb-6">
        <Inbox className="mx-auto text-primary mb-3" size={30}/>
        <h3 className="font-semibold">{orders.length ? 'No matching orders' : admin ? 'Queue is clear' : 'No requests yet'}</h3>
        <p className="text-muted-foreground text-sm mt-1">{orders.length ? 'Change your filter or search.' : admin ? 'New client requests will appear here for review.' : 'Start a quote request to track it here.'}</p>
      </div> :
      <div>{visible.map(o => {
        const price = o.quote?.confirmedPrice ?? o.quote?.estimatedPrice
        return <details key={o.id} className="border-t group">
          <summary className="flex flex-wrap gap-3 py-5 items-center cursor-pointer list-none text-sm">
            <span className="bg-background p-3 rounded-xl hidden sm:block"><Box size={21}/></span>
            <div className="mr-auto min-w-0 basis-48 flex-1">
              <p className="font-bold">{o.quantity} × {o.material} · {o.finish.toLowerCase()}</p>
              <p className="text-muted-foreground break-all text-xs mt-1">{admin && o.user?.email + ' · '}{formatDate(o.createdAt)} · #{o.orderNumber.slice(-8)}</p>
            </div>
            <span className="font-semibold">{price ? formatCurrency(price, o.quote?.currency) : 'Quote pending'}
              {!!price && !o.quote?.confirmedPrice && <small className="block text-muted-foreground">Estimate</small>}
            </span>
            <span className="text-xs font-semibold bg-orange-50 text-orange-900 rounded-full px-3 py-2">{o.status === 'QUOTE_SENT' && o.history.at(-1)?.decision === 'approved' ? 'Approved' : ORDER_STATUS_LABELS[o.status]}</span>
            <ChevronDown size={17} className="group-open:rotate-180"/>
          </summary>
          <div className="bg-stone-50 rounded-xl p-5 mb-5 space-y-4 text-sm break-words">
            <p className="font-mono text-xs">#{o.orderNumber}</p>
            <p>{o.infill}% infill · {o.color} · {o.finish.toLowerCase()} finish</p>
            {o.notes && <p className="whitespace-pre-wrap">{o.notes}</p>}
            <div className="flex flex-wrap gap-3 font-semibold text-primary">
              {o.design && <a className="underline" href={admin?'/api/studio?job='+o.id:'/studio?version='+o.design}>{admin?'Download engineering model':'Open studio version'}</a>}
              {o.files.map(f => <a className="underline break-all" key={f.id} href={'/api/models?id='+f.id}>Download {f.fileName}</a>)}
              {o.history.at(-1)?.decision === 'approved' && o.status !== 'CANCELLED' &&
                <a className="rounded-lg bg-neutral-900 text-white px-4 py-2" href={'/api/invoice?id='+o.id}>Download PDF · {o.status === 'QUOTE_SENT' ? 'Pro forma invoice' : 'Payment receipt'}</a>}
            </div>
            <QuoteThread key={String(o.updatedAt)} order={o} admin={admin}/>
            {admin ? <>
              <a className="block text-primary underline" href={'mailto:' + encodeURIComponent(o.user.email).replace('%40','@')}>Contact client</a>
              <Controls key={String(o.updatedAt)} order={o}/>
            </> : <p className="border-t pt-4 font-medium">{o.status === 'QUOTE_SENT' && o.history.at(-1)?.decision !== 'approved' ? 'Review the latest quote before payment.' : o.online && o.status === 'QUOTE_SENT' ? 'Full payment required before printing.' : hints[o.status]}</p>}
          </div>
        </details>
      })}</div>}
  </section>
}
