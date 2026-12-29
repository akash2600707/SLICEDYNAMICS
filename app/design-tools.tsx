'use client'
import { useState } from 'react'
import { design, suggest, type Shape } from '@/lib/design'
import { PenTool } from 'lucide-react'

export default function DesignTools({
  select,
  material,
}: {
  select: (f: File) => void
  material?: (m: NonNullable<ReturnType<typeof suggest>['material']>) => void
}) {
  const [prompt, write] = useState('')
  const [shape, choose] = useState<Shape>('spacer')
  const [sizes, set] = useState([30, 12, 8])
  const [error, warn] = useState('')
  const recommendation = suggest(prompt)
  function build() {
    try {
      const file = new File([design(shape, sizes[0], sizes[1], sizes[2])], shape + '.obj', {
        type: 'text/plain',
      })
      select(file)
      warn('')
    } catch (e) {
      warn((e as Error).message)
    }
  }
  return (
    <details className="rounded-xl bg-neutral-950 text-white p-4 space-y-4" id="design">
      <summary className="cursor-pointer font-semibold">
        <PenTool size={17} className="inline mx-2 text-orange-400" />
        Design a part · Material finder
      </summary>
      <p className="!text-neutral-300 text-xs">
        Describe a basic shape and its use in English. Local matching suggests a template and filament. Check
        dimensions before printing.
      </p>
      <input
        className="w-full p-3 rounded-lg text-black"
        aria-label="Design prompt"
        placeholder="Outdoor spacer 30 × 12 × 8 mm"
        value={prompt}
        maxLength={300}
        onChange={(e) => write(e.target.value)}
      />
      <a className="block underline text-orange-300" href="/studio">
        Claude, photo relief and saved versions →
      </a>
      <div className="flex gap-3 flex-wrap">
        {recommendation.shape && (
          <button
            type="button"
            className="text-orange-300 underline"
            onClick={() => {
              const type = recommendation.shape!
              choose(type)
              const [a = 30, b = 12, h = 8] = recommendation.sizes
              set(type === 'cylinder' ? [a, 1, b] : [a, b, h])
            }}
          >
            Use {recommendation.shape} dimensions
          </button>
        )}
        {recommendation.material && material && (
          <button
            type="button"
            className="text-orange-300 underline"
            onClick={() => material(recommendation.material!)}
          >
            Apply suggested {recommendation.material}
          </button>
        )}
        {prompt && !recommendation.shape && !recommendation.material && (
          <span>Try “flexible ring” or “display block”.</span>
        )}
      </div>
      <div className="flex gap-2">
        {(['spacer', 'cylinder', 'block'] as const).map((k) => (
          <button
            type="button"
            key={k}
            className="bg-neutral-800 capitalize flex-1 rounded-md py-2 aria-pressed:bg-white aria-pressed:text-black"
            aria-pressed={shape === k}
            onClick={() => choose(k)}
          >
            {k}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[shape === 'block' ? 'Width' : 'Outer Ø', shape === 'block' ? 'Depth' : 'Bore Ø', 'Height'].map(
          (label, i) =>
            i === 1 && shape === 'cylinder' ? null : (
              <label key={label} className="text-xs">
                {label} mm
                <input
                  type="number"
                  step="0.1"
                  className="p-2 block mt-2 text-black rounded-md w-full"
                  value={sizes[i] || ''}
                  onChange={(e) => set(sizes.map((n, j) => (j === i ? Number(e.target.value) : n)))}
                />
              </label>
            ),
        )}
      </div>
      <div className="flex items-center gap-4">
        <button
          type="button"
          className="rounded-lg bg-primary font-semibold px-4 py-3"
          onClick={() => build()}
        >
          Build & inspect
        </button>
      </div>
      {error && <span role="alert">{error}</span>}
    </details>
  )
}
