'use client'

import { useEffect, useState } from 'react'
import { Download, FileText, Trash2 } from 'lucide-react'

type Brief = { file: string, text: string, date: string }
const storageKey = 'slicedynamics.briefs.v1'
function read(): Brief[] {
  const records = JSON.parse(localStorage.getItem(storageKey) || '[]')
  if (!Array.isArray(records)) throw new Error('Invalid print details')
  return records.filter(record => record && ['file','text','date'].every(key => typeof record[key] === 'string'))
}
function download(text: string) {
  const url = URL.createObjectURL(new Blob([text], {type: 'text/plain;charset=utf-8'}))
  const link = document.createElement('a')
  link.href = url
  link.download = 'SliceDynamics-print-details.txt'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function BriefActions({ file, text }: { file: string, text: string }) {
  const [saved, setSaved] = useState('')
  const [error, setError] = useState(false)
  function save() {
    try {
      const next = [{ file, text, date: new Date().toISOString() }, ...read().filter(item => item.text !== text)]
      localStorage.setItem(storageKey, JSON.stringify(next))
      setSaved(text)
      window.dispatchEvent(new Event('briefs-changed'))
      setError(false)
    } catch { setError(true) }
  }

  return <div className="flex flex-wrap gap-2 text-sm">
    <button type="button" onClick={() => download(text)} className="rounded-lg bg-foreground text-background px-4 py-3 font-medium">Download print details</button>
    <button type="button" onClick={save} disabled={saved === text} className="rounded-lg border bg-white px-4 py-3 font-medium">{saved === text ? 'Saved on this browser' : 'Save on this browser'}</button>
    <p className="text-xs text-muted-foreground">Saved details are visible to anyone using this browser. No model file is stored.</p>
    {error && <p role="alert">Storage unavailable. Download a copy instead.</p>}
  </div>
}

export function Briefs({ hideEmpty = false }: { hideEmpty?: boolean }) {
  const [items, setItems] = useState<Brief[]>([])
  const [error, setError] = useState(false)
  useEffect(() => {
    function refresh() {
      try { setItems(read()); setError(false) } catch { setError(true) }
    }
    refresh()
    window.addEventListener('storage', refresh)
    window.addEventListener('briefs-changed', refresh)
    return () => {
      window.removeEventListener('storage', refresh)
      window.removeEventListener('briefs-changed', refresh)
    }
  }, [])
  function remove(date: string) {
    try {
      const next = read().filter(item => item.date !== date)
      localStorage.setItem(storageKey, JSON.stringify(next))
      setItems(next)
    } catch { setError(true) }
  }
  if (hideEmpty && !items.length) return null
  return <section className="bg-white border rounded-2xl p-6 md:p-10">
    <h2 className="text-2xl font-semibold tracking-tight">Saved print briefs</h2>
    <p className="text-sm text-muted-foreground mb-6 mt-1">Only on this browser · Shared across accounts on this device</p>
    {error ? <p>Browser storage is unavailable.</p> : items.length === 0 ?
      <div className="border-t py-10 text-center"><FileText className="mx-auto text-primary mb-3"/><p>No briefs saved yet</p>
        <a href="/#pricing" className="text-primary font-medium text-sm">Start in the print studio →</a></div> :
      items.map(item => <details key={item.date} className="border-t py-4">
        <summary className="break-all cursor-pointer font-semibold">{item.file} <span className="text-muted-foreground font-normal text-xs">{new Date(item.date).toLocaleDateString()}</span></summary>
        <pre className="whitespace-pre-wrap break-words text-sm my-5">{item.text}</pre>
        <div className="flex gap-4 text-sm">
          <button className="flex gap-2 items-center" onClick={() => download(item.text)}><Download size={16}/>Download</button>
          <button className="flex gap-2 items-center text-destructive" onClick={() => remove(item.date)}><Trash2 size={16}/>Remove</button>
        </div>
      </details>)}
  </section>
}
