'use client'
import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { UploadCloud } from 'lucide-react'
import EvaluateModel from './evaluate-model'
import DesignTools from './design-tools'
import { printerFit } from '@/lib/revisions'
import { samplePart } from '@/lib/sample'
import type { Model } from '@/lib/mesh'

const Viewer = dynamic(() => import('./part-viewer'), { ssr: false, loading: () => <p>Preparing 3D preview…</p> })

// null = no valid selection. A selected file may still need a manual quote.
export type SelectedModel = { source: File, name: string, volume: number | null, scale?: number }

export default function ModelInput({ evaluate, initial, onChange, color = '#ff571b', material, inputRef }: { evaluate?: boolean, initial?: SelectedModel, material?: React.ComponentProps<typeof DesignTools>['material'], inputRef?: React.RefObject<HTMLInputElement>, color?: string, onChange: (selection: SelectedModel | null) => void }) {
  const [model, setModel] = useState<Model & {positions?: Float32Array, cad?: boolean}>()
  const source = useRef<File>()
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
  useEffect(() => {
    if (initial) select(initial.source, initial)
  }, [initial])
  function select(file?: File, restored?: SelectedModel) {
    worker.current?.terminate()
    worker.current = undefined
    reset()
    setModel(undefined)
    setManual('')
    setScale(restored?.scale ?? 1)
    if (!file || !file.size || file.size > 100 * 1024 * 1024 || !/\.(stl|obj|stp|step)$/i.test(file.name)) {
      setMessage('Select a non-empty STL, OBJ or STEP file up to 100 MB.')
      return
    }
    source.current = file
    setMessage(/\.ste?p$/i.test(file.name) ? 'Reading STEP geometry… The first load downloads the CAD viewer.' : 'Reading model…')
    const task = new Worker(new URL('./measure.worker.ts', import.meta.url))
    worker.current = task
    task.onmessage = ({data}) => {
      if (worker.current !== task) return
      setMessage(data.error || '')
      if (!data.error) {
        setModel(data)
        if (!data.volume && restored?.volume) setManual(String(restored.volume))
        else if (!data.volume) onChange({ source: file, name: data.name, volume: null })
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
      <DesignTools select={select} material={material}/>
      <label className="drop-model"
        onDragOver={e => e.preventDefault()} onDrop={e => {
          e.preventDefault()
          select(e.dataTransfer.files.length === 1 ? e.dataTransfer.files[0] : undefined)
        }}>
        <UploadCloud size={30}/><strong className="block break-all">{model?.name || 'Choose or drop a 3D file'}</strong>
        <span className="block mt-1 text-muted-foreground">STL, OBJ or STEP · 100 MB max · Analysed on this device</span>
        <input ref={inputRef} type="file" accept=".stl,.obj,.step,.stp" className="sr-only" onChange={e => {
          if(e.target.files?.length) select(e.target.files[0])
          e.target.value = ''
        }}/>
      </label>
      {!model && !message.startsWith('Reading') && <button className="sample-button" type="button" onClick={() => select(samplePart())}>Try a sample model ↗</button>}
      {message && <p role="status">{message}</p>}
      {model && <>
        {model.positions && <Viewer scaleMM={scale} solid={!!model.volume} positions={model.positions} color={color}/>}
        {model.cad && <p>STEP preview in millimetres. Volume is approximated from the triangulated surface.</p>}
        {model.notice && <p role="status" className="text-muted-foreground">{model.notice}</p>}
        {!model.volume && <p>Continue without volume for a quote, or enter a verified CAD volume for an instant estimate.</p>}
        {model.dimensions ? <>
          <label>File units
            <select disabled={model.cad} className="bg-card border p-2 ml-3 rounded" value={scale} onChange={e => {reset(); setScale(Number(e.target.value))}}>
              <option value="1">mm</option><option value="10">cm</option><option value="25.4">inches</option><option value="1000">metres</option>
            </select>
          </label>
          <p className="bg-orange-50 text-orange-950 rounded-lg p-3">Neptune 4 Plus · {printerFit(model.dimensions.map(n => n*scale))}<br/><small>320 × 320 × 385 mm · Allow space for supports and bed adhesion.</small></p>
          <p>{model.dimensions.map(n => (n*scale).toFixed(2)).join(' × ')} mm · {Number(volume.toPrecision(6))} cm³</p>
        </> : <label>CAD volume (cm³, optional)
          <input type="number" className="bg-card border p-2 w-full rounded" min="0" step="any" value={manual} placeholder="Skip if unknown" onChange={e => {
            const value = e.target.value
            setManual(value)
            setConfirmed(false)
            onChange(value === '' ? { source: source.current!, name: model.name, volume: null } : null)
          }}/>
        </label>}
        {evaluate && <EvaluateModel key={model.name+scale+manual} size={model.dimensions?.map(n=>n*scale)} volume={volume||null} notice={model.notice}/>}
        {!needsQuote && <label className="flex gap-2 items-center">
          <input type="checkbox" checked={confirmed} disabled={!Number.isFinite(volume) || volume <= 0 || volume > 1000000}
            onChange={e => {setConfirmed(e.target.checked); onChange(e.target.checked ? { source: source.current!, name: model.name, volume, scale } : null)}}/>
          {model.volume ? 'I confirm the model size and solid volume' : 'I verified this solid volume in CAD'}
        </label>}
        {!model.volume && !needsQuote && volume <= 0 && <p>Enter a positive volume or clear the field to continue without pricing.</p>}
        {volume > 1000000 && <p>Check units. Models above 1 m³ need a manual quote. <button type="button" className="underline" onClick={() => onChange({ source: source.current!, name: model.name, volume: null })}>Continue without pricing</button></p>}
      </>}
    </section>
  )
}
