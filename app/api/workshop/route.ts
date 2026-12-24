import { loadWorkshop } from '@/lib/workshop-db'
import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { workshop } from '@/lib/workshop'
import { createClient } from '@/lib/supabase/server'
import { isAdmin } from '@/lib/portal'
import { online } from '@/lib/payments'
import { privateModels } from '@/lib/models'

async function staff() {
  const {data:{user}} = await createClient().auth.getUser()
  return user && isAdmin(user)
}
export async function GET() {
  if (!await staff()) return new Response(null,{status:403})
  try {
    const [row] = await loadWorkshop()
    const services = {
      Razorpay: online() ? process.env.RAZORPAY_KEY_ID?.startsWith('rzp_live_') ? 'Live keys set' : 'Test keys set' : 'Setup needed',
      Email: process.env.RESEND_API_KEY && process.env.EMAIL_FROM && process.env.NEXT_PUBLIC_APP_URL?.startsWith('https://') ? 'Keys set' : 'Setup needed',
      Storage: await privateModels().then(()=> 'Private bucket verified').catch(()=> 'Check bucket or keys'),
    }
    return NextResponse.json({...row, services},{headers:{'Cache-Control':'no-store'}})
  } catch { return new Response(null,{status:503}) }
}
export async function PUT(req:NextRequest) {
  if (!await staff()) return new Response(null,{status:403})
  const body = await req.json().catch(()=>null)
  const data = workshop.safeParse(body?.settings)
  if (!data.success || !Number.isSafeInteger(body.version)) return new Response(null,{status:400})
  try {
    const count = await prisma.$executeRaw`UPDATE slice_private.workshop SET settings=${JSON.stringify(data.data)}::jsonb,version=version+1 WHERE id=1 AND version=${body.version}`
    return new Response(null,{status:count ? 204 : 409})
  } catch { return new Response(null,{status:503}) }
}
