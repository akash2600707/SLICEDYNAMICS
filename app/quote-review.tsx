type PrintDetails = {
  file: string
  material: string
  finish: string
  quantity: number
  infill: number
  color?: string
  notes?: string
}

export default function QuoteReview({file, material, finish, quantity, infill, color, notes}: PrintDetails) {
  const summary = [
    'SliceDynamics print specifications',
    'File: ' + file,
    'Material: ' + material,
    'Finish: ' + finish,
    'Quantity: ' + quantity,
    'Infill: ' + (material === 'RESIN' ? 100 : infill) + '%',
    color && 'Colour: ' + color,
    notes && 'Notes: ' + notes,
    'Volume unknown. Quote required before printing.',
  ].filter(Boolean).join('\n')

  function download() {
    const url = URL.createObjectURL(new Blob([summary], {type: 'text/plain;charset=utf-8'}))
    const link = document.createElement('a')
    link.href = url
    link.download = 'SliceDynamics-print-details.txt'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return (
    <section className="bg-primary/5 rounded-xl border border-primary/30 p-5 space-y-3" aria-live="polite">
      <h3 className="font-semibold text-primary">Quote required</h3>
      <p className="text-sm break-words">{quantity} × {material} · {finish.toLowerCase()} finish · {material === 'RESIN' ? 100 : infill}% infill</p>
      <p className="text-sm text-muted-foreground">We need to check the model before pricing. Save these details and share them with your model for a quote. Nothing has been submitted.</p>
      <button type="button" onClick={download} className="rounded-lg border px-4 py-2 font-medium text-sm">Download print details</button>
    </section>
  )
}
