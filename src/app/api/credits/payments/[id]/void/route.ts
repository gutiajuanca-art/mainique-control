import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { voidPayment } from '@/server/services/credits.service'
import { can } from '@/lib/permissions'
import type { UserRole } from '@prisma/client'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!can(session.user.role as UserRole, 'credits:payment:void')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  const { id } = await params
  const body = await req.json()
  const reason = body.reason as string
  if (!reason || reason.length < 5) {
    return NextResponse.json({ error: 'El motivo debe tener al menos 5 caracteres' }, { status: 422 })
  }

  try {
    await voidPayment(id, reason, session.user.id)
    return NextResponse.json({ success: true })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Error al anular el pago'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
