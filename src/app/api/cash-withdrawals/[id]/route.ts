import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { updateCashWithdrawalSchema } from '@/lib/validations'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { id } = await params
  const record = await prisma.cashWithdrawal.findUnique({ where: { id } })
  if (!record) return NextResponse.json({ error: 'Retiro no encontrado' }, { status: 404 })

  let body: unknown
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Body inválido' }, { status: 400 }) }

  const parsed = updateCashWithdrawalSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })

  const { amount, depositMethod, notes, date } = parsed.data

  const updated = await prisma.cashWithdrawal.update({
    where: { id },
    data: {
      ...(amount !== undefined && { amount }),
      ...(depositMethod !== undefined && { depositMethod }),
      ...(notes !== undefined && { notes: notes || null }),
      ...(date !== undefined && { date: new Date(date) }),
    },
    include: { createdBy: { select: { name: true } } },
  })

  return NextResponse.json(updated)
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (session.user.role !== 'ADMIN') return NextResponse.json({ error: 'Solo administradores pueden eliminar' }, { status: 403 })

  const { id } = await params
  const record = await prisma.cashWithdrawal.findUnique({ where: { id } })
  if (!record) return NextResponse.json({ error: 'Retiro no encontrado' }, { status: 404 })

  await prisma.cashWithdrawal.delete({ where: { id } })
  return NextResponse.json({ ok: true })
}
