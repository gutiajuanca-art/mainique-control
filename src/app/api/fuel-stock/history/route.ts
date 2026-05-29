import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const productId = searchParams.get('productId')
  const limit = Math.min(parseInt(searchParams.get('limit') ?? '50'), 200)

  const logs = await prisma.fuelStockLog.findMany({
    where: productId ? { productId } : {},
    include: {
      createdBy: { select: { name: true } },
      product: { select: { name: true, fuelCategory: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
  })

  return NextResponse.json({ logs })
}
