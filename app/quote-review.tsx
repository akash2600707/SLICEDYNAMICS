import { BriefActions } from './briefs'

type PrintDetails = {
  file: string
  material: string
  finish: string
  quantity: number
  infill: number
  color?: string
  notes?: string
  estimate?: number | null
  volume?: number | null
}

export default function QuoteReview({file, material, finish, quantity, infill, color, notes, estimate, volume}: PrintDetails) {
  const summary = [
    'SliceDynamics print specifications',
    'File: ' + file,
    'Material: ' + material,
    'Finish: ' + finish,
    'Quantity: ' + quantity,
    'Infill: ' + (material === 'RESIN' ? 100 : infill) + '%',
    color && 'Colour: ' + color,
    notes && 'Notes: ' + notes,
    volume && 'Solid volume: ' + Number(volume.toPrecision(6)) + ' cm³',
    estimate ? 'Estimated total: INR ' + estimate + ' (subject to review)' : 'Volume unknown. Quote required before printing.',
  ].filter(Boolean).join('\n')

  return (
    <section className="bg-primary/5 rounded-xl border border-primary/30 p-5 space-y-3" aria-live="polite">
      <h3 className="font-semibold text-primary">{estimate ? 'Print brief' : 'Quote required'}</h3>
      <p className="text-sm break-words">{quantity} × {material} · {finish.toLowerCase()} finish · {material === 'RESIN' ? 100 : infill}% infill</p>
      <p className="text-sm text-muted-foreground">{estimate ? 'Includes ₹50 setup. Supports and shipping may change the final price.' : 'We need to check the model before pricing.'} Save these details and share them with your model for a quote. Nothing has been submitted.</p>
      <BriefActions file={file} text={summary}/>
    </section>
  )
}
