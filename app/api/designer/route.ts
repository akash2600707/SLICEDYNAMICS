import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'
import { blueprint } from '@/lib/blueprint'
import { balance, enabled, setting } from '@/lib/studio'
import { prisma } from '@/lib/prisma'
import { isAdmin } from '@/lib/portal'

const request = z.object({
  id: z.string().uuid(),
  prompt: z.string().trim().min(3).max(1200),
  current: blueprint.optional(),
  history: z.array(z.string().max(1200)).max(6).optional(),
  image: z
    .string()
    .max(1800000)
    .regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/)
    .optional(),
  analysis: z.string().max(600).optional(),
})
const response = z.discriminatedUnion('type', [
  z.object({ type: z.literal('question'), message: z.string().min(1).max(900) }),
  z.object({ type: z.literal('design'), message: z.string().max(900), spec: blueprint }),
  z.object({ type: z.literal('evaluation'), message: z.string().min(1).max(900) }),
])
const instructions = `You are the SliceDynamics FDM design assistant. Respond with JSON only.
For new requests ask for missing functional dimensions, loads and intended use using {"type":"question","message":"..."}. Never infer real measurements from images. For editing preserve confirmed values. If supported return {"type":"design","message":"explain recommendations and assumptions","spec":{"shape":"plate","width":100,"depth":60,"height":5,"inset":9,"hole":5,"material":"PETG"}}. All fields required, dimensions in mm. Plate has four equal holes diameter hole at inset from each edge. block is rectangular, tray is open with inset wall and floor, cylinder and spacer use width diameter and spacer uses hole bore. Only these 5 shapes. Use PLA, PETG, TPU, ABS or NYLON. Give unsupported products a review suggestion instead of approximating. For uploaded measurements or evaluation questions return {"type":"evaluation","message":"material, orientation, cost and limitations"}. Never certify strength, fit, safety or manufacturability. No code.`
const fail = (error: string, status: number) => Response.json({ error }, { status })
export async function POST(req: Request) {
  const {
    data: { user },
  } = await createClient().auth.getUser()
  if (!user || isAdmin(user)) return fail('Sign in with a client account.', 401)
  if (!enabled()) return fail('Claude is offline. Continue with manual parameters.', 503)
  if (Number(req.headers.get('content-length')) > 2000000) return fail('Reduce the image size.', 413)
  const parsed = request.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return fail('Check your prompt and image.', 400)
  const { id, image, ...brief } = parsed.data,
    owner = user.id
  try {
    const reservation = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(9201704)`
      const [previous] = await tx.$queryRaw<
        { result: object | null }[]
      >`SELECT result FROM slice_private.usage WHERE id=${id} AND owner=${owner}`
      if (previous) return previous.result ?? 'duplicate'
      const [day] = await tx.$queryRaw<
        { calls: number }[]
      >`SELECT count(*)::int AS calls FROM slice_private.usage WHERE created>=date_trunc('day',now())`
      if (day.calls >= setting('CLAUDE_CALLS_PER_DAY')) return 'limit'
      const credits = await balance(owner, tx)
      if (!credits.total) return 'empty'
      await tx.$executeRaw`INSERT INTO slice_private.usage(id,owner,paid) VALUES(${id},${owner},${!credits.free})`
      return 'new'
    })
    if (typeof reservation === 'object') return Response.json(reservation)
    if (reservation !== 'new')
      return fail(
        reservation === 'duplicate'
          ? 'This request has already been processed.'
          : reservation === 'empty'
            ? 'No credits remaining.'
            : 'Daily Claude call limit reached.',
        429,
      )
  } catch {
    return fail('Could not reserve a credit.', 503)
  }
  try {
    const content: object[] = [{ type: 'text', text: JSON.stringify(brief) }]
    if (image)
      content.unshift({
        type: 'image',
        source: { type: 'base64', media_type: image.split(';')[0].slice(5), data: image.split(',')[1] },
      })
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(35000),
      headers: {
        'x-api-key': process.env.ANTHROPIC_API_KEY!,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL,
        max_tokens: 600,
        system: instructions,
        messages: [{ role: 'user', content }],
      }),
    })
    if (!r.ok) throw Error()
    const json = await r.json()
    const result = response.parse(
      JSON.parse(json.content[0].text.trim().replace(/^\x60{3}(json)?|\x60{3}$/g, '')),
    )
    if (brief.analysis && result.type === 'design') throw Error('Invalid assessment')
    const tokens = (json.usage?.input_tokens || 0) + (json.usage?.output_tokens || 0)
    const saved =
      await prisma.$executeRaw`UPDATE slice_private.usage SET state='done',tokens=${tokens},result=${JSON.stringify(result)}::jsonb WHERE id=${id} AND state='pending' AND created>now()-interval '2 minutes'`
    if (!saved) throw Error()
    return Response.json(result)
  } catch {
    await prisma.$executeRaw`UPDATE slice_private.usage SET state='failed' WHERE id=${id} AND state='pending'`.catch(
      () => {},
    )
    return fail('No validated Claude response. Check your credit balance before retrying.', 502)
  }
}
