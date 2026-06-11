import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { cacheGet, cacheSet, CACHE_KEYS, CACHE_TTL } from '@/lib/redis'

export interface DailyReportData {
  date: string
  totalSales: number           // actual cash received: cash sales + credit payments received
  totalExpenses: number        // cash expenses (DINERO type) deducted
  totalWithdrawals: number     // cash withdrawals (retiros en efectivo)
  netIncome: number            // totalSales - totalExpenses - totalWithdrawals
  totalCash: number
  totalYape: number
  totalBcp: number
  totalBbva: number
  totalBancoNacion: number
  totalOthers: number
  creditPaymentsReceived: number   // credit payments collected today
  totalCreditsGenerated: number    // CREDITO sales created today (not yet cash)
  totalOrdersGenerated: number     // ORDEN_COMPRA sales created today (not yet cash)
  totalVoided: number
  byProduct: Array<{ productName: string; type: string; totalSoles: number; totalGallons: number; salesCount: number }>
  sales: Array<{
    id: string
    date: string
    client: string | null
    user: string
    paymentMethod: string
    totalSoles: number
    status: string
    items: Array<{ product: string; quantity: number; gallons: number | null; unitPrice: number; subtotal: number }>
  }>
  withdrawals: Array<{
    date: string
    depositMethod: string
    amount: number
    notes: string | null
    createdBy: string
  }>
  expenses: Array<{
    date: string
    description: string
    expenseType: string
    amount: number
    notes: string | null
    createdBy: string
  }>
}

export async function getDailyReport(date: string): Promise<DailyReportData> {
  const cached = await cacheGet<DailyReportData>(CACHE_KEYS.DAILY_REPORT(date))
  if (cached) return cached

  const startDate = new Date(date)
  const endDate = new Date(date)
  endDate.setHours(23, 59, 59, 999)

  const [sales, creditPayments, expenses, withdrawals] = await prisma.$transaction([
    prisma.sale.findMany({
      where: { date: { gte: startDate, lte: endDate } },
      include: {
        client: { select: { name: true } },
        createdBy: { select: { name: true } },
        items: { include: { product: { select: { name: true, type: true } } } },
      },
      orderBy: { date: 'asc' },
    }),
    prisma.creditPayment.findMany({
      where: { paymentDate: { gte: startDate, lte: endDate }, isVoided: false },
      select: { amount: true },
    }),
    prisma.expense.findMany({
      where: { date: { gte: startDate, lte: endDate }, expenseType: 'DINERO' },
      select: { amount: true, date: true, description: true, expenseType: true, notes: true, createdBy: { select: { name: true } } },
      orderBy: { date: 'asc' },
    }),
    prisma.cashWithdrawal.findMany({
      where: { date: { gte: startDate, lte: endDate } },
      select: { amount: true, date: true, depositMethod: true, notes: true, createdBy: { select: { name: true } } },
      orderBy: { date: 'asc' },
    }),
  ])

  const activeSales = sales.filter((s) => s.status === 'ACTIVA')

  const sumByMethod = (method: string) =>
    activeSales
      .filter((s) => s.paymentMethod === method)
      .reduce((sum, s) => sum + parseFloat(s.totalSoles.toString()), 0)

  const byProduct = new Map<string, { productName: string; type: string; totalSoles: number; totalGallons: number; salesCount: number }>()
  for (const sale of activeSales) {
    for (const item of sale.items) {
      const key = item.productId
      const existing = byProduct.get(key) ?? { productName: item.product.name, type: item.product.type, totalSoles: 0, totalGallons: 0, salesCount: 0 }
      existing.totalSoles += parseFloat(item.subtotal.toString())
      existing.totalGallons += item.gallons ? parseFloat(item.gallons.toString()) : 0
      existing.salesCount += 1
      byProduct.set(key, existing)
    }
  }

  const totalCash = sumByMethod('EFECTIVO')
  const totalYape = sumByMethod('YAPE')
  const totalBcp = sumByMethod('BCP')
  const totalBbva = sumByMethod('BBVA')
  const totalBancoNacion = sumByMethod('BANCO_NACION')
  const totalOthers = sumByMethod('OTROS')
  const creditPaymentsReceived = creditPayments.reduce((s, p) => s + parseFloat(p.amount.toString()), 0)
  const totalExpenses = expenses.reduce((s, e) => s + parseFloat(e.amount.toString()), 0)
  const totalWithdrawals = withdrawals.reduce((s, w) => s + parseFloat(w.amount.toString()), 0)
  const grossIncome = totalCash + totalYape + totalBcp + totalBbva + totalBancoNacion + totalOthers + creditPaymentsReceived

  const report: DailyReportData = {
    date,
    totalSales: grossIncome,
    totalExpenses,
    totalWithdrawals,
    netIncome: grossIncome - totalExpenses - totalWithdrawals,
    totalCash,
    totalYape,
    totalBcp,
    totalBbva,
    totalBancoNacion,
    totalOthers,
    creditPaymentsReceived,
    totalCreditsGenerated: sumByMethod('CREDITO'),
    totalOrdersGenerated: sumByMethod('ORDEN_COMPRA'),
    totalVoided: sales
      .filter((s) => s.status === 'ANULADA')
      .reduce((s, sale) => s + parseFloat(sale.totalSoles.toString()), 0),
    byProduct: Array.from(byProduct.values()),
    expenses: expenses.map((e) => ({
      date: e.date.toISOString(),
      description: e.description,
      expenseType: e.expenseType,
      amount: parseFloat(e.amount.toString()),
      notes: e.notes,
      createdBy: e.createdBy.name,
    })),
    withdrawals: withdrawals.map((w) => ({
      date: w.date.toISOString(),
      depositMethod: w.depositMethod,
      amount: parseFloat(w.amount.toString()),
      notes: w.notes,
      createdBy: w.createdBy.name,
    })),
    sales: sales.map((s) => ({
      id: s.id,
      date: s.date.toISOString(),
      client: s.client?.name ?? null,
      user: s.createdBy.name,
      paymentMethod: s.paymentMethod,
      totalSoles: parseFloat(s.totalSoles.toString()),
      status: s.status,
      items: s.items.map((i) => ({
        product: i.product.name,
        quantity: parseFloat(i.quantity.toString()),
        gallons: i.gallons ? parseFloat(i.gallons.toString()) : null,
        unitPrice: parseFloat(i.unitPrice.toString()),
        subtotal: parseFloat(i.subtotal.toString()),
      })),
    })),
  }

  await cacheSet(CACHE_KEYS.DAILY_REPORT(date), report, CACHE_TTL.DAILY_REPORT)
  return report
}

