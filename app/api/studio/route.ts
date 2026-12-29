import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { blueprint, cm3, dimensions, warnings } from '@/lib/blueprint'
import { obj } from '@/lib/solid'
import { measure } from '@/lib/mesh'
import { versions, balance, enabled, setting } from '@/lib/studio'
import { isAdmin } from '@/lib/portal'
import { calculateEstimate } from '@/lib/utils'
import { online } from '@/lib/payments'

const error = (message: string, status = 400) => Response.json({ error: message }, { status })
export async function GET(req: Request) {
  const {
    data: { user },
  } = await createClient().auth.getUser()
  if (!user) return error('Sign in again.', 401)
  const q = new URL(req.url).searchParams
  try {
    if (isAdmin(user)) {
      const [design] = await prisma.$queryRaw<
        { spec: unknown }[]
      >`SELECT d.spec FROM slice_private.designs d JOIN slice_private.prints p ON p.design=d.id WHERE p.job=${q.get('job')}`
      if (!design) return error('No model for this request.', 404)
      return download(blueprint.parse(design.spec))
    }
    const history = await versions(user.id)
    if (q.has('download')) {
      const d = history.find((v) => v.id === q.get('download'))
      if (!d?.unlocked) return error('Paid access required.', 403)
      return download(blueprint.parse(d.spec))
    }
    return Response.json(
      {
        history,
        credits: await balance(user.id),
        claude: enabled(),
        pack: online() ? setting('STUDIO_PACK_PAISE') : 0,
        price: online() ? setting('STUDIO_EXPORT_PAISE') : 0,
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    )
  } catch {
    return error('Studio database unavailable. Try again later.', 503)
  }
}
function download(p: z.infer<typeof blueprint>) {
  return new Response(obj(p), {
    headers: {
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': 'attachment; filename="SliceDynamics-' + p.shape + '.obj"',
      'Cache-Control': 'private, no-store',
    },
  })
}
const action = z.discriminatedUnion('action', [
  z.object({ action: z.literal('save'), spec: blueprint, parent: z.string().uuid().nullable() }),
  z.object({
    action: z.literal('print'),
    id: z.string().uuid(),
    quantity: z.number().int().min(1).max(1000),
    delivery: z.enum(['India shipping', 'Local pickup']),
    notes: z.string().trim().max(1000),
  }),
])
export async function POST(req: Request) {
  const {
    data: { user },
  } = await createClient().auth.getUser()
  if (!user?.email || isAdmin(user)) return error('Client account required.', 403)
  const parsed = action.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return error(parsed.error.issues[0].message)
  const owner = user.id,
    email = user.email,
    input = parsed.data
  try {
    const records = await versions(owner)
    if (input.action === 'save') {
      if (input.parent && !records.some((r) => r.id === input.parent)) return error('Unknown version.', 404)
      if (records.length >= 200) return error('Version limit reached. Contact the studio.', 409)
      const mesh = measure('part.obj', new TextEncoder().encode(obj(input.spec)).buffer)
      if (!mesh.volume) return error('Geometry check failed. Adjust dimensions.')
      const id = crypto.randomUUID()
      await prisma.$executeRaw`INSERT INTO slice_private.designs(id,parent,owner,spec) VALUES(${id},${input.parent},${owner},${JSON.stringify(input.spec)}::jsonb)`
      return Response.json({ id })
    }
    const d = records.find((v) => v.id === input.id)
    if (!d) return error('Version not found.', 404)
    const p = blueprint.parse(d.spec)
    const estimate = calculateEstimate({
      material: p.material,
      quantity: input.quantity,
      infill: 20,
      finish: 'STANDARD',
      volumeCm3: cm3(p),
    })
    const order = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${d.id}))`
      const [active] = await tx.$queryRaw<
        { orderNumber: string }[]
      >`SELECT o."orderNumber" FROM slice_private.prints s JOIN public.orders o ON s.job=o.id WHERE s.design=${d.id} AND o.status NOT IN ('CANCELLED','DELIVERED')`
      if (active) return active
      await tx.user.upsert({ where: { id: owner }, create: { id: owner, email }, update: { email } })
      const row = await tx.order.create({
        data: {
          userId: owner,
          material: p.material,
          quantity: input.quantity,
          color: '#ff5512',
          finish: 'STANDARD',
          infill: 20,
          notes: [
            input.delivery,
            'Studio ' + p.shape + ' · ' + dimensions(p).join(' × ') + ' mm',
            ...warnings(p),
            input.notes,
          ].join('\n'),
          quote: { create: { estimatedPrice: estimate } },
        },
      })
      await tx.$executeRaw`INSERT INTO slice_private.prints(design,job) VALUES(${d.id},${row.id})`
      return row
    })
    return Response.json({ orderNumber: order.orderNumber })
  } catch {
    return error('Could not save. Check your history before retrying.', 503)
  }
}
