import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { updateUserSchema, changePasswordSchema } from '@/lib/validations'
import { prisma } from '@/lib/prisma'
import { can } from '@/lib/permissions'
import { createAuditLog } from '@/server/services/audit.service'
import type { UserRole } from '@prisma/client'
import bcrypt from 'bcryptjs'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { id } = await params
  const body = await req.json()

  if (body.action === 'changePassword') {
    const parsed = changePasswordSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Datos inválidos', details: parsed.error.flatten() }, { status: 422 })
    }
    if (id !== session.user.id && !can(session.user.role as UserRole, 'users:changePassword')) {
      return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
    }

    const user = await prisma.user.findUnique({ where: { id }, select: { passwordHash: true } })
    if (!user) return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 })

    const valid = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash)
    if (!valid) return NextResponse.json({ error: 'Contraseña actual incorrecta' }, { status: 400 })

    const newHash = await bcrypt.hash(parsed.data.newPassword, 12)
    await prisma.user.update({ where: { id }, data: { passwordHash: newHash } })
    return NextResponse.json({ success: true })
  }

  if (!can(session.user.role as UserRole, 'users:edit')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  const parsed = updateUserSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos inválidos', details: parsed.error.flatten() }, { status: 422 })
  }

  const old = await prisma.user.findUnique({ where: { id }, select: { role: true, isActive: true } })

  if (parsed.data.role && parsed.data.role !== old?.role) {
    if (!can(session.user.role as UserRole, 'users:changeRole')) {
      return NextResponse.json({ error: 'Sin permisos para cambiar rol' }, { status: 403 })
    }
  }

  const user = await prisma.user.update({
    where: { id },
    data: parsed.data,
    select: { id: true, name: true, email: true, role: true, isActive: true },
  })

  if (parsed.data.role && old?.role !== parsed.data.role) {
    await createAuditLog({
      userId: session.user.id,
      action: 'ROLE_CHANGE',
      entity: 'User',
      entityId: id,
      oldValues: { role: old?.role ?? null },
      newValues: { role: parsed.data.role ?? null },
    })
  }

  return NextResponse.json(user)
}
