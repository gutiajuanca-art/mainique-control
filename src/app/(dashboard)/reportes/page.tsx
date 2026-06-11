'use client'

import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { Download, BarChart3 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell
} from 'recharts'

const fmt = (n: number) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(n)
const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899']

interface DailyReport {
  date: string; totalSales: number; totalExpenses: number; totalWithdrawals: number; netIncome: number
  totalCash: number; totalYape: number
  totalBcp: number; totalBbva: number; totalBancoNacion: number; totalOthers: number
  creditPaymentsReceived: number; totalCreditsGenerated: number; totalOrdersGenerated: number; totalVoided: number
  byProduct: Array<{ productName: string; type: string; totalSoles: number; totalGallons: number }>
  expenses: Array<{ date: string; description: string; amount: number; notes: string | null; createdBy: string }>
  withdrawals: Array<{ date: string; depositMethod: string; amount: number; notes: string | null; createdBy: string }>
}

interface MonthlyReport {
  year: number; month: number; totalSales: number; totalCashSales: number; creditPaymentsCollected: number
  byProduct: Array<{ productName: string; type: string; totalSoles: number; totalGallons: number }>
  byMethod: Record<string, number>
  totalCreditsGenerated: number; totalCreditsCobrados: number; totalCreditsPendientes: number
  totalCreditsMorosos: number; dailyBreakdown: Array<{ date: string; total: number; salesCount: number }>
}

interface SaleItem {
  product: { name: string; type: string }
  quantity: number; gallons: number | null; unitPrice: number; subtotal: number; inputMode: string
}
interface Sale {
  id: string; date: string; paymentMethod: string; totalSoles: number; discount: number
  status: string; client: { name: string } | null; createdBy: { name: string }; items: SaleItem[]
}

const METHOD_FILTER_OPTIONS = [
  { value: 'all', label: 'Todos' },
  { value: 'EFECTIVO', label: 'Efectivo' },
  { value: 'YAPE', label: 'Yape' },
  { value: 'BCP', label: 'BCP' },
  { value: 'BBVA', label: 'BBVA' },
  { value: 'BANCO_NACION', label: 'Banco Nación' },
  { value: 'CREDITO', label: 'Crédito' },
  { value: 'ORDEN_COMPRA', label: 'Orden Compra' },
]

