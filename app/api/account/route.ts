import { authenticate } from '@/app/(auth)/actions'

export async function POST(req: Request) {
  if (!req.headers.get('content-type')?.startsWith('application/json'))
    return new Response(null, { status: 415 })
  const body = await req.json().catch(() => null)
  return Response.json(await authenticate(body))
}