export interface MonthlyReportData {
  year: number
  month: number
  totalSales: number           // actual cash: non-credit/OC sales + credit payments collected
  totalCashSales: number       // only direct cash sales (excludes CREDITO and ORDEN_COMPRA)
  creditPaymentsCollected: number   // credit payments received during the month
  byProduct: Array<{ productName: string; type: string; totalSoles: number; totalGallons: number }>
  byMethod: Record<string, number>  // only cash payment methods
  totalCreditsGenerated: number     // new credit obligations created this month
  totalCreditsCobrados: number
  totalCreditsPendientes: number
  totalCreditsMorosos: number
  totalPurchaseOrdersPendientes: number
  totalPurchaseOrdersCobradas: number
  dailyBreakdown: Array<{ date: string; total: number; salesCount: number }>
}

export async function getMonthlyReport(year: number, month: number): Promise<MonthlyReportData> {
  const cached = await cacheGet<MonthlyReportData>(CACHE_KEYS.MONTHLY_REPORT(year, month))
  if (cached) return cached

  const startDate = new Date(year, month - 1, 1)
  const endDate = new Date(year, month, 0, 23, 59, 59)

  const CASH_METHODS = ['EFECTIVO', 'YAPE', 'BCP', 'BBVA', 'BANCO_NACION', 'OTROS']

  const [sales, credits, purchaseOrders, monthCreditPayments] = await prisma.$transaction([
    prisma.sale.findMany({
      where: { date: { gte: startDate, lte: endDate }, status: 'ACTIVA' },
      include: { items: { include: { product: { select: { name: true, type: true } } } } },
    }),
    prisma.credit.findMany({
      where: { creditDate: { gte: startDate, lte: endDate } },
      select: { status: true, originalAmount: true },
    }),
    prisma.purchaseOrder.findMany({
      where: { orderDate: { gte: startDate, lte: endDate } },
      select: { status: true, amount: true },
    }),
    prisma.creditPayment.findMany({
      where: { paymentDate: { gte: startDate, lte: endDate }, isVoided: false },
      select: { amount: true, paymentDate: true },
    }),
  ])

  const byMethod: Record<string, number> = {}
  const byProduct = new Map<string, { productName: string; type: string; totalSoles: number; totalGallons: number }>()
  const dailyMap = new Map<string, { total: number; salesCount: number }>()

  let totalCashSales = 0
  for (const sale of sales) {
    const saleAmount = parseFloat(sale.totalSoles.toString())
    if (CASH_METHODS.includes(sale.paymentMethod)) {
      byMethod[sale.paymentMethod] = (byMethod[sale.paymentMethod] ?? 0) + saleAmount
      totalCashSales += saleAmount
    }

    const dateKey = sale.date.toISOString().split('T')[0]
    const d = dailyMap.get(dateKey) ?? { total: 0, salesCount: 0 }
    if (CASH_METHODS.includes(sale.paymentMethod)) d.total += saleAmount
    d.salesCount += 1
    dailyMap.set(dateKey, d)

    for (const item of sale.items) {
      const key = item.productId
      const existing = byProduct.get(key) ?? { productName: item.product.name, type: item.product.type, totalSoles: 0, totalGallons: 0 }
      existing.totalSoles += parseFloat(item.subtotal.toString())
      existing.totalGallons += item.gallons ? parseFloat(item.gallons.toString()) : 0
      byProduct.set(key, existing)
    }
  }

  const creditPaymentsCollected = monthCreditPayments.reduce((s, p) => s + parseFloat(p.amount.toString()), 0)

  // Add credit payments to daily breakdown
  for (const payment of monthCreditPayments) {
    const dateKey = payment.paymentDate.toISOString().split('T')[0]
    const d = dailyMap.get(dateKey) ?? { total: 0, salesCount: 0 }
    d.total += parseFloat(payment.amount.toString())
    dailyMap.set(dateKey, d)
  }

  const report: MonthlyReportData = {
    year,
    month,
    totalSales: totalCashSales + creditPaymentsCollected,
    totalCashSales,
    creditPaymentsCollected,
    byProduct: Array.from(byProduct.values()),
    byMethod,
    totalCreditsGenerated: credits.reduce((s, c) => s + parseFloat(c.originalAmount.toString()), 0),
    totalCreditsCobrados: credits.filter((c) => c.status === 'PAGADO').reduce((s, c) => s + parseFloat(c.originalAmount.toString()), 0),
    totalCreditsPendientes: credits.filter((c) => ['PENDIENTE', 'PARCIAL'].includes(c.status)).reduce((s, c) => s + parseFloat(c.originalAmount.toString()), 0),
    totalCreditsMorosos: credits.filter((c) => c.status === 'MOROSO').reduce((s, c) => s + parseFloat(c.originalAmount.toString()), 0),
    totalPurchaseOrdersPendientes: purchaseOrders.filter((p) => p.status === 'PENDIENTE').reduce((s, p) => s + parseFloat(p.amount.toString()), 0),
    totalPurchaseOrdersCobradas: purchaseOrders.filter((p) => p.status === 'COBRADA').reduce((s, p) => s + parseFloat(p.amount.toString()), 0),
    dailyBreakdown: Array.from(dailyMap.entries()).map(([date, v]) => ({ date, ...v })).sort((a, b) => a.date.localeCompare(b.date)),
  }

  await cacheSet(CACHE_KEYS.MONTHLY_REPORT(year, month), report, CACHE_TTL.MONTHLY_REPORT)
  return report
}

