import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { id } = await params

  const item = await prisma.externalIncome.findUnique({ where: { id } })
  if (!item) return NextResponse.json({ error: 'Registro no encontrado' }, { status: 404 })

  // Only admin or creator can delete
  if (session.user.role !== 'ADMIN' && item.createdById !== session.user.id) {
    return NextResponse.json({ error: 'Sin permiso para eliminar este registro' }, { status: 403 })
  }

  await prisma.externalIncome.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
