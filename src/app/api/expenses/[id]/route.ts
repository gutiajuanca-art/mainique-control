import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { updateExpenseSchema } from '@/lib/validations'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { id } = await params
  const record = await prisma.expense.findUnique({ where: { id } })
  if (!record) return NextResponse.json({ error: 'Gasto no encontrado' }, { status: 404 })

  let body: unknown
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Body inválido' }, { status: 400 }) }

  const parsed = updateExpenseSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })

  const { description, amount, date, notes } = parsed.data

  const updated = await prisma.expense.update({
    where: { id },
    data: {
      ...(description !== undefined && { description }),
      ...(amount !== undefined && { amount }),
      ...(date !== undefined && { date: new Date(date) }),
      ...(notes !== undefined && { notes: notes || null }),
    },
    include: { createdBy: { select: { name: true } } },
  })

  return NextResponse.json(updated)
}
