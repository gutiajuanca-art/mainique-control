import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { createProductSchema } from '@/lib/validations'
import { prisma } from '@/lib/prisma'
import { can } from '@/lib/permissions'
import { cacheDel, CACHE_KEYS } from '@/lib/redis'
import type { UserRole } from '@prisma/client'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { searchParams } = req.nextUrl
  const activeOnly = searchParams.get('active') !== 'false'
  const type = searchParams.get('type')

  const products = await prisma.product.findMany({
    where: {
      ...(activeOnly ? { isActive: true } : {}),
      ...(type ? { type: type as never } : {}),
    },
    orderBy: [{ type: 'asc' }, { name: 'asc' }],
  })

  return NextResponse.json(products)
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!can(session.user.role as UserRole, 'products:create')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  const body = await req.json()
  const parsed = createProductSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos inválidos', details: parsed.error.flatten() }, { status: 422 })
  }

  if (parsed.data.type === 'COMBUSTIBLE' && (session.user.role as UserRole) !== 'ADMIN') {
    return NextResponse.json({ error: 'Solo administradores pueden crear productos de tipo combustible' }, { status: 403 })
  }

  const product = await prisma.product.create({ data: parsed.data })
  await cacheDel(CACHE_KEYS.ACTIVE_PRODUCTS)
  return NextResponse.json(product, { status: 201 })
}
