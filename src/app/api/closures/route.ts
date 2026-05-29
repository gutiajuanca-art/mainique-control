import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { can } from '@/lib/permissions'
import { createAuditLog } from '@/server/services/audit.service'
import { invalidateSalesCaches } from '@/lib/redis'
import { Prisma } from '@prisma/client'
import type { UserRole } from '@prisma/client'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!can(session.user.role as UserRole, 'dailyClosure:view')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  const { searchParams } = req.nextUrl
  const page = parseInt(searchParams.get('page') ?? '1')
  const pageSize = parseInt(searchParams.get('pageSize') ?? '20')

  const [total, closures] = await prisma.$transaction([
    prisma.dailyClosure.count(),
    prisma.dailyClosure.findMany({
      include: { createdBy: { select: { name: true } } },
      orderBy: { date: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ])

  return NextResponse.json({ closures, total, page, pageSize, totalPages: Math.ceil(total / pageSize) })
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!can(session.user.role as UserRole, 'dailyClosure:create')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  const body = await req.json()
  const dateStr = body.date as string
  if (!dateStr) return NextResponse.json({ error: 'La fecha es requerida' }, { status: 422 })

  const date = new Date(dateStr)
  date.setHours(0, 0, 0, 0)

  const existingClosure = await prisma.dailyClosure.findUnique({ where: { date } })
  if (existingClosure) {
    return NextResponse.json({ error: 'Ya existe un cierre para esta fecha' }, { status: 409 })
  }

  const endOfDay = new Date(date)
  endOfDay.setHours(23, 59, 59, 999)

  const sales = await prisma.sale.findMany({
    where: { date: { gte: date, lte: endOfDay } },
  })

  const activeSales = sales.filter((s) => s.status === 'ACTIVA')
  const sumBy = (method: string) =>
    activeSales.filter((s) => s.paymentMethod === method).reduce((s, sale) => s.plus(sale.totalSoles), new Prisma.Decimal(0))

  const totalSales = activeSales.reduce((s, sale) => s.plus(sale.totalSoles), new Prisma.Decimal(0))
  const totalVoided = sales.filter((s) => s.status === 'ANULADA').reduce((s, sale) => s.plus(sale.totalSoles), new Prisma.Decimal(0))

  const closure = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const c = await tx.dailyClosure.create({
      data: {
        date,
        totalSales,
        totalCash: sumBy('EFECTIVO'),
        totalYape: sumBy('YAPE'),
        totalBcp: sumBy('BCP'),
        totalBbva: sumBy('BBVA'),
        totalBancoNacion: sumBy('BANCO_NACION'),
        totalOthers: sumBy('OTROS'),
        totalCredits: sumBy('CREDITO'),
        totalPurchaseOrders: sumBy('ORDEN_COMPRA'),
        totalVoided,
        notes: body.notes || null,
        createdById: session.user.id,
      },
    })

    await tx.sale.updateMany({
      where: { date: { gte: date, lte: endOfDay } },
      data: { dailyClosureId: c.id },
    })

    return c
  })

  await invalidateSalesCaches(date)
  await createAuditLog({
    userId: session.user.id,
    action: 'CLOSURE',
    entity: 'DailyClosure',
    entityId: closure.id,
    newValues: { date: dateStr, totalSales: totalSales.toString() },
  })

  return NextResponse.json(closure, { status: 201 })
}
