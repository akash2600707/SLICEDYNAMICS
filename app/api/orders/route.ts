import { verifyUpload } from '@/lib/models'
import { Material, Finish } from '@prisma/client'
import { z } from 'zod'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { calculateEstimate } from '@/lib/utils'
import { isAdmin } from '@/lib/portal'

export async function GET() {
  const { data: { user } } = await createClient().auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const orders = await prisma.order.findMany({
    where: { userId: user.id },
    include: {
      files: { select: { fileName: true, fileSize: true } },
      quote: { select: { estimatedPrice: true, confirmedPrice: true, currency: true, status: true } },
    },
    orderBy: { createdAt: 'desc' },
  })
  return NextResponse.json(orders)
}

export async function POST(req: NextRequest) {
  const { data: { user } } = await createClient().auth.getUser()
  if (!user?.email) return NextResponse.json({ error: 'Sign in again.' }, { status: 401 })
  if (isAdmin(user)) return NextResponse.json({ error: 'Use a client account.' }, { status: 403 })
  const parsed = z.object({
    upload: z.string().uuid().optional(),
    file: z.string().trim().max(255).regex(/^[^\r\n]+\.(stl|obj|step|stp)$/i),
    material: z.nativeEnum(Material).refine(m => m !== 'RESIN'),
    delivery: z.enum(['India shipping','Local pickup']),
    pin: z.string().max(6),
    finish: z.nativeEnum(Finish),
    volumeCm3: z.number().positive().max(1000000).nullable(),
    infill: z.number().int().min(10).max(100),
    quantity: z.number().int().min(1).max(1000),
    color: z.string().regex(/^#[0-9a-f]{6}$/i),
    notes: z.string().trim().max(4000).optional(),
  }).safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Check the file name and print settings.' }, { status: 400 })
  const { material, color, finish, infill, quantity, notes, volumeCm3, file } = parsed.data
  const { delivery, pin } = parsed.data
  if (delivery === 'India shipping' && pin && !/^[1-9]\d{5}$/.test(pin)) return NextResponse.json({ error: 'Invalid PIN code.' }, {status: 400})
  const email = user.email
  try {
    const attachment = parsed.data.upload ? await verifyUpload(user.id, parsed.data.upload, file) : null
    const order = await prisma.$transaction(async tx => {
      await tx.user.upsert({
        where: { id: user.id }, update: { email }, create: { id: user.id, email },
      })
      return tx.order.create({
        data: {
          userId: user.id, material, color, finish, quantity,
          infill,
          files: attachment ? { create: attachment } : undefined,
          notes: [delivery + (delivery === 'India shipping' ? ' '+pin : ''), 'Model: ' + file, volumeCm3 ? 'Declared volume: ' + volumeCm3 + ' cm³' : 'Volume unknown', notes].filter(Boolean).join('\n'),
          quote: volumeCm3 === null ? undefined : {
            create: { estimatedPrice: calculateEstimate({ ...parsed.data, volumeCm3 }) },
          },
        },
        select: { orderNumber: true },
      })
    })
    return NextResponse.json(order, { status: 201 })
  } catch {
    return NextResponse.json({ error: 'Could not save this request. Check your dashboard before retrying.' }, { status: 503 })
  }
}
