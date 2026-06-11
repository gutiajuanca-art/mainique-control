import { PaymentMethod, Prisma, SaleStatus } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { invalidateSalesCaches } from '@/lib/redis'
import { createAuditLog } from './audit.service'
import { recalculateCreditStatus } from './credits.service'
import type { CreateSaleInput } from '@/lib/validations'

export async function createSale(input: CreateSaleInput, userId: string) {
  const product = await prisma.product.findMany({
    where: { id: { in: input.items.map((i) => i.productId) }, isActive: true },
  })

  const productMap = new Map(product.map((p) => [p.id, p]))

  const items = input.items.map((item) => {
    const prod = productMap.get(item.productId)
    if (!prod) throw new Error(`Producto no encontrado: ${item.productId}`)

    let quantity: number
    let gallons: number | null = null

    if (prod.type === 'COMBUSTIBLE') {
      if (item.inputMode === 'gallons') {
        gallons = item.inputValue
        quantity = item.inputValue
      } else {
        gallons = item.inputValue / item.unitPrice
        quantity = gallons
      }
    } else {
      quantity = item.inputValue
    }

    const subtotal = quantity * item.unitPrice

    return {
      productId: item.productId,
      quantity: new Prisma.Decimal(quantity.toFixed(4)),
      gallons: gallons !== null ? new Prisma.Decimal(gallons.toFixed(4)) : null,
      unitPrice: new Prisma.Decimal(item.unitPrice.toFixed(2)),
      subtotal: new Prisma.Decimal(subtotal.toFixed(2)),
      inputMode: item.inputMode,
    }
  })

  const subtotalSoles = items.reduce((s, i) => s.plus(i.subtotal), new Prisma.Decimal(0))
  const discountAmount = new Prisma.Decimal((input.discount ?? 0).toFixed(2))
  const totalSoles = subtotalSoles.minus(discountAmount).lessThan(0) ? new Prisma.Decimal(0) : subtotalSoles.minus(discountAmount)

  const sale = await prisma.$transaction(async (tx) => {
    // Resolve or auto-create client from inline form data
    let resolvedClientId: string | null = input.clientId || null

    if (input.clientData?.name?.trim()) {
      const { name, dni, ruc, clientType, phone } = input.clientData
      const cleanDni = dni?.length === 8 ? dni : null
      const cleanRuc = ruc?.length === 11 ? ruc : null
      const type = clientType ?? 'persona'

      const lookupKey = type === 'entidad' && cleanRuc
        ? { ruc: cleanRuc }
        : cleanDni ? { dni: cleanDni } : null

      if (lookupKey) {
        const existing = await tx.client.findUnique({ where: lookupKey })
        if (existing) {
          resolvedClientId = existing.id
          if (phone?.trim() && existing.phone !== phone.trim()) {
            await tx.client.update({ where: { id: existing.id }, data: { phone: phone.trim() } })
          }
        }
      }

      if (!resolvedClientId) {
        const created = await tx.client.create({
          data: {
            name: name.trim(),
            clientType: type,
            dni: cleanDni,
            ruc: cleanRuc,
            phone: phone?.trim() || null,
          },
        })
        resolvedClientId = created.id
      }
    }

    const newSale = await tx.sale.create({
      data: {
        date: input.date ? new Date(input.date) : new Date(),
        paymentMethod: input.paymentMethod as PaymentMethod,
        totalSoles,
        discount: discountAmount,
        clientId: resolvedClientId,
        createdById: userId,
        observation: input.observation || null,
        items: { create: items },
      },
      include: { items: { include: { product: true } }, client: true },
    })

    if (input.paymentMethod === 'CREDITO') {
      if (!resolvedClientId) throw new Error('Se requiere un cliente para ventas al crédito')

      const advance = new Prisma.Decimal((input.advancePayment ?? 0).toFixed(2))
      const pending = totalSoles.minus(advance).lessThan(0) ? new Prisma.Decimal(0) : totalSoles.minus(advance)
      const creditStatus = pending.lte(0) ? 'PAGADO' : advance.gt(0) ? 'PARCIAL' : 'PENDIENTE'

      const credit = await tx.credit.create({
        data: {
          clientId: resolvedClientId,
          saleId: newSale.id,
          originalAmount: totalSoles,
          paidAmount: advance,
          pendingAmount: pending,
          status: creditStatus as 'PAGADO' | 'PARCIAL' | 'PENDIENTE',
          promisedPaymentDate: input.promisedPaymentDate ? new Date(input.promisedPaymentDate) : null,
          notes: input.creditNotes || null,
          createdById: userId,
        },
      })

      if (advance.gt(0)) {
        await tx.creditPayment.create({
          data: {
            creditId: credit.id,
            clientId: resolvedClientId,
            amount: advance,
            paymentMethod: (input.advancePaymentMethod ?? 'EFECTIVO') as PaymentMethod,
            paymentDate: input.date ? new Date(input.date) : new Date(),
            notes: 'Pago inicial al registrar la venta',
            createdById: userId,
          },
        })
      }

      if (creditStatus !== 'PAGADO') {
        await tx.client.update({ where: { id: resolvedClientId }, data: { isDebtor: true } })
      }
    }

    if (input.paymentMethod === 'ORDEN_COMPRA') {
      if (!resolvedClientId) throw new Error('Se requiere un cliente para órdenes de compra')
      await tx.purchaseOrder.create({
        data: {
          saleId: newSale.id,
          clientId: resolvedClientId,
          institutionName: input.institutionName || 'Sin especificar',
          ruc: input.ruc || null,
          orderNumber: input.orderNumber || `OC-${Date.now()}`,
          orderDate: input.orderDate ? new Date(input.orderDate) : new Date(),
          estimatedPaymentDate: input.promisedPaymentDate ? new Date(input.promisedPaymentDate) : null,
          amount: totalSoles,
          createdById: userId,
        },
      })
    }

    // Deduct stock for each sold item (skip for legacy/retroactive sales)
    if (input.isLegacy) return newSale
    for (const computedItem of items) {
      const prod = productMap.get(computedItem.productId)
      if (!prod) continue
      if (prod.type === 'COMBUSTIBLE' && computedItem.gallons !== null) {
        const galAmount = parseFloat(computedItem.gallons.toString())
        if (galAmount > 0) {
          await tx.fuelStock.upsert({
            where: { productId: computedItem.productId },
            update: { gallons: { decrement: galAmount } },
            create: {
              productId: computedItem.productId,
              gallons: new Prisma.Decimal(0),
              notes: 'Auto-creado por primera venta',
              createdById: userId,
            },
          })
        }
      } else if (prod.type !== 'COMBUSTIBLE') {
        const qty = parseFloat(computedItem.quantity.toString())
        if (qty > 0) {
          await tx.product.update({
            where: { id: computedItem.productId },
            data: { stockQty: { decrement: qty } },
          })
        }
      }
    }

    return newSale
  })

  await invalidateSalesCaches(sale.date)
  await createAuditLog({
    userId,
    action: 'CREATE',
    entity: 'Sale',
    entityId: sale.id,
    newValues: { total: totalSoles.toString(), paymentMethod: input.paymentMethod },
  })

  // Check for low stock on non-fuel products sold in this sale
  const nonFuelProductIds = items
    .map(i => productMap.get(i.productId))
    .filter(p => p && p.type !== 'COMBUSTIBLE')
    .map(p => p!.id)

  const lowStockProducts = nonFuelProductIds.length > 0
    ? await prisma.product.findMany({
        where: { id: { in: nonFuelProductIds }, stockQty: { lt: 3 } },
        select: { name: true, stockQty: true, unit: true },
      })
    : []

  return {
    ...sale,
    lowStockProducts: lowStockProducts.map(p => ({
      name: p.name,
      stockQty: parseFloat((p.stockQty ?? 0).toString()),
      unit: p.unit,
    })),
  }
}