export default function ReportesPage() {
  const [dailyDate, setDailyDate] = useState(new Date().toISOString().split('T')[0])
  const [monthYear, setMonthYear] = useState(new Date().getFullYear().toString())
  const [monthMonth, setMonthMonth] = useState((new Date().getMonth() + 1).toString())
  const [dailyReport, setDailyReport] = useState<DailyReport | null>(null)
  const [monthlyReport, setMonthlyReport] = useState<MonthlyReport | null>(null)
  const [dailyLoading, setDailyLoading] = useState(false)
  const [monthlyLoading, setMonthlyLoading] = useState(false)
  // Filtro por tipo de pago para ver detalle de ventas
  const [methodFilter, setMethodFilter] = useState('all')
  const [filteredSales, setFilteredSales] = useState<Sale[]>([])
  const [salesLoading, setSalesLoading] = useState(false)

  const fetchDaily = async () => {
    setDailyLoading(true)
    const res = await fetch(`/api/reports/daily?date=${dailyDate}`)
    if (res.ok) setDailyReport(await res.json())
    setDailyLoading(false)
  }

  const fetchMonthly = async () => {
    setMonthlyLoading(true)
    const res = await fetch(`/api/reports/monthly?year=${monthYear}&month=${monthMonth}`)
    if (res.ok) setMonthlyReport(await res.json())
    setMonthlyLoading(false)
  }

  const fetchFilteredSales = async (date: string, method: string) => {
    setSalesLoading(true)
    const params = new URLSearchParams({ startDate: date, endDate: date, pageSize: '200', status: 'ACTIVA' })
    if (method !== 'all') params.set('paymentMethod', method)
    const res = await fetch(`/api/sales?${params}`)
    if (res.ok) {
      const data = await res.json()
      setFilteredSales(data.sales ?? [])
    }
    setSalesLoading(false)
  }

  useEffect(() => { fetchDaily() }, [dailyDate])
  useEffect(() => { fetchMonthly() }, [monthYear, monthMonth])
  useEffect(() => { fetchFilteredSales(dailyDate, methodFilter) }, [dailyDate, methodFilter])

  const exportExcel = async (type: 'daily' | 'monthly') => {
    const params = type === 'daily'
      ? `date=${dailyDate}`
      : `year=${monthYear}&month=${monthMonth}`
    const res = await fetch(`/api/reports/${type}/export?${params}&format=xlsx`)
    if (!res.ok) { toast.error('Error al exportar'); return }
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `reporte_${type}_${type === 'daily' ? dailyDate : `${monthYear}_${monthMonth}`}.xlsx`
    a.click()
    URL.revokeObjectURL(url)
  }

  const paymentMethodData = dailyReport ? [
    { name: 'Efectivo', value: dailyReport.totalCash },
    { name: 'Yape', value: dailyReport.totalYape },
    { name: 'BCP', value: dailyReport.totalBcp },
    { name: 'BBVA', value: dailyReport.totalBbva },
    { name: 'Banco Nación', value: dailyReport.totalBancoNacion },
    { name: 'Cobros crédito', value: dailyReport.creditPaymentsReceived },
  ].filter(d => d.value > 0) : []

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <BarChart3 className="h-6 w-6 text-blue-600" />
        <h1 className="text-2xl font-bold">Reportes</h1>
      </div>

      <Tabs defaultValue="daily">
        <TabsList>
          <TabsTrigger value="daily">Reporte Diario</TabsTrigger>
          <TabsTrigger value="monthly">Reporte Mensual</TabsTrigger>
        </TabsList>

        {/* DAILY */}
        <TabsContent value="daily" className="space-y-6 mt-4">
          <div className="flex items-end gap-3">
            <div className="space-y-1">
              <Label>Fecha</Label>
              <Input type="date" value={dailyDate} onChange={e => setDailyDate(e.target.value)} className="w-48" />
            </div>
            <Button variant="outline" onClick={() => exportExcel('daily')}>
              <Download className="mr-2 h-4 w-4" />Excel
            </Button>
          </div>

          {dailyLoading ? (
            <div className="space-y-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
          ) : dailyReport ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="border-blue-300 bg-blue-50">
                  <CardContent className="pt-4 pb-3">
                    <p className="text-xs text-blue-600 font-medium">Total Ingresado</p>
                    <p className="text-lg font-bold text-blue-800">{fmt(dailyReport.totalSales)}</p>
                    <p className="text-xs text-blue-500 mt-1">efectivo + cobros crédito</p>
                  </CardContent>
                </Card>
                <Card className="border-red-300 bg-red-50">
                  <CardContent className="pt-4 pb-3">
                    <p className="text-xs text-red-600 font-medium">Gastos</p>
                    <p className="text-lg font-bold text-red-800">{fmt(dailyReport.totalExpenses)}</p>
                    <p className="text-xs text-red-500 mt-1">gastos en dinero</p>
                  </CardContent>
                </Card>
                <Card className="border-violet-300 bg-violet-50">
                  <CardContent className="pt-4 pb-3">
                    <p className="text-xs text-violet-600 font-medium">Retiros en Efectivo</p>
                    <p className="text-lg font-bold text-violet-800">{fmt(dailyReport.totalWithdrawals)}</p>
                    <p className="text-xs text-violet-500 mt-1">depósitos entregados en efectivo</p>
                  </CardContent>
                </Card>
                <Card className="border-green-300 bg-green-50">
                  <CardContent className="pt-4 pb-3">
                    <p className="text-xs text-green-600 font-medium">Ingreso Neto</p>
                    <p className="text-lg font-bold text-green-800">{fmt(dailyReport.netIncome)}</p>
                    <p className="text-xs text-green-500 mt-1">ingresado − gastos − retiros</p>
                  </CardContent>
                </Card>
                {[
                  { label: 'Efectivo', value: fmt(dailyReport.totalCash) },
                  { label: 'Yape', value: fmt(dailyReport.totalYape) },
                  { label: 'BCP', value: fmt(dailyReport.totalBcp) },
                  { label: 'BBVA', value: fmt(dailyReport.totalBbva) },
                  { label: 'Banco Nación', value: fmt(dailyReport.totalBancoNacion) },
                  { label: 'Cobros de crédito', value: fmt(dailyReport.creditPaymentsReceived) },
                  { label: 'Créditos generados', value: fmt(dailyReport.totalCreditsGenerated) },
                  { label: 'Órd. de compra', value: fmt(dailyReport.totalOrdersGenerated) },
                  { label: 'Anuladas', value: fmt(dailyReport.totalVoided) },
                ].map(({ label, value }) => (
                  <Card key={label}>
                    <CardContent className="pt-4 pb-3">
                      <p className="text-xs text-muted-foreground">{label}</p>
                      <p className="text-lg font-bold">{value}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <Card>
                  <CardHeader><CardTitle className="text-base">Por Producto</CardTitle></CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={200}>
                      <BarChart data={dailyReport.byProduct}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="productName" tick={{ fontSize: 11 }} />
                        <YAxis tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(v) => fmt(Number(v))} />
                        <Bar dataKey="totalSoles" fill="#3b82f6" name="S/" />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader><CardTitle className="text-base">Por Forma de Pago</CardTitle></CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={200}>
                      <PieChart>
                        <Pie data={paymentMethodData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, percent }) => `${name} ${((percent ?? 0) * 100).toFixed(0)}%`}>
                          {paymentMethodData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                        </Pie>
                        <Tooltip formatter={(v) => fmt(Number(v))} />
                      </PieChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>

              {/* Galones por combustible */}
              <Card>
                <CardHeader><CardTitle className="text-base">Galones por Combustible</CardTitle></CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-4">
                    {dailyReport.byProduct.filter(p => p.type === 'COMBUSTIBLE').map(p => (
                      <div key={p.productName} className="text-center border rounded-lg p-3">
                        <p className="text-xs text-muted-foreground">{p.productName}</p>
                        <p className="text-lg font-bold">{p.totalGallons.toFixed(2)} gal</p>
                        <p className="text-xs text-blue-600">{fmt(p.totalSoles)}</p>
                      </div>
                    ))}
                    {dailyReport.byProduct.filter(p => p.type === 'COMBUSTIBLE').length === 0 && (
                      <p className="text-muted-foreground text-sm col-span-3">Sin ventas de combustible</p>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Detalle de ventas con filtro por tipo de pago */}
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <CardTitle className="text-base">Ventas del día — detalle</CardTitle>
                    <div className="flex flex-wrap gap-1.5">
                      {METHOD_FILTER_OPTIONS.map(opt => (
                        <button key={opt.value} type="button"
                          onClick={() => setMethodFilter(opt.value)}
                          className={cn(
                            'px-2.5 py-1 rounded-md border text-xs transition-colors',
                            methodFilter === opt.value
                              ? 'border-blue-500 bg-blue-100 text-blue-800 font-medium'
                              : 'border-border hover:bg-muted/50'
                          )}>
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {salesLoading ? (
                    <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
                  ) : filteredSales.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-4 text-center">Sin ventas para este filtro</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b text-muted-foreground text-left">
                            <th className="py-2 pr-2 font-medium w-8">#</th>
                            <th className="py-2 pr-3 font-medium">Hora</th>
                            <th className="py-2 pr-3 font-medium">Detalle</th>
                            <th className="py-2 pr-3 font-medium">Cliente</th>
                            <th className="py-2 pr-3 font-medium">Pago</th>
                            <th className="py-2 font-medium text-right">Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredSales.map((sale, i) => (
                            <tr key={sale.id} className="border-b last:border-0 hover:bg-muted/20">
                              <td className="py-2 pr-2 align-top text-muted-foreground text-xs">{i + 1}</td>
                              <td className="py-2 pr-3 align-top text-muted-foreground">
                                {format(new Date(sale.date), 'HH:mm')}
                              </td>
                              <td className="py-2 pr-3 align-top max-w-[240px]">
                                {sale.items.map((item, i) => (
                                  <div key={i} className="leading-snug">
                                    <span className="font-medium">{item.product.name}</span>
                                    {item.product.type === 'COMBUSTIBLE' ? (
                                      item.inputMode === 'soles'
                                        ? <span className="text-blue-600"> · S/ {Number(item.subtotal).toFixed(2)} ({Number(item.gallons ?? item.quantity).toFixed(2)} gal)</span>
                                        : <span className="text-blue-600"> · {Number(item.quantity).toFixed(2)} gal (S/ {Number(item.subtotal).toFixed(2)})</span>
                                    ) : (
                                      <span className="text-green-600"> · {Number(item.quantity).toFixed(0)} × S/ {Number(item.unitPrice).toFixed(2)}</span>
                                    )}
                                  </div>
                                ))}
                                {Number(sale.discount) > 0 && (
                                  <div className="text-orange-600">Descuento: −S/ {Number(sale.discount).toFixed(2)}</div>
                                )}
                              </td>
                              <td className="py-2 pr-3 align-top text-muted-foreground">
                                {sale.client?.name ?? '—'}
                              </td>
                              <td className="py-2 pr-3 align-top">
                                <span className="font-medium">{sale.paymentMethod.replace('_', ' ')}</span>
                              </td>
                              <td className="py-2 align-top text-right font-semibold">
                                {fmt(sale.totalSoles)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="border-t font-semibold">
                            <td colSpan={5} className="py-2 text-right text-muted-foreground pr-3">
                              Total ({filteredSales.length} ventas):
                            </td>
                            <td className="py-2 text-right text-blue-700">
                              {fmt(filteredSales.reduce((s, v) => s + Number(v.totalSoles), 0))}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Gastos del día */}
              <Card>
                <CardHeader><CardTitle className="text-base">Gastos del día</CardTitle></CardHeader>
                <CardContent>
                  {dailyReport.expenses.length === 0 ? (
                    <p className="text-sm text-muted-foreground py-4 text-center">Sin gastos registrados para esta fecha</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b text-muted-foreground text-left">
                            <th className="py-2 pr-2 font-medium w-8">#</th>
                            <th className="py-2 pr-3 font-medium">Hora</th>
                            <th className="py-2 pr-3 font-medium">Descripción</th>
                            <th className="py-2 pr-3 font-medium">Notas</th>
                            <th className="py-2 pr-3 font-medium">Registrado por</th>
                            <th className="py-2 font-medium text-right">Monto</th>
                          </tr>
                        </thead>
                        <tbody>
                          {dailyReport.expenses.map((exp, i) => (
                            <tr key={i} className="border-b last:border-0 hover:bg-muted/20">
                              <td className="py-2 pr-2 text-muted-foreground text-xs">{i + 1}</td>
                              <td className="py-2 pr-3 text-muted-foreground">{format(new Date(exp.date), 'HH:mm')}</td>
                              <td className="py-2 pr-3 font-medium">{exp.description}</td>
                              <td className="py-2 pr-3 text-muted-foreground">{exp.notes ?? '—'}</td>
                              <td className="py-2 pr-3 text-muted-foreground">{exp.createdBy}</td>
                              <td className="py-2 text-right font-semibold text-red-700">{fmt(exp.amount)}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="border-t font-semibold">
                            <td colSpan={5} className="py-2 text-right text-muted-foreground pr-3">Total gastos:</td>
                            <td className="py-2 text-right text-red-700">{fmt(dailyReport.totalExpenses)}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Retiros del día */}
              {(dailyReport.withdrawals.length > 0) && (
                <Card>
                  <CardHeader><CardTitle className="text-base">Retiros en Efectivo del día</CardTitle></CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="border-b text-muted-foreground text-left">
                            <th className="py-2 pr-2 font-medium w-8">#</th>
                            <th className="py-2 pr-3 font-medium">Hora</th>
                            <th className="py-2 pr-3 font-medium">Método depósito</th>
                            <th className="py-2 pr-3 font-medium">Notas</th>
                            <th className="py-2 pr-3 font-medium">Registrado por</th>
                            <th className="py-2 font-medium text-right">Monto</th>
                          </tr>
                        </thead>
                        <tbody>
                          {dailyReport.withdrawals.map((w, i) => (
                            <tr key={i} className="border-b last:border-0 hover:bg-muted/20">
                              <td className="py-2 pr-2 text-muted-foreground text-xs">{i + 1}</td>
                              <td className="py-2 pr-3 text-muted-foreground">{format(new Date(w.date), 'HH:mm')}</td>
                              <td className="py-2 pr-3 font-medium">{w.depositMethod.replace('_', ' ')}</td>
                              <td className="py-2 pr-3 text-muted-foreground">{w.notes ?? '—'}</td>
                              <td className="py-2 pr-3 text-muted-foreground">{w.createdBy}</td>
                              <td className="py-2 text-right font-semibold text-violet-700">{fmt(w.amount)}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="border-t font-semibold">
                            <td colSpan={5} className="py-2 text-right text-muted-foreground pr-3">Total retiros:</td>
                            <td className="py-2 text-right text-violet-700">{fmt(dailyReport.totalWithdrawals)}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          ) : null}
        </TabsContent>

        {/* MONTHLY */}
        <TabsContent value="monthly" className="space-y-6 mt-4">
          <div className="flex items-end gap-3">
            <div className="space-y-1">
              <Label>Año</Label>
              <Input type="number" value={monthYear} onChange={e => setMonthYear(e.target.value)} className="w-28" />
            </div>
            <div className="space-y-1">
              <Label>Mes</Label>
              <Input type="number" min="1" max="12" value={monthMonth} onChange={e => setMonthMonth(e.target.value)} className="w-20" />
            </div>
            <Button variant="outline" onClick={() => exportExcel('monthly')}>
              <Download className="mr-2 h-4 w-4" />Excel
            </Button>
          </div>

          {monthlyLoading ? (
            <div className="space-y-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
          ) : monthlyReport ? (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="col-span-2 md:col-span-1 border-blue-300 bg-blue-50">
                  <CardContent className="pt-4 pb-3">
                    <p className="text-xs text-blue-600 font-medium">Total Ingresado</p>
                    <p className="text-lg font-bold text-blue-800">{fmt(monthlyReport.totalSales)}</p>
                    <p className="text-xs text-blue-500 mt-1">ventas + cobros crédito</p>
                  </CardContent>
                </Card>
                {[
                  { label: 'Ventas al contado', value: fmt(monthlyReport.totalCashSales) },
                  { label: 'Cobros de crédito', value: fmt(monthlyReport.creditPaymentsCollected) },
                  { label: 'Créditos generados', value: fmt(monthlyReport.totalCreditsGenerated) },
                  { label: 'Créditos cobrados', value: fmt(monthlyReport.totalCreditsCobrados) },
                  { label: 'Créditos pendientes', value: fmt(monthlyReport.totalCreditsPendientes) },
                  { label: 'Morosos', value: fmt(monthlyReport.totalCreditsMorosos) },
                ].map(({ label, value }) => (
                  <Card key={label}>
                    <CardContent className="pt-4 pb-3">
                      <p className="text-xs text-muted-foreground">{label}</p>
                      <p className="text-lg font-bold">{value}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Por forma de pago mensual */}
              {monthlyReport.byMethod && Object.keys(monthlyReport.byMethod).length > 0 && (
                <Card>
                  <CardHeader><CardTitle className="text-base">Por Forma de Pago</CardTitle></CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-3">
                      {Object.entries(monthlyReport.byMethod).map(([method, amount]) => (
                        <div key={method} className="border rounded-lg px-4 py-2 text-center min-w-[100px]">
                          <p className="text-xs text-muted-foreground">{method.replace('_', ' ')}</p>
                          <p className="font-bold text-sm">{fmt(amount)}</p>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              <Card>
                <CardHeader><CardTitle className="text-base">Ventas Diarias del Mes</CardTitle></CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={240}>
                    <BarChart data={monthlyReport.dailyBreakdown}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" tick={{ fontSize: 10 }} tickFormatter={d => d.split('-')[2]} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(v) => fmt(Number(v))} labelFormatter={(l) => `Día ${String(l).split('-')[2]}`} />
                      <Bar dataKey="total" fill="#3b82f6" name="Total S/" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </>
          ) : null}
        </TabsContent>
      </Tabs>
    </div>
  )
}
