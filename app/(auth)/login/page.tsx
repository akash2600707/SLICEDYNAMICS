'use client'
import { destination } from '@/lib/destination'
import { useState } from 'react'
import { authenticate } from '../actions'
import Link from 'next/link'

export default function LoginPage({ searchParams }: { searchParams: { portal?: string, next?: string } }) {
  const admin = searchParams.portal === 'admin'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState('')

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    setNotice('')
    try {
      const result = await authenticate({ email, password })
      if ('error' in result) setError(result.error ?? 'Account request failed.')
      else if (result.confirm) setNotice('Check your email to confirm your account, then sign in.')
      else {
        window.location.replace(admin ? '/admin' : destination(searchParams.next))
      }
    } catch {
      setError('Could not reach the site. Check your connection and retry.')
    } finally {
      setLoading(false)
    }
  }

  return (
      <div className="w-full max-w-md">
        <div className="mb-8">
          <nav className="grid grid-cols-2 p-1 bg-background rounded-xl text-sm text-center font-semibold mb-8">
            <Link href="/login" aria-current={!admin ? 'page' : undefined} className="p-3 rounded-lg aria-[current=page]:bg-white aria-[current=page]:shadow-sm">Client portal</Link>
            <Link href="/login?portal=admin" aria-current={admin ? 'page' : undefined} className="p-3 rounded-lg aria-[current=page]:bg-neutral-900 aria-[current=page]:text-white">Admin console</Link>
          </nav>
          <h1 className="text-4xl font-semibold tracking-tighter">{admin ? 'Admin sign in' : 'Client sign in'}</h1>
          <p className="text-muted-foreground mt-1">{admin ? 'Staff access only. Manage quotes and production.' : 'Request quotes and track your prints.'}</p>
        </div>
        <div className="bg-card">
          {searchParams.next === 'studio' && <p className="text-sm bg-orange-50 rounded-lg p-3 mb-4">Keep the studio tab open to continue with your model after sign-in.</p>}
          <form onSubmit={handleLogin} className="space-y-4">
            {notice && <p role="status" className="text-primary text-sm">{notice}</p>}
            {error && (
              <div role="alert" className="bg-destructive/10 border border-destructive/30 text-destructive text-sm px-4 py-3 rounded-lg">
                {error}
              </div>
            )}
            <div>
              <label className="text-sm font-medium mb-1.5 block" htmlFor="email">Email</label>
              <input
                id="email" type="email" autoComplete="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="w-full bg-background border border-border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-primary transition-colors"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-1.5 block" htmlFor="password">Password</label>
              <input
                id="password" type="password" autoComplete="current-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full bg-background border border-border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-primary transition-colors"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary text-primary-foreground py-2.5 rounded-lg font-semibold text-sm hover:bg-primary/90 transition-colors disabled:opacity-50 mt-2"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>
          {!admin && <p className="text-center text-sm text-muted-foreground mt-6">
            Don&apos;t have an account?{' '}
            <Link href={{pathname:'/register', query:searchParams.next ? {next:searchParams.next} : {}}} className="text-primary hover:underline">Create one</Link>
          </p>}
        </div>
      </div>
  )
}
