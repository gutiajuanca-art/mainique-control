import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { updateClientSchema } from '@/lib/validations'
import { prisma } from '@/lib/prisma'
import { can } from '@/lib/permissions'
import type { UserRole } from '@prisma/client'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { id } = await params
  const client = await prisma.client.findUnique({
    where: { id },
    include: {
      credits: {
        include: { payments: { where: { isVoided: false } } },
        orderBy: { creditDate: 'desc' },
      },
      sales: { orderBy: { date: 'desc' }, take: 10 },
    },
  })

  if (!client) return NextResponse.json({ error: 'Cliente no encontrado' }, { status: 404 })
  return NextResponse.json(client)
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { id } = await params
  const body = await req.json()

  const role = session.user.role as UserRole
  if (!can(role, 'clients:edit')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }
  if ('isActive' in body && !can(role, 'clients:deactivate')) {
    return NextResponse.json({ error: 'Sin permisos para activar/desactivar clientes' }, { status: 403 })
  }

  const parsed = updateClientSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos inválidos', details: parsed.error.flatten() }, { status: 422 })
  }

  const client = await prisma.client.update({ where: { id }, data: parsed.data })
  return NextResponse.json(client)
}
