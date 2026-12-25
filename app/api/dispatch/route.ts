import { createHmac,timingSafeEqual } from 'node:crypto'
import { prisma } from '@/lib/prisma'
import { z } from 'zod'

// Courier connector posts an HMAC-authenticated event after matching a shipment.
export async function POST(req:Request){
  const key=process.env.DISPATCH_SECRET
  const raw=await req.text()
  const sig=req.headers.get('x-slice-signature')||''
  if(!key||!/^[0-9a-f]{64}$/.test(sig)||!timingSafeEqual(createHmac('sha256',key).update(raw).digest(),Buffer.from(sig,'hex'))) return new Response(null,{status:403})
  const data=z.object({id:z.string(),tracking:z.string().min(1),status:z.enum(['SHIPPED','DELIVERED']),timestamp:z.number()}).safeParse(await Promise.resolve().then(()=>JSON.parse(raw)).catch(()=>null))
  if(!data.success||Math.abs(Date.now()-data.data.timestamp)>300000) return new Response(null,{status:400})
  const {id,tracking,status}=data.data
  const changed=await prisma.$executeRaw`UPDATE public.orders o SET status=${status}::"OrderStatus","updatedAt"=now() FROM slice_private.jobs j
    WHERE j.id=o.id AND o.id=${id} AND j.tracking=${tracking} AND o.status=${status==='SHIPPED'?'QC':'SHIPPED'}::"OrderStatus"`
  return new Response(null,{status:changed?204:409})
}
