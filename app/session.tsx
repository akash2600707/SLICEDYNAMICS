'use client'
import { useEffect, useState } from 'react'
import type { PrintOrder } from '@/lib/orders'
import type { usage } from '@/lib/usage'

type Session = {
  email: string
  admin: boolean
  orders: PrintOrder[] | null
  stats: Awaited<ReturnType<typeof usage>>
}

export function useSession(page: 'admin' | 'dashboard' | 'order' | 'cad') {
  const [user, set] = useState<Session>()
  const [error, fail] = useState(false)
  useEffect(() => {
    let current = 0
    async function refresh() {
      const ticket = ++current
      try {
        const res = await fetch('/api/session' + (['admin', 'dashboard'].includes(page) ? '?orders=1' : ''), {
          cache: 'no-store',
        })
        if (ticket !== current) return
        const params = new URLSearchParams(location.search)
        if (res.status === 401) {
          const next =
            page === 'order' && params.get('studio') === '1'
              ? 'studio'
              : page === 'dashboard' && params.get('join') === '1'
                ? 'partners'
                : page
          location.replace(page === 'admin' ? '/login?portal=admin' : '/login?next=' + next)
          return
        }
        if (!res.ok) throw Error()
        const data: Session = await res.json()
        if (ticket !== current) return
        if (data.admin && page !== 'admin') return location.replace('/admin')
        if (!data.admin && page === 'admin') return location.replace('/dashboard?access=client')
        set(data)
        fail(false)
      } catch {
        if (ticket === current) fail(true)
      }
    }
    void refresh()
    window.addEventListener('orders-changed', refresh)
    return () => {
      current++
      window.removeEventListener('orders-changed', refresh)
    }
  }, [page])
  return { user, error }
}
export function Waiting({ error }: { error: boolean }) {
  return (
    <main className="p-8 max-w-lg mx-auto" role="status">
      {error ? (
        <>
          <p>Account service unavailable. Please try again later.</p>
          <button className="underline" onClick={() => location.reload()}>
            Retry
          </button>{' '}
          · <a href="/">Print studio</a>
        </>
      ) : (
        'Checking account…'
      )}
    </main>
  )
}
export function useQuery() {
  const [query, update] = useState<Record<string, string>>({})
  useEffect(() => update(Object.fromEntries(new URLSearchParams(location.search))), [])
  return query
}