export async function getDashboardSummary(date: string) {
  const cached = await cacheGet<ReturnType<typeof computeDashboard>>(CACHE_KEYS.DASHBOARD_SUMMARY(date))
  if (cached) return cached
  const result = await computeDashboard(date)
  await cacheSet(CACHE_KEYS.DASHBOARD_SUMMARY(date), result, CACHE_TTL.DASHBOARD)
  return result
}

async function computeDashboard(date: string) {
  const now = new Date(date)
  const startOfDay = new Date(now)
  startOfDay.setHours(0, 0, 0, 0)
  const endOfDay = new Date(now)
  endOfDay.setHours(23, 59, 59, 999)
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)

  const CASH_METHODS_DASH = ['EFECTIVO', 'YAPE', 'BCP', 'BBVA', 'BANCO_NACION', 'OTROS'] as const

  const [
    todaySales,
    monthSales,
    pendingCredits,
    overdueCredits,
    delinquentCredits,
    pendingPurchaseOrders,
    recentSales,
    recentPayments,
  ] = await prisma.$transaction([
    prisma.sale.aggregate({
      where: { date: { gte: startOfDay, lte: endOfDay }, status: 'ACTIVA', paymentMethod: { in: [...CASH_METHODS_DASH] } },
      _sum: { totalSoles: true },
      _count: true,
    }),
    prisma.sale.aggregate({
      where: { date: { gte: startOfMonth, lte: endOfDay }, status: 'ACTIVA', paymentMethod: { in: [...CASH_METHODS_DASH] } },
      _sum: { totalSoles: true },
    }),
    prisma.credit.aggregate({
      where: { status: { in: ['PENDIENTE', 'PARCIAL'] } },
      _sum: { pendingAmount: true },
      _count: true,
    }),
    prisma.credit.aggregate({
      where: { status: 'VENCIDO' },
      _sum: { pendingAmount: true },
      _count: true,
    }),
    prisma.credit.aggregate({
      where: { status: 'MOROSO' },
      _sum: { pendingAmount: true },
      _count: true,
    }),
    prisma.purchaseOrder.aggregate({
      where: { status: 'PENDIENTE' },
      _sum: { amount: true },
      _count: true,
    }),
    prisma.sale.findMany({
      where: { date: { gte: startOfDay, lte: endOfDay } },
      include: {
        client: { select: { name: true } },
        createdBy: { select: { name: true } },
        items: { include: { product: { select: { name: true, type: true } } } },
      },
      orderBy: { date: 'desc' },
      take: 10,
    }),
    prisma.creditPayment.findMany({
      where: { isVoided: false },
      include: {
        client: { select: { name: true } },
        credit: { select: { originalAmount: true } },
      },
      orderBy: { paymentDate: 'desc' },
      take: 5,
    }),
  ])

  const lowStockProducts = await prisma.product.findMany({
    where: { type: { not: 'COMBUSTIBLE' }, isActive: true, stockQty: { lt: 3, not: null } },
    select: { id: true, name: true, stockQty: true, unit: true },
    orderBy: { stockQty: 'asc' },
  })

  const [todayCash, todayTransfers, todayCreditPayments, monthCreditPaymentsDash] = await Promise.all([
    prisma.sale.aggregate({
      where: { date: { gte: startOfDay, lte: endOfDay }, status: 'ACTIVA', paymentMethod: 'EFECTIVO' },
      _sum: { totalSoles: true },
    }),
    prisma.sale.aggregate({
      where: {
        date: { gte: startOfDay, lte: endOfDay },
        status: 'ACTIVA',
        paymentMethod: { in: ['YAPE', 'BCP', 'BBVA', 'BANCO_NACION'] },
      },
      _sum: { totalSoles: true },
    }),
    prisma.creditPayment.aggregate({
      where: { paymentDate: { gte: startOfDay, lte: endOfDay }, isVoided: false },
      _sum: { amount: true },
    }),
    prisma.creditPayment.aggregate({
      where: { paymentDate: { gte: startOfMonth, lte: endOfDay }, isVoided: false },
      _sum: { amount: true },
    }),
  ])

  const todayCreditPaymentsAmount = parseFloat((todayCreditPayments._sum.amount ?? new Prisma.Decimal(0)).toString())
  const monthCreditPaymentsAmount = parseFloat((monthCreditPaymentsDash._sum.amount ?? new Prisma.Decimal(0)).toString())

  return {
    todaySales: parseFloat((todaySales._sum.totalSoles ?? new Prisma.Decimal(0)).toString()) + todayCreditPaymentsAmount,
    todaySalesCount: todaySales._count,
    monthSales: parseFloat((monthSales._sum.totalSoles ?? new Prisma.Decimal(0)).toString()) + monthCreditPaymentsAmount,
    todayCash: parseFloat((todayCash._sum.totalSoles ?? new Prisma.Decimal(0)).toString()),
    todayTransfers: parseFloat((todayTransfers._sum.totalSoles ?? new Prisma.Decimal(0)).toString()),
    pendingCreditsAmount: parseFloat((pendingCredits._sum.pendingAmount ?? new Prisma.Decimal(0)).toString()),
    pendingCreditsCount: pendingCredits._count,
    overdueCreditsAmount: parseFloat((overdueCredits._sum.pendingAmount ?? new Prisma.Decimal(0)).toString()),
    overdueCreditsCount: overdueCredits._count,
    delinquentCreditsAmount: parseFloat((delinquentCredits._sum.pendingAmount ?? new Prisma.Decimal(0)).toString()),
    delinquentCreditsCount: delinquentCredits._count,
    pendingPurchaseOrdersAmount: parseFloat((pendingPurchaseOrders._sum.amount ?? new Prisma.Decimal(0)).toString()),
    pendingPurchaseOrdersCount: pendingPurchaseOrders._count,
    recentSales,
    recentPayments,
    lowStockProducts: lowStockProducts.map(p => ({
      id: p.id,
      name: p.name,
      stockQty: parseFloat((p.stockQty ?? 0).toString()),
      unit: p.unit,
    })),
  }
}
