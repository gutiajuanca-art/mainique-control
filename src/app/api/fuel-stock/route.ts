import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { updateFuelStockSchema } from '@/lib/validations'
import type { UserRole } from '@prisma/client'

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  // Return stock for all COMBUSTIBLE products; create record if not yet set
  const raw = await prisma.product.findMany({
    where: { type: 'COMBUSTIBLE', isActive: true },
    include: { fuelStock: true },
    orderBy: { name: 'asc' },
  })
  const ORDER: Record<string, number> = { REGULAR: 0, PREMIUM: 1, DIESEL: 2 }
  const products = raw.sort((a, b) =>
    (ORDER[a.fuelCategory ?? ''] ?? 9) - (ORDER[b.fuelCategory ?? ''] ?? 9)
  )

  return NextResponse.json({ products })
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  let body: unknown
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Body inválido' }, { status: 400 }) }
  const parsed = updateFuelStockSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
  }

  const { productId, gallons, notes, date } = parsed.data
  const override = (body as Record<string, unknown>)?.override === true

  if (override && (session.user.role as UserRole) !== 'ADMIN') {
    return NextResponse.json({ error: 'Solo administradores pueden editar el stock directamente' }, { status: 403 })
  }

  const product = await prisma.product.findUnique({ where: { id: productId, type: 'COMBUSTIBLE' } })
  if (!product) return NextResponse.json({ error: 'Producto no encontrado' }, { status: 404 })

  const current = await prisma.fuelStock.findUnique({ where: { productId } })
  const gallonsBefore = current ? parseFloat(current.gallons.toString()) : 0
  const gallonsAfter = override ? gallons : gallonsBefore + gallons

  const logDate = date ? new Date(date) : null

  const [stock] = await prisma.$transaction([
    prisma.fuelStock.upsert({
      where: { productId },
      update: { gallons: gallonsAfter, notes: notes || null, createdById: session.user.id },
      create: { productId, gallons: gallonsAfter, notes: notes || null, createdById: session.user.id },
    }),
    prisma.fuelStockLog.create({
      data: {
        productId,
        gallonsBefore,
        gallonsAfter,
        delta: gallonsAfter - gallonsBefore,
        notes: notes || null,
        date: logDate,
        createdById: session.user.id,
      },
    }),
  ])

  return NextResponse.json(stock)
}
