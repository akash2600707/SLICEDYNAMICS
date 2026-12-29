import { createClient } from '@/lib/supabase/server'
import { privateModels } from '@/lib/models'
import { isAdmin } from '@/lib/portal'
import { prisma } from '@/lib/prisma'

const fail = (status: number) => Response.json({ error: 'Model unavailable' }, { status })

export async function POST(req: Request) {
  const { data: { user } } = await createClient().auth.getUser()
  if (!user || isAdmin(user)) return fail(403)
  const body = await req.json().catch(() => null)
  if (typeof body?.ext !== 'string' || !/^(stl|step|stp|obj)$/.test(body.ext)) return fail(400)
  try {
    const token = crypto.randomUUID()
    const path = user.id + '/' + token + '.' + body.ext
    const storage = await privateModels()
    const { data } = await storage.createSignedUploadUrl(path)
    if (!data) return fail(503)
    return Response.json({ token, url: data.signedUrl }, { headers: { 'Cache-Control': 'no-store' } })
  } catch { return fail(503) }
}

export async function GET(req: Request) {
  const { data: { user } } = await createClient().auth.getUser()
  if (!user) return fail(401)
  const file = await prisma.orderFile.findFirst({
    where: { id: new URL(req.url).searchParams.get('id') || '', ...(!isAdmin(user) && { order: { userId: user.id } }) },
  })
  if (!file || !file.storagePath.startsWith(file.uploadedBy + '/')) return fail(404)
  try {
    const storage = await privateModels()
    const { data } = await storage.createSignedUrl(file.storagePath, 60, { download: file.fileName.replace(/[^a-zA-Z0-9_.-]/g, '_') })
    if (!data) return fail(404)
    return new Response(null,{status:307,headers:{Location:data.signedUrl, 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' } })
  } catch { return fail(503) }
}
