import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { payExternalIncomeSchema } from '@/lib/validations'

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { id } = await params

  let body: unknown
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Body inválido' }, { status: 400 }) }

  const parsed = payExternalIncomeSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
  }

  const item = await prisma.externalIncome.findUnique({ where: { id } })
  if (!item) return NextResponse.json({ error: 'Registro no encontrado' }, { status: 404 })

  const monto = parseFloat(item.monto.toString())
  const montoPagado = parseFloat(item.montoPagado.toString())
  const pendiente = monto - montoPagado

  if (pendiente <= 0) {
    return NextResponse.json({ error: 'Este registro ya está completamente pagado' }, { status: 400 })
  }

  const pago = Math.min(parsed.data.amount, pendiente)
  const nuevoMontoPagado = montoPagado + pago

  const updated = await prisma.externalIncome.update({
    where: { id },
    data: { montoPagado: nuevoMontoPagado },
    include: { createdBy: { select: { name: true } } },
  })

  return NextResponse.json(updated)
}
