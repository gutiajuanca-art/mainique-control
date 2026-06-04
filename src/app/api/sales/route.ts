import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { createSaleSchema } from '@/lib/validations'
import { createSale, getSales } from '@/server/services/sales.service'
import { can } from '@/lib/permissions'
import type { UserRole } from '@prisma/client'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { searchParams } = req.nextUrl
  const filters: Record<string, string> = {}
  for (const [key, value] of searchParams.entries()) filters[key] = value

  if (!can(session.user.role as UserRole, 'sales:view')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  // Empleados only see their own sales
  if (session.user.role === 'EMPLEADO') {
    filters.createdById = session.user.id
  }

  const result = await getSales({
    ...filters,
    page: filters.page ? parseInt(filters.page) : 1,
    pageSize: filters.pageSize ? parseInt(filters.pageSize) : 20,
  })

  return NextResponse.json(result)
}

export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  let body: unknown
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Body inválido' }, { status: 400 }) }
  const parsed = createSaleSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos inválidos', details: parsed.error.flatten() }, { status: 422 })
  }

  const requiredPermission = parsed.data.isLegacy ? 'sales:createLegacy' : 'sales:create'
  if (!can(session.user.role as UserRole, requiredPermission)) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  try {
    const sale = await createSale(parsed.data, session.user.id)
    return NextResponse.json(sale, { status: 201 })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Error al crear la venta'
    return NextResponse.json({ error: message }, { status: 400 })
  }
}
