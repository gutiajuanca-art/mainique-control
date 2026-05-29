import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { updatePurchaseOrderSchema } from '@/lib/validations'
import { prisma } from '@/lib/prisma'
import { can } from '@/lib/permissions'
import type { UserRole } from '@prisma/client'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!can(session.user.role as UserRole, 'purchaseOrders:edit')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  const { id } = await params
  const body = await req.json()
  const parsed = updatePurchaseOrderSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos inválidos', details: parsed.error.flatten() }, { status: 422 })
  }

  const order = await prisma.purchaseOrder.update({
    where: { id },
    data: {
      ...parsed.data,
      estimatedPaymentDate: parsed.data.estimatedPaymentDate ? new Date(parsed.data.estimatedPaymentDate) : undefined,
    },
  })

  return NextResponse.json(order)
}
