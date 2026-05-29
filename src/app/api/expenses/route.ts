import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createExpenseSchema } from '@/lib/validations'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { searchParams } = req.nextUrl
  const dateParam = searchParams.get('date')

  const startDate = dateParam ? new Date(dateParam) : new Date()
  startDate.setHours(0, 0, 0, 0)
  const endDate = new Date(startDate)
  endDate.setHours(23, 59, 59, 999)

  const [expenses, totals] = await prisma.$transaction([
    prisma.expense.findMany({
      where: { date: { gte: startDate, lte: endDate } },
      include: { createdBy: { select: { name: true } } },
      orderBy: { date: 'desc' },
    }),
    prisma.expense.aggregate({
      where: { date: { gte: startDate, lte: endDate }, expenseType: 'DINERO' },
      _sum: { amount: true },
    }),
  ])

  return NextResponse.json({
    expenses,
    totalDinero: parseFloat((totals._sum.amount ?? 0).toString()),
  })
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  let body: unknown
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Body inválido' }, { status: 400 }) }
  const parsed = createExpenseSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
  }

  const { amount, description, date, expenseType, gallons, productId, notes } = parsed.data
  const resolvedType = expenseType ?? 'DINERO'

  const expense = await prisma.expense.create({
    data: {
      amount,
      description,
      date: date ? new Date(date) : new Date(),
      expenseType: resolvedType,
      gallons: gallons ?? null,
      productId: productId || null,
      notes: notes || null,
      createdById: session.user.id,
    },
    include: { createdBy: { select: { name: true } }, product: { select: { name: true } } },
  })

  // Deduct from FuelStock if GALONES expense with a product
  if (resolvedType === 'GALONES' && productId && gallons && gallons > 0) {
    await prisma.fuelStock.upsert({
      where: { productId },
      update: { gallons: { decrement: gallons } },
      create: {
        productId,
        gallons: 0,
        notes: 'Auto-creado por gasto en galones',
        createdById: session.user.id,
      },
    })
  }

  return NextResponse.json(expense, { status: 201 })
}

export async function DELETE(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { searchParams } = req.nextUrl
  const id = searchParams.get('id')
  if (!id) return NextResponse.json({ error: 'ID requerido' }, { status: 400 })

  const expense = await prisma.expense.findUnique({ where: { id } })
  if (!expense) return NextResponse.json({ error: 'Gasto no encontrado' }, { status: 404 })
  if (expense.createdById !== session.user.id && session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  await prisma.expense.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
