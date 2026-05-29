import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { createPurchaseOrderSchema } from '@/lib/validations'
import { prisma } from '@/lib/prisma'
import { can } from '@/lib/permissions'
import { Prisma } from '@prisma/client'
import type { UserRole } from '@prisma/client'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!can(session.user.role as UserRole, 'purchaseOrders:view')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  const { searchParams } = req.nextUrl
  const status = searchParams.get('status')
  const page = parseInt(searchParams.get('page') ?? '1')
  const pageSize = parseInt(searchParams.get('pageSize') ?? '20')

  const where: Prisma.PurchaseOrderWhereInput = status ? { status: status as never } : {}

  const [total, orders] = await prisma.$transaction([
    prisma.purchaseOrder.count({ where }),
    prisma.purchaseOrder.findMany({
      where,
      include: {
        client: { select: { id: true, name: true } },
        createdBy: { select: { name: true } },
      },
      orderBy: { orderDate: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ])

  return NextResponse.json({ orders, total, page, pageSize, totalPages: Math.ceil(total / pageSize) })
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!can(session.user.role as UserRole, 'purchaseOrders:create')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  const body = await req.json()
  const parsed = createPurchaseOrderSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos inválidos', details: parsed.error.flatten() }, { status: 422 })
  }

  const order = await prisma.purchaseOrder.create({
    data: {
      clientId: parsed.data.clientId,
      institutionName: parsed.data.institutionName,
      ruc: parsed.data.ruc || null,
      orderNumber: parsed.data.orderNumber,
      orderDate: new Date(parsed.data.orderDate),
      estimatedPaymentDate: parsed.data.estimatedPaymentDate ? new Date(parsed.data.estimatedPaymentDate) : null,
      amount: new Prisma.Decimal(parsed.data.amount),
      gallons: parsed.data.gallons ? new Prisma.Decimal(parsed.data.gallons) : null,
      notes: parsed.data.notes || null,
      createdById: session.user.id,
    },
  })

  return NextResponse.json(order, { status: 201 })
}
