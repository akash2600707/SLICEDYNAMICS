'use client'
import { useEffect, useRef, useState } from 'react'
import type { Model } from '@/lib/mesh'

// null = no valid selection. A selected file may still need a manual quote.
export type SelectedModel = { name: string, volume: number | null }

export default function ModelInput({ onChange }: { onChange: (selection: SelectedModel | null) => void }) {
  const [model, setModel] = useState<Model>()
  const [scale, setScale] = useState(1)
  const [manual, setManual] = useState('')
  const [message, setMessage] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const worker = useRef<Worker>()
  useEffect(() => () => worker.current?.terminate(), [])
  const volume = model?.volume ? model.volume * scale ** 3 / 1000 : Number(manual)
  const needsQuote = !model?.volume && manual === ''
  function reset() {
    setConfirmed(false)
    onChange(null)
  }
  function select(file?: File) {
    worker.current?.terminate()
    worker.current = undefined
    reset()
    setModel(undefined)
    setManual('')
    setScale(1)
    if (!file || !file.size || file.size > 100 * 1024 * 1024 || !/\.(stl|obj|stp|step)$/i.test(file.name)) {
      setMessage('Select a non-empty STL, OBJ or STEP file up to 100 MB.')
      return
    }
    setMessage('Reading model…')
    const task = new Worker(new URL('./measure.worker.ts', import.meta.url))
    worker.current = task
    task.onmessage = ({data}) => {
      if (worker.current !== task) return
      setMessage(data.error || '')
      if (!data.error) {
        setModel(data)
        if (!data.volume) onChange({ name: data.name, volume: null })
      }
      task.terminate()
    }
    task.onerror = () => {
      if (worker.current === task) setMessage('Could not read this model. Try a smaller file.')
      task.terminate()
    }
    task.postMessage(file)
  }
  return (
    <section className="space-y-4 text-sm">
      <label className="block border border-dashed border-primary/60 rounded-xl p-5 cursor-pointer"
        onDragOver={e => e.preventDefault()} onDrop={e => {
          e.preventDefault()
          select(e.dataTransfer.files.length === 1 ? e.dataTransfer.files[0] : undefined)
        }}>
        <strong className="text-primary block break-all">{model?.name || 'Choose or drop a 3D file'}</strong>
        <span className="block mt-1 text-muted-foreground">STL, OBJ or STEP · 100 MB max · Analysed on this device</span>
        <input type="file" accept=".stl,.obj,.step,.stp" className="sr-only" onChange={e => {
          select(e.target.files?.[0])
          e.target.value = ''
        }}/>
      </label>
      {message && <p role="status">{message}</p>}
      {model && <>
        {model.notice && <p role="status" className="text-muted-foreground">{model.notice}</p>}
        {!model.volume && <p>Continue without volume for a quote, or enter a verified CAD volume for an instant estimate.</p>}
        {model.dimensions ? <>
          <label>File units
            <select className="bg-card border p-2 ml-3 rounded" value={scale} onChange={e => {reset(); setScale(Number(e.target.value))}}>
              <option value="1">mm</option><option value="10">cm</option><option value="25.4">inches</option><option value="1000">metres</option>
            </select>
          </label>
          <p>{model.dimensions.map(n => (n*scale).toFixed(2)).join(' × ')} mm · {Number(volume.toPrecision(6))} cm³</p>
        </> : <label>CAD volume (cm³, optional)
          <input type="number" className="bg-card border p-2 w-full rounded" min="0" step="any" value={manual} placeholder="Skip if unknown" onChange={e => {
            const value = e.target.value
            setManual(value)
            setConfirmed(false)
            onChange(value === '' ? { name: model.name, volume: null } : null)
          }}/>
        </label>}
        {!needsQuote && <label className="flex gap-2 items-center">
          <input type="checkbox" checked={confirmed} disabled={!Number.isFinite(volume) || volume <= 0 || volume > 1000000}
            onChange={e => {setConfirmed(e.target.checked); onChange(e.target.checked ? { name: model.name, volume } : null)}}/>
          {model.volume ? 'I confirm the model size and solid volume' : 'I verified this solid volume in CAD'}
        </label>}
        {!model.volume && !needsQuote && volume <= 0 && <p>Enter a positive volume or clear the field to continue without pricing.</p>}
        {volume > 1000000 && <p>Check units. Models above 1 m³ need a manual quote.</p>}
      </>}
    </section>
  )
}
