'use client'

import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { Download, Calendar, BarChart3 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts'

const fmt = (n: number) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(n)
const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899']

interface DailyReport {
  date: string; totalSales: number; totalExpenses: number; netIncome: number
  totalCash: number; totalYape: number
  totalBcp: number; totalBbva: number; totalBancoNacion: number; totalOthers: number
  creditPaymentsReceived: number; totalCreditsGenerated: number; totalOrdersGenerated: number; totalVoided: number
  byProduct: Array<{ productName: string; type: string; totalSoles: number; totalGallons: number }>
}

interface MonthlyReport {
  year: number; month: number; totalSales: number; totalCashSales: number; creditPaymentsCollected: number
  byProduct: Array<{ productName: string; type: string; totalSoles: number; totalGallons: number }>
  byMethod: Record<string, number>
  totalCreditsGenerated: number; totalCreditsCobrados: number; totalCreditsPendientes: number
  totalCreditsMorosos: number; dailyBreakdown: Array<{ date: string; total: number; salesCount: number }>
}

export default function ReportesPage() {
  const [dailyDate, setDailyDate] = useState(new Date().toISOString().split('T')[0])
  const [monthYear, setMonthYear] = useState(new Date().getFullYear().toString())
  const [monthMonth, setMonthMonth] = useState((new Date().getMonth() + 1).toString())
  const [dailyReport, setDailyReport] = useState<DailyReport | null>(null)
  const [monthlyReport, setMonthlyReport] = useState<MonthlyReport | null>(null)
  const [dailyLoading, setDailyLoading] = useState(false)
  const [monthlyLoading, setMonthlyLoading] = useState(false)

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

  useEffect(() => { fetchDaily() }, [dailyDate])
  useEffect(() => { fetchMonthly() }, [monthYear, monthMonth])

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
                <Card className="border-green-300 bg-green-50">
                  <CardContent className="pt-4 pb-3">
                    <p className="text-xs text-green-600 font-medium">Ingreso Neto</p>
                    <p className="text-lg font-bold text-green-800">{fmt(dailyReport.netIncome)}</p>
                    <p className="text-xs text-green-500 mt-1">ingresado − gastos</p>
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
