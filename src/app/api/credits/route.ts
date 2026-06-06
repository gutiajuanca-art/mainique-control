import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { updateOverdueCredits } from '@/server/services/credits.service'
import { Prisma } from '@prisma/client'
import type { CreditStatus } from '@prisma/client'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  // Update overdue statuses on each credits view
  await updateOverdueCredits()

  const { searchParams } = req.nextUrl
  const status = searchParams.get('status') as CreditStatus | null
  const clientId = searchParams.get('clientId')
  const name = searchParams.get('name')?.trim()
  const dni = searchParams.get('dni')?.trim()
  const startDate = searchParams.get('startDate')
  const endDate = searchParams.get('endDate')
  const page = parseInt(searchParams.get('page') ?? '1')
  const pageSize = parseInt(searchParams.get('pageSize') ?? '20')

  const where: Prisma.CreditWhereInput = {
    ...(status ? { status } : {}),
    ...(clientId ? { clientId } : {}),
    ...(name ? { client: { name: { contains: name, mode: 'insensitive' } } } : {}),
    ...(dni ? { client: { dni: { contains: dni, mode: 'insensitive' } } } : {}),
    ...(startDate || endDate ? {
      creditDate: {
        ...(startDate ? { gte: new Date(startDate) } : {}),
        ...(endDate ? { lte: new Date(endDate + 'T23:59:59') } : {}),
      }
    } : {}),
  }

  const [total, credits] = await prisma.$transaction([
    prisma.credit.count({ where }),
    prisma.credit.findMany({
      where,
      include: {
        client: { select: { id: true, name: true, phone: true } },
        sale: { select: { id: true, date: true, items: { include: { product: { select: { name: true } } } } } },
        payments: { where: { isVoided: false }, orderBy: { paymentDate: 'asc' } },
        createdBy: { select: { name: true } },
      },
      orderBy: { creditDate: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ])

  return NextResponse.json({ credits, total, page, pageSize, totalPages: Math.ceil(total / pageSize) })
}
