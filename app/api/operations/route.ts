import { z } from 'zod'
import { NextRequest,NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { createClient } from '@/lib/supabase/server'
import { isAdmin } from '@/lib/portal'
import { initialize, type Partner, type Job } from '@/lib/operations'

const field=z.string().trim().min(1).max(120)
const command=z.discriminatedUnion('action',[
  z.object({action:z.literal('apply'),city:field,machine:field,materials:field}),
  z.object({action:z.literal('approve'),id:field,approved:z.boolean()}),
  z.object({action:z.literal('offer'),id:field,partner:field.nullable()}),
  z.object({action:z.literal('accept'),id:field}),
  z.object({action:z.literal('cost'),id:field,cost:z.number().min(0).max(1e9)}),
  z.object({action:z.literal('tracking'),id:field,carrier:field,tracking:field}),
])
const fail=(status:number)=>new Response(null,{status})
export async function GET(){
  const {data:{user}}=await createClient().auth.getUser()
  if(!user) return fail(401)
  try {
    await initialize()
    const admin=isAdmin(user)
    const partners=await prisma.$queryRaw<Partner[]>`SELECT * FROM slice_private.partners WHERE ${admin} OR id=${user.id} ORDER BY city`
    const jobs=admin ? await prisma.$queryRaw<Job[]>`SELECT * FROM slice_private.jobs` :
      await prisma.$queryRaw<Job[]>`SELECT j.id,j.carrier,j.tracking FROM slice_private.jobs j JOIN public.orders o ON o.id=j.id WHERE o."userId"=${user.id}`
    const offers=admin?[]:await prisma.$queryRaw`SELECT j.id,o.material,o.quantity,o.finish,j.accepted FROM slice_private.jobs j
      JOIN public.orders o ON o.id=j.id JOIN slice_private.partners p ON p.id=j.partner
      WHERE j.partner=${user.id} AND p.approved AND o.status='PAID'`
    return NextResponse.json({partners,jobs,offers},{headers:{'Cache-Control':'no-store'}})
  } catch {return fail(503)}
}
export async function POST(req:NextRequest){
  const {data:{user}}=await createClient().auth.getUser()
  if(!user?.email) return fail(401)
  const result=command.safeParse(await req.json().catch(()=>null))
  if(!result.success) return fail(400)
  const c=result.data
  const admin=isAdmin(user)
  if((c.action==='apply'||c.action==='accept')===admin) return fail(403)
  try {
    await initialize()
    let count=0
    if(c.action==='apply') count=await prisma.$executeRaw`INSERT INTO slice_private.partners (id,email,city,machine,materials)
      VALUES (${user.id},${user.email},${c.city},${c.machine},${c.materials}) ON CONFLICT DO NOTHING`
    if(c.action==='approve') count=await prisma.$executeRaw`UPDATE slice_private.partners SET approved=${c.approved} WHERE id=${c.id}`
    if(c.action==='offer') count=await prisma.$executeRaw`INSERT INTO slice_private.jobs (id,partner)
      SELECT id,${c.partner} FROM public.orders WHERE id=${c.id} AND status='PAID' AND
      (${c.partner}::text IS NULL OR EXISTS(SELECT 1 FROM slice_private.partners WHERE id=${c.partner} AND approved))
      ON CONFLICT(id) DO UPDATE SET partner=excluded.partner,accepted=false`
    if(c.action==='accept') count=await prisma.$executeRaw`UPDATE slice_private.jobs j SET accepted=true FROM public.orders o,slice_private.partners p
      WHERE j.id=${c.id} AND o.id=j.id AND o.status='PAID' AND j.partner=${user.id} AND p.id=j.partner AND p.approved AND NOT j.accepted`
    if(c.action==='cost') count=await prisma.$executeRaw`INSERT INTO slice_private.jobs (id,cost) VALUES (${c.id},${c.cost})
      ON CONFLICT(id) DO UPDATE SET cost=excluded.cost`
    if(c.action==='tracking') count=await prisma.$executeRaw`INSERT INTO slice_private.jobs (id,carrier,tracking)
      SELECT id,${c.carrier},${c.tracking} FROM public.orders WHERE id=${c.id} AND status IN ('QC','SHIPPED')
      ON CONFLICT(id) DO UPDATE SET carrier=excluded.carrier,tracking=excluded.tracking`
    return fail(count?204:409)
  }catch{return fail(503)}
}
