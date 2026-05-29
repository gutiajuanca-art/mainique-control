import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { voidSaleSchema } from '@/lib/validations'
import { voidSale } from '@/server/services/sales.service'
import { can } from '@/lib/permissions'
import type { UserRole } from '@prisma/client'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!can(session.user.role as UserRole, 'sales:void')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  const { id } = await params
  const body = await req.json()
  const parsed = voidSaleSchema.safeParse({ saleId: id, ...body })
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos inválidos', details: parsed.error.flatten() }, { status: 422 })
  }

  try {
    await voidSale(id, parsed.data.reason, session.user.id)
    return NextResponse.json({ success: true })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Error al anular la venta'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
