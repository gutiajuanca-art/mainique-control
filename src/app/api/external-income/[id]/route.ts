import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { id } = await params

  const item = await prisma.externalIncome.findUnique({ where: { id } })
  if (!item) return NextResponse.json({ error: 'Registro no encontrado' }, { status: 404 })

  let body: Record<string, unknown>
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Body inválido' }, { status: 400 }) }

  const data: Record<string, unknown> = {}
  if (body.nombre !== undefined) data.nombre = String(body.nombre).trim()
  if (body.celular !== undefined) data.celular = body.celular || null
  if (body.fechaElegible !== undefined) data.fechaElegible = body.fechaElegible ? new Date(body.fechaElegible as string) : null
  if (body.monto !== undefined) data.monto = Number(body.monto)
  if (body.notes !== undefined) data.notes = body.notes || null

  const updated = await prisma.externalIncome.update({
    where: { id },
    data,
    include: { createdBy: { select: { name: true } } },
  })
  return NextResponse.json(updated)
}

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
