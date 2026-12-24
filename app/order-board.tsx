'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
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
function Controls({ order }: { order: PrintOrder }) {
  const [price, setPrice] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const router = useRouter()
  const choices = transitions[order.status]
  async function change(to: PrintOrder['status']) {
    if (to === 'PAID' && !confirm('Has the full payment been received outside SliceDynamics?')) return
    if (to === 'CANCELLED' && !confirm('Cancel this request permanently?')) return
    setBusy(true)
    setError('')
    try {
      const res = await fetch('/api/quotes', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: order.id, from: order.status, to, price: to === 'QUOTE_SENT' ? Number(price) : undefined }),
      })
      if (!res.ok) setError((await res.json()).error)
      else router.refresh()
    } catch { setError('Check the queue before retrying.') }
    finally { setBusy(false) }
  }
  if (!choices.length) return null
  return <fieldset disabled={busy} className="flex flex-wrap gap-3 items-center text-sm font-semibold pt-4 border-t">
    {choices.includes('QUOTE_SENT') && <label>Final total (₹)
      <input type="number" min="0.01" max="1000000000" step="0.01" placeholder="0.00" value={price}
        onChange={e => setPrice(e.target.value)} className="ml-2 border rounded-lg w-32 px-3 py-2"/>
    </label>}
    {choices.map(to => <button key={to} disabled={to === 'QUOTE_SENT' && !(Number(price) > 0)}
      className={'rounded-lg px-4 py-2 disabled:opacity-40 ' + (to === 'CANCELLED' ? 'text-destructive' : 'bg-neutral-900 text-white hover:bg-primary')}
      onClick={() => change(to)}>{actions[to]}</button>)}
    {error && <p className="text-destructive" role="alert">{error}</p>}
  </fieldset>
}

export default function OrderBoard({ orders, admin = false }: { orders: PrintOrder[] | null, admin?: boolean }) {
  const router = useRouter()
  const [filter, setFilter] = useState('All')
  const [query, setQuery] = useState('')
  const matches = (o: PrintOrder, f: string) => f === 'All' || stage(o.status) === f
  const visible = orders?.filter(o => matches(o, filter) &&
    [o.orderNumber, o.user?.email, o.material, o.notes, ORDER_STATUS_LABELS[o.status]].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  return <section className="rounded-2xl border bg-white p-5 md:p-8 space-y-6 shadow-sm">
    <div className="flex items-center gap-4 flex-wrap">
      <h2 className="font-semibold tracking-tight text-2xl mr-auto">{admin ? 'Order queue' : 'My requests & orders'}</h2>
      <label className="flex items-center gap-2 border px-3 py-2 rounded-lg text-sm max-w-full">
        <Search size={16}/><input type="search" aria-label="Search orders" value={query} onChange={e => setQuery(e.target.value)}
          className="min-w-0" placeholder={admin ? 'Order, client or material' : 'Order, model or material'}/>
      </label>
      <button aria-label="Refresh orders" onClick={() => router.refresh()} className="border rounded-lg p-2"><RefreshCw size={17}/></button>
    </div>
    {orders && <div className="flex flex-wrap gap-2">
      {filters.map(f => <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}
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
            <span className="text-xs font-semibold bg-orange-50 text-orange-900 rounded-full px-3 py-2">{ORDER_STATUS_LABELS[o.status]}</span>
            <ChevronDown size={17} className="group-open:rotate-180"/>
          </summary>
          <div className="bg-stone-50 rounded-xl p-5 mb-5 space-y-4 text-sm break-words">
            <p className="font-mono text-xs">#{o.orderNumber}</p>
            <p>{o.infill}% infill · {o.color} · {o.finish.toLowerCase()} finish</p>
            {o.notes && <p className="whitespace-pre-wrap">{o.notes}</p>}
            {admin ? <>
              <a className="block text-primary underline" href={'mailto:' + encodeURIComponent(o.user.email).replace('%40','@')}>Contact client</a>
              <Controls order={o}/>
            </> : <p className="border-t pt-4 font-medium">{hints[o.status]}</p>}
          </div>
        </details>
      })}</div>}
  </section>
}
