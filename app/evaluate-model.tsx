'use client'
import { useState } from 'react'
import { Sparkles } from 'lucide-react'
import { printerFit } from '@/lib/revisions'

export default function EvaluateModel({
  size,
  volume,
  notice,
}: {
  size?: number[]
  volume: number | null
  notice?: string
}) {
  const [task, write] = useState('')
  const [response, tell] = useState('')
  const [busy, wait] = useState(false)
  const measurements = size
    ? size.map((x) => Number(x.toFixed(3))).join(' × ') + ' mm · ' + printerFit(size)
    : 'Dimensions unknown'
  const analysis = [measurements, volume ? volume.toFixed(3) + ' cm³' : 'Solid volume unknown', notice].join(
    ' · ',
  )
  async function ask() {
    wait(true)
    tell('')
    try {
      const r = await fetch('/api/designer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: crypto.randomUUID(), prompt: task, analysis }),
      })
      const answer = await r.json()
      tell(answer.message || answer.error || 'No assessment available.')
    } catch {
      tell('Could not reach Claude. You can still request engineering review.')
    } finally {
      wait(false)
    }
  }
  return (
    <details className="border rounded-xl p-4 space-y-3">
      <summary className="font-semibold cursor-pointer">
        <Sparkles size={16} className="inline text-primary" /> Evaluate with Claude
      </summary>
      <p>{measurements}</p>
      <textarea
        aria-label="Intended use"
        className="w-full border p-3 rounded-lg"
        value={task}
        maxLength={600}
        onChange={(e) => {
          write(e.target.value)
          tell('')
        }}
        placeholder="What will the part do? Include load, heat and fit requirements."
      />
      <p className="text-xs">
        Share the use case, measurements and mesh warnings with Anthropic. The model stays on your device.
        Recommendations require staff review.
      </p>
      <button
        type="button"
        className="underline disabled:opacity-50"
        disabled={busy || task.trim().length < 3}
        onClick={ask}
      >
        {busy ? 'Evaluating…' : 'Request advice · 1 credit'}
      </button>
      {response && (
        <p role="status" className="whitespace-pre-wrap">
          {response}
        </p>
      )}
    </details>
  )
}
