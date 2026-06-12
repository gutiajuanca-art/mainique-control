import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { updateSaleSchema } from '@/lib/validations'
import { can } from '@/lib/permissions'
import type { UserRole } from '@prisma/client'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!can(session.user.role as UserRole, 'sales:edit')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  const { id } = await params
  const sale = await prisma.sale.findUnique({ where: { id } })
  if (!sale) return NextResponse.json({ error: 'Venta no encontrada' }, { status: 404 })
  if (sale.status === 'ANULADA') return NextResponse.json({ error: 'No se puede editar una venta anulada' }, { status: 400 })

  let body: unknown
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Body inválido' }, { status: 400 }) }

  const parsed = updateSaleSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })

  const { date, discount, observation, clientId, paymentMethod } = parsed.data

  const updated = await prisma.sale.update({
    where: { id },
    data: {
      ...(date !== undefined && { date: new Date(date) }),
      ...(discount !== undefined && { discount }),
      ...(observation !== undefined && { observation: observation || null }),
      ...(clientId !== undefined && { clientId: clientId || null }),
      ...(paymentMethod !== undefined && { paymentMethod }),
    },
    include: {
      client: { select: { id: true, name: true } },
      createdBy: { select: { id: true, name: true } },
      items: { include: { product: { select: { name: true, type: true } } } },
    },
  })

  return NextResponse.json(updated)
}
