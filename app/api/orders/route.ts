import { Material, Finish } from '@prisma/client'
import { z } from 'zod'
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { prisma } from '@/lib/prisma'
import { calculateEstimate } from '@/lib/utils'

// GET /api/orders - list orders for current user
export async function GET() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orders = await prisma.order.findMany({
    where: { userId: user.id },
    include: { files: true, quote: true },
    orderBy: { createdAt: 'desc' },
  })
  return NextResponse.json(orders)
}

// POST /api/orders - create new order
export async function POST(req: NextRequest) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const parsed = z.object({
    material: z.nativeEnum(Material),
    finish: z.nativeEnum(Finish),
    volumeCm3: z.number().positive().max(1000000),
    infill: z.number().int().min(10).max(100),
    quantity: z.number().int().min(1).max(1000),
    color: z.string().min(1).max(64),
    notes: z.string().max(4000).optional(),
  }).safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid model volume or print settings' }, { status: 400 })
  const { material, color, finish, infill, quantity, notes, volumeCm3 } = parsed.data
  const estimatedPrice = calculateEstimate(parsed.data)

  const order = await prisma.order.create({
    data: {
      userId: user.id,
      material,
      color,
      finish,
      infill: material === 'RESIN' ? 100 : infill,
      quantity,
      notes: [notes, `Declared volume: ${volumeCm3} cm³`].filter(Boolean).join('\n'),
      status: 'SUBMITTED',
      quote: {
        create: {
          estimatedPrice,
          currency: 'INR',
          status: 'ESTIMATE',
        },
      },
    },
    include: { quote: true },
  })

  return NextResponse.json(order, { status: 201 })
}
