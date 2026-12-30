import { prisma } from '@/lib/prisma'
import { createClient } from '@/lib/supabase/server'
import { isAdmin } from '@/lib/portal'
import { enquirySchema } from '@/lib/filament'
import { isFilamentProductionTarget, isFilamentAuthTarget } from '@/lib/filament-db-target'
const headers = {'Cache-Control':'no-store'}
const reply = (data:unknown,status=200) => Response.json(data,{status,headers})
export async function GET(req:Request) {
  if (!isFilamentProductionTarget(req.url, process.env.DATABASE_URL) ||
      !isFilamentAuthTarget(process.env.NEXT_PUBLIC_SUPABASE_URL))
    return reply({error:'Filament intake is not configured.'},503)
  const {data:{user}}=await createClient().auth.getUser()
  if(!user || !isAdmin(user)) return reply({error:'Forbidden'},403)
  try {
    const rows = await prisma.$queryRaw<{id:string;created:Date;data:unknown}[]>`SELECT id::text,created,data FROM slice_private.filament_enquiries ORDER BY created DESC LIMIT 200`
    return reply({enquiries:rows})
  } catch { return reply({error:'Filament intake is not configured.'},503) }
}
export async function POST(req:Request) {
  if (!isFilamentProductionTarget(req.url, process.env.DATABASE_URL))
    return reply({error:'Enquiry intake is temporarily unavailable. No request has been confirmed.'},503)
  const origin=req.headers.get('origin')
  if(origin && origin!==new URL(req.url).origin) return reply({error:'Invalid origin'},403)
  if(!req.headers.get('content-type')?.includes('application/json')) return reply({error:'JSON required'},415)
  const reader=req.body?.getReader()
  if(!reader) return reply({error:'Empty request'},400)
  const decoder=new TextDecoder();let raw='',size=0
  try {
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>8192){await reader.cancel();return reply({error:'Request too large'},413)}raw+=decoder.decode(value,{stream:true})}
    raw+=decoder.decode()
  } catch {return reply({error:'Unable to read request'},400)}
  let value:unknown
  try{value=JSON.parse(raw)}catch{return reply({error:'Invalid JSON'},400)}
  const parsed=enquirySchema.safeParse(value)
  if(!parsed.success) return reply({error:'Check the required fields and consent.'},400)
  const {requestId,email,website,...details}=parsed.data
  try {
    const outcome=await prisma.$transaction(async tx=>{
      // Serialize per contact to prevent spam/replay races without storing IP addresses.
      await tx.$queryRaw`SELECT 1::int AS locked FROM pg_advisory_xact_lock(hashtext(${email}))`
      const old=await tx.$queryRaw<{id:string}[]>`SELECT id::text FROM slice_private.filament_enquiries WHERE id=${requestId}::uuid AND contact_email=${email}`
      if(old.length) return 'accepted'
      const [count]=await tx.$queryRaw<{n:number}[]>`SELECT count(*)::int AS n FROM slice_private.filament_enquiries WHERE contact_email=${email} AND created>now()-interval '24 hours'`
      if(count.n>=5) return 'limited'
      const inserted=await tx.$executeRaw`INSERT INTO slice_private.filament_enquiries (id,contact_email,data) VALUES (${requestId}::uuid,${email},${JSON.stringify({email,...details})}::jsonb) ON CONFLICT(id) DO NOTHING`
      return inserted===1?'accepted':'conflict'
    })
    if(outcome==='limited')return reply({error:'Too many requests. Please try tomorrow.'},429)
    if(outcome==='conflict')return reply({error:'Please refresh and try again.'},409)
    return reply({accepted:true,reference:requestId.slice(0,8).toUpperCase()},201)
  } catch {return reply({error:'Enquiry intake is temporarily unavailable. No request has been confirmed.'},503)}
}
