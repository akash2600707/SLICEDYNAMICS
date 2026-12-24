import { z } from 'zod'

const entry = z.object({
  price: z.number().positive(),
  issued: z.string(),
  message: z.string(),
  decision: z.enum(['pending','approved','changes']),
  feedback: z.string(),
  responded: z.string().optional(),
})
export type Revision = z.infer<typeof entry>

// Preserve legacy staff notes separately. Only the validated public fields
// of revisions may leave the server.
const envelope = z.object({
  format: z.literal('slice-quotes-v1'),
  paymentRef: z.string().uuid().optional(),
  privateNotes: z.string().nullable(),
  revisions: z.array(entry),
})
export function readQuotes(notes: string | null): z.infer<typeof envelope> {
  if (notes) {
    try { return envelope.parse(JSON.parse(notes)) } catch {}
  }
  return { format: 'slice-quotes-v1', privateNotes: notes, revisions: [] as Revision[] }
}

export function approved(history: Revision[], price: number | null) {
  const last = history.at(-1)
  return last?.decision === 'approved' && last.price === price
}

export function printerFit(size: number[]) {
  if (size.length !== 3 || size.some(n => !Number.isFinite(n) || n <= 0)) return 'Size needs review'
  if (size.every((n,i) => n <= [320,320,385][i])) return 'Within build volume'
  const [x,y,z] = [...size].sort((a,b) => a-b)
  return x <= 320 && y <= 320 && z <= 385 ? 'Rotate to fit' : 'Oversize · review orientation or split part'
}
