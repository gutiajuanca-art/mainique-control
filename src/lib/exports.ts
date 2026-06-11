import * as XLSX from 'xlsx'
import type { DailyReportData, MonthlyReportData } from '@/server/services/reports.service'

// ─── Excel Export ─────────────────────────────────────────────────────────────

export function exportDailyReportExcel(report: DailyReportData): Uint8Array {
  const wb = XLSX.utils.book_new()

  const summaryData = [
    ['Reporte Diario - Grifo Mainique E.I.R.L.'],
    ['Fecha:', report.date],
    [],
    ['RESUMEN', ''],
    ['Total Ventas (S/)', report.totalSales],
    ['Efectivo', report.totalCash],
    ['Yape', report.totalYape],
    ['BCP', report.totalBcp],
    ['BBVA', report.totalBbva],
    ['Banco Nación', report.totalBancoNacion],
    ['Otros', report.totalOthers],
    ['Cobros de crédito', report.creditPaymentsReceived],
    ['Créditos generados', report.totalCreditsGenerated],
    ['Órdenes de Compra', report.totalOrdersGenerated],
    ['Ventas Anuladas', report.totalVoided],
    [],
    ['Gastos del Grifo', report.totalExpenses],
    ['Retiros en Efectivo', report.totalWithdrawals],
    ['Ingreso Neto', report.netIncome],
  ]
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryData)
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumen')

  const productData = [
    ['Producto', 'Tipo', 'Total S/', 'Galones', 'N° Ventas'],
    ...report.byProduct.map(p => [p.productName, p.type, p.totalSoles, p.totalGallons, p.salesCount]),
  ]
  const wsProducts = XLSX.utils.aoa_to_sheet(productData)
  XLSX.utils.book_append_sheet(wb, wsProducts, 'Por Producto')

  const salesData = [
    ['Fecha/Hora', 'Cliente', 'Usuario', 'Forma Pago', 'Total', 'Estado'],
    ...report.sales.map(s => [
      new Date(s.date).toLocaleString('es-PE'),
      s.client ?? '—',
      s.user,
      s.paymentMethod,
      s.totalSoles,
      s.status,
    ]),
  ]
  const wsSales = XLSX.utils.aoa_to_sheet(salesData)
  XLSX.utils.book_append_sheet(wb, wsSales, 'Ventas')

  const expensesData = [
    ['Hora', 'Descripción', 'Notas', 'Registrado por', 'Monto (S/)'],
    ...report.expenses.map(e => [
      new Date(e.date).toLocaleString('es-PE'),
      e.description,
      e.notes ?? '',
      e.createdBy,
      e.amount,
    ]),
    ...(report.expenses.length > 0 ? [['', 'TOTAL', '', '', report.totalExpenses]] : []),
  ]
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(expensesData), 'Gastos')

  const DEPOSIT_LABELS: Record<string, string> = {
    YAPE: 'Yape', BCP: 'BCP', BBVA: 'BBVA', BANCO_NACION: 'Banco de la Nación', OTROS: 'Otros',
  }
  const withdrawalsData = [
    ['Hora', 'Método depósito', 'Monto (S/)', 'Notas', 'Registrado por'],
    ...report.withdrawals.map(w => [
      new Date(w.date).toLocaleString('es-PE'),
      DEPOSIT_LABELS[w.depositMethod] ?? w.depositMethod,
      w.amount,
      w.notes ?? '',
      w.createdBy,
    ]),
    ...(report.withdrawals.length > 0 ? [['', 'TOTAL', report.totalWithdrawals, '', '']] : []),
  ]
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(withdrawalsData), 'Retiros')

  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Uint8Array
}

export function exportMonthlyReportExcel(report: MonthlyReportData): Uint8Array {
  const wb = XLSX.utils.book_new()

  const monthNames = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']

  const summaryData = [
    ['Reporte Mensual - Grifo Mainique E.I.R.L.'],
    ['Período:', `${monthNames[report.month - 1]} ${report.year}`],
    [],
    ['RESUMEN', ''],
    ['Total Ventas', report.totalSales],
    ['Créditos Generados', report.totalCreditsGenerated],
    ['Créditos Cobrados', report.totalCreditsCobrados],
    ['Créditos Pendientes', report.totalCreditsPendientes],
    ['Créditos Morosos', report.totalCreditsMorosos],
    ['OC Pendientes', report.totalPurchaseOrdersPendientes],
    ['OC Cobradas', report.totalPurchaseOrdersCobradas],
  ]
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryData)
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumen')

  const productData = [
    ['Producto', 'Tipo', 'Total S/', 'Galones'],
    ...report.byProduct.map(p => [p.productName, p.type, p.totalSoles, p.totalGallons]),
  ]
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(productData), 'Por Producto')

  const methodData = [
    ['Forma de Pago', 'Total S/'],
    ...Object.entries(report.byMethod).map(([method, total]) => [method, total]),
  ]
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(methodData), 'Por Forma de Pago')

  const dailyData = [
    ['Fecha', 'Total S/', 'N° Ventas'],
    ...report.dailyBreakdown.map(d => [d.date, d.total, d.salesCount]),
  ]
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(dailyData), 'Detalle Diario')

  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Uint8Array
}
