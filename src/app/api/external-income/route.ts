import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { createExternalIncomeSchema } from '@/lib/validations'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const page = Math.max(1, parseInt(searchParams.get('page') ?? '1'))
  const pageSize = Math.min(50, parseInt(searchParams.get('pageSize') ?? '50'))

  const [items, total] = await Promise.all([
    prisma.externalIncome.findMany({
      include: { createdBy: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.externalIncome.count(),
  ])

  return NextResponse.json({ items, total })
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  let body: unknown
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Body inválido' }, { status: 400 }) }

  const parsed = createExternalIncomeSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 })
  }

  const { nombre, celular, fechaElegible, monto, notes } = parsed.data

  const item = await prisma.externalIncome.create({
    data: {
      nombre,
      celular: celular || null,
      fechaElegible: fechaElegible ? new Date(fechaElegible) : null,
      monto,
      notes: notes || null,
      createdById: session.user.id,
    },
    include: { createdBy: { select: { name: true } } },
  })

  return NextResponse.json(item, { status: 201 })
}
