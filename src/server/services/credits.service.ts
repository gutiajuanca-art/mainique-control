import { CreditStatus, Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { invalidateSalesCaches } from '@/lib/redis'
import { createAuditLog } from './audit.service'
import type { RegisterPaymentInput } from '@/lib/validations'

export async function recalculateCreditStatus(creditId: string): Promise<void> {
  const credit = await prisma.credit.findUnique({
    where: { id: creditId },
    include: {
      payments: { where: { isVoided: false } },
    },
  })
  if (!credit) throw new Error('Crédito no encontrado')

  const paidAmount = credit.payments.reduce(
    (sum, p) => sum.plus(p.amount),
    new Prisma.Decimal(0)
  )
  const pendingAmount = credit.originalAmount.minus(paidAmount)

  let status: CreditStatus
  if (pendingAmount.lte(0)) {
    status = CreditStatus.PAGADO
  } else if (paidAmount.eq(0)) {
    if (credit.promisedPaymentDate) {
      const daysPast = Math.floor(
        (Date.now() - credit.promisedPaymentDate.getTime()) / (1000 * 60 * 60 * 24)
      )
      if (daysPast > 30) status = CreditStatus.MOROSO
      else if (daysPast > 0) status = CreditStatus.VENCIDO
      else status = CreditStatus.PENDIENTE
    } else {
      status = CreditStatus.PENDIENTE
    }
  } else {
    if (credit.promisedPaymentDate) {
      const daysPast = Math.floor(
        (Date.now() - credit.promisedPaymentDate.getTime()) / (1000 * 60 * 60 * 24)
      )
      if (daysPast > 30) status = CreditStatus.MOROSO
      else if (daysPast > 0) status = CreditStatus.VENCIDO
      else status = CreditStatus.PARCIAL
    } else {
      status = CreditStatus.PARCIAL
    }
  }

  await prisma.credit.update({
    where: { id: creditId },
    data: {
      paidAmount: paidAmount.lte(0) ? new Prisma.Decimal(0) : paidAmount,
      pendingAmount: pendingAmount.lte(0) ? new Prisma.Decimal(0) : pendingAmount,
      status,
    },
  })

  // Update client debtor flag
  if (status === CreditStatus.PAGADO) {
    const otherPending = await prisma.credit.count({
      where: {
        clientId: credit.clientId,
        id: { not: creditId },
        status: { in: [CreditStatus.PENDIENTE, CreditStatus.PARCIAL, CreditStatus.VENCIDO, CreditStatus.MOROSO] },
      },
    })
    if (otherPending === 0) {
      await prisma.client.update({ where: { id: credit.clientId }, data: { isDebtor: false } })
    }
  } else {
    // PENDIENTE, PARCIAL, VENCIDO, MOROSO — client still has debt
    await prisma.client.update({ where: { id: credit.clientId }, data: { isDebtor: true } })
  }
}

export async function registerPayment(
  input: RegisterPaymentInput,
  userId: string
): Promise<{ paymentId: string }> {
  const credit = await prisma.credit.findUnique({
    where: { id: input.creditId },
    include: { payments: { where: { isVoided: false } } },
  })
  if (!credit) throw new Error('Crédito no encontrado')
  if (credit.status === CreditStatus.PAGADO) throw new Error('El crédito ya está pagado')

  const pending = credit.originalAmount.minus(
    credit.payments.reduce((s, p) => s.plus(p.amount), new Prisma.Decimal(0))
  )

  if (new Prisma.Decimal(input.amount).gt(pending)) {
    throw new Error(`El monto excede el saldo pendiente (S/ ${pending.toFixed(2)})`)
  }

  const payment = await prisma.$transaction(async (tx) => {
    const p = await tx.creditPayment.create({
      data: {
        creditId: credit.id,
        clientId: credit.clientId,
        amount: new Prisma.Decimal(input.amount),
        paymentMethod: input.paymentMethod,
        paymentDate: input.paymentDate ? new Date(input.paymentDate) : new Date(),
        notes: input.notes || null,
        createdById: userId,
      },
    })
    return p
  })

  await recalculateCreditStatus(credit.id)
  await invalidateSalesCaches(new Date())

  await createAuditLog({
    userId,
    action: 'PAYMENT',
    entity: 'CreditPayment',
    entityId: payment.id,
    newValues: { creditId: credit.id, amount: input.amount, method: input.paymentMethod },
  })

  return { paymentId: payment.id }
}

export async function voidPayment(
  paymentId: string,
  reason: string,
  userId: string
): Promise<void> {
  const payment = await prisma.creditPayment.findUnique({ where: { id: paymentId } })
  if (!payment) throw new Error('Pago no encontrado')
  if (payment.isVoided) throw new Error('El pago ya está anulado')

  await prisma.creditPayment.update({
    where: { id: paymentId },
    data: { isVoided: true, voidReason: reason, voidedAt: new Date() },
  })

  await recalculateCreditStatus(payment.creditId)
  await invalidateSalesCaches(new Date())

  await createAuditLog({
    userId,
    action: 'VOID',
    entity: 'CreditPayment',
    entityId: paymentId,
    newValues: { reason },
  })
}

export async function updateOverdueCredits(): Promise<void> {
  const now = new Date()
  const credits = await prisma.credit.findMany({
    where: {
      status: { in: [CreditStatus.PENDIENTE, CreditStatus.PARCIAL, CreditStatus.VENCIDO] },
      promisedPaymentDate: { lt: now },
    },
    select: { id: true },
  })

  for (const credit of credits) {
    await recalculateCreditStatus(credit.id)
  }
}

export async function deletePayment(paymentId: string, userId: string): Promise<void> {
  const payment = await prisma.creditPayment.findUnique({ where: { id: paymentId } })
  if (!payment) throw new Error('Pago no encontrado')

  const creditId = payment.creditId
  await prisma.creditPayment.delete({ where: { id: paymentId } })
  await recalculateCreditStatus(creditId)
  await invalidateSalesCaches(new Date())

  await createAuditLog({
    userId,
    action: 'DELETE',
    entity: 'CreditPayment',
    entityId: paymentId,
    newValues: { note: 'Eliminado por duplicado/error' },
  })
}

export async function deleteCredit(creditId: string, userId: string): Promise<void> {
  const credit = await prisma.credit.findUnique({
    where: { id: creditId },
    include: { payments: { where: { isVoided: false } } },
  })
  if (!credit) throw new Error('Crédito no encontrado')
  if (credit.payments.length > 0) throw new Error('No se puede eliminar un crédito con pagos registrados')

  const clientId = credit.clientId
  await prisma.credit.delete({ where: { id: creditId } })

  const remaining = await prisma.credit.count({
    where: {
      clientId,
      status: { in: [CreditStatus.PENDIENTE, CreditStatus.PARCIAL, CreditStatus.VENCIDO, CreditStatus.MOROSO] },
    },
  })
  if (remaining === 0) {
    await prisma.client.update({ where: { id: clientId }, data: { isDebtor: false } })
  }

  await createAuditLog({
    userId,
    action: 'DELETE',
    entity: 'Credit',
    entityId: creditId,
    newValues: { note: 'Eliminado sin pagos' },
  })
}

export async function getClientStatement(clientId: string) {
  const credits = await prisma.credit.findMany({
    where: { clientId },
    include: {
      payments: {
        where: { isVoided: false },
        orderBy: { paymentDate: 'asc' },
        include: { createdBy: { select: { name: true } } },
      },
      sale: {
        select: {
          date: true,
          clientId: true,
          client: { select: { name: true } },
          items: { include: { product: { select: { name: true } } } },
        },
      },
      createdBy: { select: { name: true } },
    },
    orderBy: { creditDate: 'asc' },
  })

  // Collect alternative names used for this client across sales
  const nameSet = new Set<string>()
  for (const c of credits) {
    if (c.sale?.client?.name) nameSet.add(c.sale.client.name)
  }
  // Also fetch directly from sales linked to this client
  const salesNames = await prisma.sale.findMany({
    where: { clientId },
    select: { client: { select: { name: true } } },
    distinct: ['clientId'],
    take: 1,
  })
  // Get the client's own current name
  const clientRecord = await prisma.client.findUnique({
    where: { id: clientId },
    select: { name: true, createdAt: true },
  })
  if (clientRecord) nameSet.add(clientRecord.name)

  const movements: Array<{
    date: Date
    description: string
    debit: number
    credit: number
    balance: number
    type: 'credit' | 'payment'
    referenceId: string
    createdBy: string
    paymentId: string | null
    creditId: string | null
  }> = []

  let balance = 0

  for (const c of credits) {
    balance += parseFloat(c.originalAmount.toString())
    movements.push({
      date: c.creditDate,
      description: `Crédito por venta`,
      debit: parseFloat(c.originalAmount.toString()),
      credit: 0,
      balance,
      type: 'credit',
      referenceId: c.id,
      createdBy: c.createdBy?.name ?? '—',
      paymentId: null,
      creditId: c.payments.length === 0 ? c.id : null,
    })

    for (const p of c.payments) {
      balance -= parseFloat(p.amount.toString())
      movements.push({
        date: p.paymentDate,
        description: `Pago ${p.paymentMethod}`,
        debit: 0,
        credit: parseFloat(p.amount.toString()),
        balance,
        type: 'payment',
        referenceId: p.id,
        createdBy: p.createdBy?.name ?? '—',
        paymentId: p.id,
        creditId: null,
      })
    }
  }

  return {
    movements,
    alternativeNames: Array.from(nameSet),
    totalDebt: credits.reduce((s, c) => s + parseFloat(c.originalAmount.toString()), 0),
    totalPaid: credits.reduce((s, c) => s + parseFloat(c.paidAmount.toString()), 0),
    totalPending: credits.reduce((s, c) => s + parseFloat(c.pendingAmount.toString()), 0),
    overdueCredits: credits.filter((c) => c.status === CreditStatus.VENCIDO).length,
    delinquentCredits: credits.filter((c) => c.status === CreditStatus.MOROSO).length,
  }
}
