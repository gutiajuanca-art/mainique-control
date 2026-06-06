import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { deletePayment } from '@/server/services/credits.service'
import { can } from '@/lib/permissions'
import type { UserRole } from '@prisma/client'

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!can(session.user.role as UserRole, 'credits:payment:void')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  const { id } = await params
  try {
    await deletePayment(id, session.user.id)
    return NextResponse.json({ success: true })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Error al eliminar el pago'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
