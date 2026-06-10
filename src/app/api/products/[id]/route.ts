import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { updateProductSchema } from '@/lib/validations'
import { prisma } from '@/lib/prisma'
import { can } from '@/lib/permissions'
import { cacheDel, CACHE_KEYS } from '@/lib/redis'
import { createAuditLog } from '@/server/services/audit.service'
import type { UserRole } from '@prisma/client'

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!can(session.user.role as UserRole, 'products:edit')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  const { id } = await params

  const product = await prisma.product.findUnique({ where: { id } })
  if (!product) return NextResponse.json({ error: 'Producto no encontrado' }, { status: 404 })

  if (product.type === 'COMBUSTIBLE' && (session.user.role as UserRole) !== 'ADMIN') {
    return NextResponse.json({ error: 'Solo administradores pueden eliminar productos de tipo combustible' }, { status: 403 })
  }

  // Block deletion if product has associated sales
  const salesCount = await prisma.saleItem.count({ where: { productId: id } })
  if (salesCount > 0) {
    return NextResponse.json(
      { error: `Este producto tiene ${salesCount} venta(s) registrada(s). No se puede eliminar permanentemente.` },
      { status: 409 }
    )
  }

  await prisma.fuelStock.deleteMany({ where: { productId: id } })
  await prisma.product.delete({ where: { id } })
  await cacheDel(CACHE_KEYS.ACTIVE_PRODUCTS)

  await createAuditLog({
    userId: session.user.id,
    action: 'DELETE',
    entity: 'Product',
    entityId: id,
    oldValues: { name: product.name, type: product.type },
    newValues: undefined,
  })

  return NextResponse.json({ ok: true })
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!can(session.user.role as UserRole, 'products:edit')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  const { id } = await params
  const body = await req.json()
  const parsed = updateProductSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos inválidos', details: parsed.error.flatten() }, { status: 422 })
  }

  const old = await prisma.product.findUnique({ where: { id } })
  if (!old) return NextResponse.json({ error: 'Producto no encontrado' }, { status: 404 })
  if (old.type === 'COMBUSTIBLE' && (session.user.role as UserRole) !== 'ADMIN') {
    return NextResponse.json({ error: 'Solo administradores pueden editar productos de tipo combustible' }, { status: 403 })
  }

  const product = await prisma.product.update({ where: { id }, data: parsed.data })

  if (parsed.data.price && old?.price.toString() !== parsed.data.price.toString()) {
    await createAuditLog({
      userId: session.user.id,
      action: 'UPDATE',
      entity: 'Product',
      entityId: id,
      oldValues: { price: old?.price.toString() ?? null },
      newValues: { price: parsed.data.price ?? null },
    })
  }

  await cacheDel(CACHE_KEYS.ACTIVE_PRODUCTS)
  return NextResponse.json(product)
}
