import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createCashWithdrawalSchema } from '@/lib/validations'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const dateParam = req.nextUrl.searchParams.get('date')
  const startDate = dateParam ? new Date(dateParam) : new Date()
  startDate.setHours(0, 0, 0, 0)
  const endDate = new Date(startDate)
  endDate.setHours(23, 59, 59, 999)

  const [items, agg] = await prisma.$transaction([
    prisma.cashWithdrawal.findMany({
      where: { date: { gte: startDate, lte: endDate } },
      include: { createdBy: { select: { name: true } } },
      orderBy: { date: 'desc' },
    }),
    prisma.cashWithdrawal.aggregate({
      where: { date: { gte: startDate, lte: endDate } },
      _sum: { amount: true },
    }),
  ])

  return NextResponse.json({
    items,
    total: parseFloat((agg._sum.amount ?? 0).toString()),
  })
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  let body: unknown
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Body inválido' }, { status: 400 }) }

  const parsed = createCashWithdrawalSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })

  const { amount, depositMethod, notes, date } = parsed.data

  const item = await prisma.cashWithdrawal.create({
    data: {
      amount,
      depositMethod: depositMethod ?? 'YAPE',
      notes: notes || null,
      date: date ? new Date(date) : new Date(),
      createdById: session.user.id,
    },
    include: { createdBy: { select: { name: true } } },
  })

  return NextResponse.json(item, { status: 201 })
}
