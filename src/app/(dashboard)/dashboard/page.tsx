'use client'

import { useEffect, useState, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { useSocket } from '@/hooks/use-socket'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import {
  DollarSign, TrendingUp, Wallet, CreditCard, AlertTriangle,
  ShieldAlert, ClipboardList, ShoppingBag, PackageX
} from 'lucide-react'
import { StatCard } from '@/components/dashboard/stat-card'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { SaleStatusBadge, PaymentMethodBadge } from '@/components/dashboard/credit-status-badge'
import { Skeleton } from '@/components/ui/skeleton'

const fmt = (n: number) =>
  new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(n)

export default function DashboardPage() {
  const { data: session } = useSession()
  const [data, setData] = useState<Record<string, unknown> | null>(null)
  const [loading, setLoading] = useState(true)

  const fetchDashboard = useCallback(() => {
    fetch('/api/dashboard')
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then(setData)
      .catch(() => {/* silently ignore transient errors */})
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => { fetchDashboard() }, [fetchDashboard])

  useSocket((event) => {
    if (event.type === 'SALE_CREATED' || event.type === 'CREDIT_PAYMENT' || event.type === 'DAILY_CLOSURE') {
      fetchDashboard()
    }
  })

  const today = format(new Date(), "EEEE d 'de' MMMM yyyy", { locale: es })

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
      </div>
    )
  }

  const d = data as Record<string, number & { length?: number }> & {
    recentSales: Array<{
      id: string; date: string; paymentMethod: string; totalSoles: number
      status: 'ACTIVA' | 'ANULADA'; client: { name: string } | null; createdBy: { name: string }
    }>
    lowStockProducts: Array<{ id: string; name: string; stockQty: number; unit: string }>
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold capitalize">{today}</h1>
        <p className="text-muted-foreground text-sm">
          Bienvenido, {session?.user?.name} — {session?.user?.role}
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Venta del día"
          value={fmt(d?.todaySales ?? 0)}
          subtitle={`${d?.todaySalesCount ?? 0} transacciones`}
          icon={DollarSign}
        />
        <StatCard
          title="Venta del mes"
          value={fmt(d?.monthSales ?? 0)}
          icon={TrendingUp}
          variant="success"
        />
        <StatCard
          title="Efectivo hoy"
          value={fmt(d?.todayCash ?? 0)}
          icon={Wallet}
          variant="success"
        />
        <StatCard
          title="Transferencias hoy"
          value={fmt(d?.todayTransfers ?? 0)}
          icon={ShoppingBag}
        />
        <StatCard
          title="Créditos pendientes"
          value={fmt(d?.pendingCreditsAmount ?? 0)}
          subtitle={`${d?.pendingCreditsCount ?? 0} créditos`}
          icon={CreditCard}
          variant="warning"
        />
        <StatCard
          title="Créditos vencidos"
          value={fmt(d?.overdueCreditsAmount ?? 0)}
          subtitle={`${d?.overdueCreditsCount ?? 0} créditos`}
          icon={AlertTriangle}
          variant="danger"
        />
        <StatCard
          title="Morosos"
          value={fmt(d?.delinquentCreditsAmount ?? 0)}
          subtitle={`${d?.delinquentCreditsCount ?? 0} clientes`}
          icon={ShieldAlert}
          variant="danger"
        />
        <StatCard
          title="Órdenes pendientes"
          value={fmt(d?.pendingPurchaseOrdersAmount ?? 0)}
          subtitle={`${d?.pendingPurchaseOrdersCount ?? 0} órdenes`}
          icon={ClipboardList}
          variant="warning"
        />
      </div>

      {/* Alerta stock bajo */}
      {d?.lowStockProducts?.length > 0 && (
        <Card className="border-orange-300 bg-orange-50">
          <CardHeader className="pb-2">
            <CardTitle className="text-base text-orange-800 flex items-center gap-2">
              <PackageX className="h-4 w-4" />
              Stock bajo — menos de 3 unidades
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {d.lowStockProducts.map(p => (
                <div key={p.id} className={`px-3 py-1.5 rounded-md border text-sm font-medium ${p.stockQty <= 0 ? 'border-red-400 bg-red-100 text-red-800' : 'border-orange-400 bg-orange-100 text-orange-800'}`}>
                  {p.name} — <span className="font-bold">{p.stockQty} {p.unit.toLowerCase()}s</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent Sales */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Últimas ventas del día</CardTitle>
        </CardHeader>
        <CardContent>
          {!d?.recentSales?.length ? (
            <p className="text-sm text-muted-foreground text-center py-4">No hay ventas registradas hoy.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-muted-foreground">
                    <th className="text-left py-2 pr-4 font-medium">Hora</th>
                    <th className="text-left py-2 pr-4 font-medium">Cliente</th>
                    <th className="text-left py-2 pr-4 font-medium">Forma de Pago</th>
                    <th className="text-right py-2 pr-4 font-medium">Total</th>
                    <th className="text-left py-2 font-medium">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {(d.recentSales as Array<{ id: string; date: string; paymentMethod: string; totalSoles: number; status: 'ACTIVA' | 'ANULADA'; client: { name: string } | null; createdBy: { name: string } }>).map((sale) => (
                    <tr key={sale.id} className="border-b last:border-0 hover:bg-muted/50">
                      <td className="py-2 pr-4 text-muted-foreground">
                        {format(new Date(sale.date), 'HH:mm')}
                      </td>
                      <td className="py-2 pr-4">{sale.client?.name ?? <span className="text-muted-foreground">—</span>}</td>
                      <td className="py-2 pr-4"><PaymentMethodBadge method={sale.paymentMethod} /></td>
                      <td className="py-2 pr-4 text-right font-semibold">{fmt(sale.totalSoles)}</td>
                      <td className="py-2"><SaleStatusBadge status={sale.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
