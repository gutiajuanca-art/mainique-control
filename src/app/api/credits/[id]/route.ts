import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { can } from '@/lib/permissions'
import { deleteCredit } from '@/server/services/credits.service'
import type { UserRole } from '@prisma/client'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { id } = await params
  const credit = await prisma.credit.findUnique({
    where: { id },
    include: {
      client: { select: { id: true, name: true, phone: true } },
      payments: { where: { isVoided: false }, orderBy: { paymentDate: 'asc' } },
      createdBy: { select: { name: true } },
    },
  })
  if (!credit) return NextResponse.json({ error: 'Crédito no encontrado' }, { status: 404 })
  return NextResponse.json(credit)
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { id } = await params
  const credit = await prisma.credit.findUnique({ where: { id } })
  if (!credit) return NextResponse.json({ error: 'Crédito no encontrado' }, { status: 404 })

  let body: Record<string, unknown>
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Body inválido' }, { status: 400 }) }

  const data: Record<string, unknown> = {}
  if (body.promisedPaymentDate !== undefined) {
    data.promisedPaymentDate = body.promisedPaymentDate ? new Date(body.promisedPaymentDate as string) : null
  }
  if (body.notes !== undefined) data.notes = body.notes || null
  if (body.status !== undefined) {
    const validStatuses = ['PENDIENTE', 'PARCIAL', 'PAGADO', 'VENCIDO', 'MOROSO']
    if (!validStatuses.includes(body.status as string)) {
      return NextResponse.json({ error: 'Estado inválido' }, { status: 400 })
    }
    data.status = body.status
  }

  const updated = await prisma.credit.update({ where: { id }, data })
  return NextResponse.json(updated)
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!can(session.user.role as UserRole, 'credits:delete')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  const { id } = await params
  try {
    await deleteCredit(id, session.user.id)
    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Error al eliminar' },
      { status: 400 }
    )
  }
}
