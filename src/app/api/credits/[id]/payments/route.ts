import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { registerPaymentSchema } from '@/lib/validations'
import { registerPayment } from '@/server/services/credits.service'
import { can } from '@/lib/permissions'
import type { UserRole } from '@prisma/client'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!can(session.user.role as UserRole, 'credits:payment:create')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  const { id } = await params
  const body = await req.json()
  const parsed = registerPaymentSchema.safeParse({ creditId: id, ...body })
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos inválidos', details: parsed.error.flatten() }, { status: 422 })
  }

  try {
    const result = await registerPayment(parsed.data, session.user.id)
    return NextResponse.json(result, { status: 201 })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Error al registrar el pago'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