export async function voidSale(saleId: string, reason: string, userId: string): Promise<void> {
  const sale = await prisma.sale.findUnique({
    where: { id: saleId },
    include: { credit: true, dailyClosure: true },
  })
  if (!sale) throw new Error('Venta no encontrada')
  if (sale.status === SaleStatus.ANULADA) throw new Error('La venta ya está anulada')
  if (sale.dailyClosureId) throw new Error('No se puede anular una venta de un día cerrado')

  const oldValues = { status: sale.status, totalSoles: sale.totalSoles.toString() }

  await prisma.$transaction(async (tx) => {
    await tx.sale.update({
      where: { id: saleId },
      data: { status: SaleStatus.ANULADA, voidReason: reason, voidedAt: new Date() },
    })

    if (sale.credit) {
      await tx.credit.update({
        where: { id: sale.credit.id },
        data: { status: 'PAGADO', pendingAmount: new Prisma.Decimal(0) },
      })
    }
  })

  await invalidateSalesCaches(sale.date)
  await createAuditLog({
    userId,
    action: 'VOID',
    entity: 'Sale',
    entityId: saleId,
    oldValues,
    newValues: { status: 'ANULADA', reason },
  })
}

export async function unvoidSale(saleId: string, userId: string): Promise<void> {
  const sale = await prisma.sale.findUnique({
    where: { id: saleId },
    include: { credit: true, dailyClosure: true },
  })
  if (!sale) throw new Error('Venta no encontrada')
  if (sale.status !== SaleStatus.ANULADA) throw new Error('La venta no está anulada')
  if (sale.dailyClosureId) throw new Error('No se puede revertir una venta de un día cerrado')

  await prisma.$transaction(async (tx) => {
    await tx.sale.update({
      where: { id: saleId },
      data: { status: SaleStatus.ACTIVA, voidReason: null, voidedAt: null },
    })

    if (sale.credit) {
      const pending = sale.credit.originalAmount.minus(sale.credit.paidAmount)
      const status = pending.lte(0) ? 'PAGADO' : sale.credit.paidAmount.gt(0) ? 'PARCIAL' : 'PENDIENTE'
      await tx.credit.update({
        where: { id: sale.credit.id },
        data: { status: status as 'PAGADO' | 'PARCIAL' | 'PENDIENTE', pendingAmount: pending.lessThan(0) ? new Prisma.Decimal(0) : pending },
      })
    }
  })

  await invalidateSalesCaches(sale.date)
  await createAuditLog({
    userId,
    action: 'STATUS_CHANGE',
    entity: 'Sale',
    entityId: saleId,
    oldValues: { status: 'ANULADA' },
    newValues: { status: 'ACTIVA', note: 'Anulación revertida' },
  })
}

export async function getSales(filters: {
  startDate?: string
  endDate?: string
  paymentMethod?: string
  status?: string
  clientId?: string
  createdById?: string
  page?: number
  pageSize?: number
}) {
  const where: Prisma.SaleWhereInput = {}

  if (filters.startDate || filters.endDate) {
    where.date = {
      ...(filters.startDate ? { gte: new Date(filters.startDate) } : {}),
      ...(filters.endDate ? { lte: new Date(filters.endDate + 'T23:59:59') } : {}),
    }
  }
  if (filters.paymentMethod) where.paymentMethod = filters.paymentMethod as PaymentMethod
  if (filters.status) where.status = filters.status as SaleStatus
  if (filters.clientId) where.clientId = filters.clientId
  if (filters.createdById) where.createdById = filters.createdById

  const page = filters.page ?? 1
  const pageSize = filters.pageSize ?? 20

  const [total, sales] = await prisma.$transaction([
    prisma.sale.count({ where }),
    prisma.sale.findMany({
      where,
      include: {
        client: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
        items: { include: { product: { select: { id: true, name: true, type: true, unit: true } } } },
      },
      orderBy: { date: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ])

  return { sales, total, page, pageSize, totalPages: Math.ceil(total / pageSize) }
}
