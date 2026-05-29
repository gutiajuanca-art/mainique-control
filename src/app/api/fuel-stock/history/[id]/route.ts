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
  const log = await prisma.fuelStockLog.findUnique({ where: { id } })
  if (!log) return NextResponse.json({ error: 'Registro no encontrado' }, { status: 404 })

  await prisma.fuelStockLog.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
