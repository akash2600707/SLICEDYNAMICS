'use client'
import { useEffect, useRef, useState } from 'react'
import type { Blueprint } from '@/lib/blueprint'

export type Transfer = { spec: Blueprint; quantity: number; notes: string; delivery: string }

export default function TransferDesign({ draft }: { draft: Transfer | null }) {
  const cleanup = useRef<() => void>()
  const [notice, setNotice] = useState('')
  useEffect(() => () => cleanup.current?.(), [])
  function start() {
    if (!draft) return
    cleanup.current?.()
    const origin = process.env.NEXT_PUBLIC_PORTAL_ORIGIN!
    const tab = window.open(origin + '/studio', '_blank')
    if (!tab) {
      setNotice('Allow a new tab to continue with this design.')
      return
    }
    setNotice('Keep this tab open until your design appears in the client portal.')
    function receive(e: MessageEvent) {
      if (e.origin !== origin || e.source !== tab) return
      if (e.data === 'studio:ready') tab?.postMessage({ type: 'studio:draft', draft }, origin)
      if (e.data === 'studio:received') {
        setNotice('Design transferred. Review and save it in the client portal.')
        cleanup.current?.()
      }
    }
    window.addEventListener('message', receive)
    const timer = setTimeout(() => {
      setNotice('Transfer not confirmed. Your draft is still here. Retry after signing in.')
      cleanup.current?.()
    }, 120000)
    cleanup.current = () => {
      clearTimeout(timer)
      window.removeEventListener('message', receive)
    }
  }
  return (
    <>
      <button disabled={!draft} onClick={start}>
        Continue in client portal →
      </button>
      <small role="status">
        {notice ||
          'Sign in to save, use available AI tools or request a print. Your model parameters and print notes transfer to the portal tab.'}
      </small>
    </>
  )
}
