import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { createClientSchema } from '@/lib/validations'
import { prisma } from '@/lib/prisma'
import { can } from '@/lib/permissions'
import type { UserRole } from '@prisma/client'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { searchParams } = req.nextUrl
  const search = searchParams.get('search') ?? ''
  const isDebtor = searchParams.get('isDebtor')
  const includeInactive = searchParams.get('includeInactive') === 'true'
  const page = parseInt(searchParams.get('page') ?? '1')
  const pageSize = parseInt(searchParams.get('pageSize') ?? '20')

  const where = {
    ...(includeInactive ? {} : { isActive: true }),
    ...(search ? { OR: [
      { name: { contains: search, mode: 'insensitive' as const } },
      { dni: { contains: search, mode: 'insensitive' as const } },
    ]} : {}),
    ...(isDebtor !== null ? { isDebtor: isDebtor === 'true' } : {}),
  }

  const [total, clients] = await prisma.$transaction([
    prisma.client.count({ where }),
    prisma.client.findMany({
      where,
      orderBy: { name: 'asc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ])

  return NextResponse.json({ clients, total, page, pageSize, totalPages: Math.ceil(total / pageSize) })
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!can(session.user.role as UserRole, 'clients:create')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  const body = await req.json()
  const parsed = createClientSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos inválidos', details: parsed.error.flatten() }, { status: 422 })
  }

  const { dni, ruc, clientType, ...rest } = parsed.data as typeof parsed.data & { clientType: string }
  const client = await prisma.client.create({
    data: {
      ...rest,
      dni: dni || null,
      ruc: ruc || null,
    },
  })

  return NextResponse.json(client, { status: 201 })
}
