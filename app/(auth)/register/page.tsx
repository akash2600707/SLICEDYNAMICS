'use client'
import { destination } from '@/lib/destination'
import { useState } from 'react'
import { authenticate } from '../actions'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function RegisterPage({ searchParams }: { searchParams: { next?: string } }) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const router = useRouter()
  const [notice, setNotice] = useState('')

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    setNotice('')
    try {
      const result = await authenticate({ email, password, name })
      if ('error' in result) setError(result.error ?? 'Account request failed.')
      else if (result.confirm) setNotice('Check your email to confirm your account, then sign in.')
      else {
        router.replace(destination(searchParams.next))
        router.refresh()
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
          <h1 className="text-4xl font-semibold tracking-tighter">Create your account</h1>
          <p className="text-muted-foreground mt-1">Organise your prints and check order status</p>
        </div>
        <div className="bg-card">
          {searchParams.next === 'studio' && <p className="text-sm bg-orange-50 rounded-lg p-3 mb-4">Keep the studio tab open to continue with your model after sign-in.</p>}
          <form onSubmit={handleRegister} className="space-y-4">
            {notice && <p role="status" className="text-primary text-sm">{notice}</p>}
            {error && (
              <div role="alert" className="bg-destructive/10 border border-destructive/30 text-destructive text-sm px-4 py-3 rounded-lg">
                {error}
              </div>
            )}
            <div>
              <label className="text-sm font-medium mb-1.5 block" htmlFor="text">Full Name</label>
              <input
                id="text" type="text" autoComplete="name"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Your full name"
                required
                className="w-full bg-background border border-border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-primary transition-colors"
              />
            </div>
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
                id="password" type="password" autoComplete="new-password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Min. 8 characters"
                minLength={8}
                required
                className="w-full bg-background border border-border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-primary transition-colors"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary text-primary-foreground py-2.5 rounded-lg font-semibold text-sm hover:bg-primary/90 transition-colors disabled:opacity-50 mt-2"
            >
              {loading ? 'Creating account...' : 'Create Account'}
            </button>
          </form>
          <p className="text-center text-sm text-muted-foreground mt-6">
            Already have an account?{' '}
            <Link href={{pathname:'/login', query:searchParams.next ? {next:searchParams.next} : {}}} className="text-primary hover:underline">Sign in</Link>
          </p>
        </div>
      </div>
  )
}
