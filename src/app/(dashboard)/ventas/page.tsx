'use client'

import { useEffect, useState, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { Plus, Search, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { SaleStatusBadge, PaymentMethodBadge } from '@/components/dashboard/credit-status-badge'
import { NewSaleDialog } from '@/components/forms/new-sale-dialog'
import { VoidSaleDialog } from '@/components/forms/void-sale-dialog'
import { can } from '@/lib/permissions'
import type { UserRole } from '@prisma/client'

const fmt = (n: number) =>
  new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(n)

interface Sale {
  id: string
  date: string
  paymentMethod: string
  totalSoles: number
  status: 'ACTIVA' | 'ANULADA'
  voidReason?: string
  client: { id: string; name: string } | null
  createdBy: { id: string; name: string }
  items: Array<{ product: { name: string; type: string }; quantity: number; gallons: number | null; unitPrice: number; subtotal: number }>
}

export default function VentasPage() {
  const { data: session } = useSession()
  const [sales, setSales] = useState<Sale[]>([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('all')
  const [methodFilter, setMethodFilter] = useState('all')
  const [showNewSale, setShowNewSale] = useState(false)
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null)

  const role = (session?.user?.role ?? 'EMPLEADO') as UserRole

  const fetchSales = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ page: page.toString(), pageSize: '20' })
    if (statusFilter !== 'all') params.set('status', statusFilter)
    if (methodFilter !== 'all') params.set('paymentMethod', methodFilter)

    const res = await fetch(`/api/sales?${params}`)
    const data = await res.json()
    setSales(data.sales ?? [])
    setTotal(data.total ?? 0)
    setLoading(false)
  }, [page, statusFilter, methodFilter])

  useEffect(() => { fetchSales() }, [fetchSales])

  const handleVoidSuccess = () => {
    setSelectedSale(null)
    fetchSales()
    toast.success('Venta anulada correctamente')
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Ventas</h1>
          <p className="text-muted-foreground text-sm">{total} registros</p>
        </div>
        {can(role, 'sales:create') && (
          <Button onClick={() => setShowNewSale(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Nueva Venta
          </Button>
        )}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap gap-3">
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? 'all')}>
              <SelectTrigger className="w-36">
                <SelectValue placeholder="Estado">
                  {(v: string | null) => ({ all: 'Todos', ACTIVA: 'Activas', ANULADA: 'Anuladas' }[v ?? 'all'] ?? 'Estado')}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="ACTIVA">Activas</SelectItem>
                <SelectItem value="ANULADA">Anuladas</SelectItem>
              </SelectContent>
            </Select>
            <Select value={methodFilter} onValueChange={(v) => setMethodFilter(v ?? 'all')}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Forma de pago">
                  {(v: string | null) => ({
                    all: 'Todas las formas', EFECTIVO: 'Efectivo', YAPE: 'Yape',
                    BCP: 'BCP', BBVA: 'BBVA', BANCO_NACION: 'Banco Nación',
                    CREDITO: 'Crédito', ORDEN_COMPRA: 'Orden de Compra',
                  }[v ?? 'all'] ?? 'Forma de pago')}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas las formas</SelectItem>
                <SelectItem value="EFECTIVO">Efectivo</SelectItem>
                <SelectItem value="YAPE">Yape</SelectItem>
                <SelectItem value="BCP">BCP</SelectItem>
                <SelectItem value="BBVA">BBVA</SelectItem>
                <SelectItem value="BANCO_NACION">Banco Nación</SelectItem>
                <SelectItem value="CREDITO">Crédito</SelectItem>
                <SelectItem value="ORDEN_COMPRA">Orden de Compra</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="icon" onClick={fetchSales}>
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-12" />)}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-muted-foreground text-left">
                    <th className="py-3 pr-4 font-medium">Fecha/Hora</th>
                    <th className="py-3 pr-4 font-medium">Productos</th>
                    <th className="py-3 pr-4 font-medium">Cliente</th>
                    <th className="py-3 pr-4 font-medium">Forma de Pago</th>
                    <th className="py-3 pr-4 font-medium text-right">Total</th>
                    <th className="py-3 pr-4 font-medium">Estado</th>
                    <th className="py-3 font-medium">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.length === 0 ? (
                    <tr><td colSpan={7} className="text-center py-8 text-muted-foreground">No hay ventas registradas</td></tr>
                  ) : sales.map((sale) => (
                    <tr key={sale.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="py-3 pr-4">
                        <div>{format(new Date(sale.date), 'dd/MM/yyyy')}</div>
                        <div className="text-muted-foreground text-xs">{format(new Date(sale.date), 'HH:mm')}</div>
                      </td>
                      <td className="py-3 pr-4">
                        <div className="max-w-48 truncate">
                          {sale.items.map((i) => i.product.name).join(', ')}
                        </div>
                        <div className="text-xs text-muted-foreground">{sale.createdBy.name}</div>
                      </td>
                      <td className="py-3 pr-4">{sale.client?.name ?? <span className="text-muted-foreground">—</span>}</td>
                      <td className="py-3 pr-4"><PaymentMethodBadge method={sale.paymentMethod} /></td>
                      <td className="py-3 pr-4 text-right font-semibold">{fmt(sale.totalSoles)}</td>
                      <td className="py-3 pr-4"><SaleStatusBadge status={sale.status} /></td>
                      <td className="py-3">
                        {sale.status === 'ACTIVA' && can(role, 'sales:void') && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-600 hover:text-red-700 hover:bg-red-50 h-7"
                            onClick={() => setSelectedSale(sale)}
                          >
                            Anular
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {total > 20 && (
            <div className="flex items-center justify-between mt-4">
              <p className="text-sm text-muted-foreground">
                Mostrando {(page - 1) * 20 + 1} - {Math.min(page * 20, total)} de {total}
              </p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>
                  Anterior
                </Button>
                <Button variant="outline" size="sm" disabled={page * 20 >= total} onClick={() => setPage(p => p + 1)}>
                  Siguiente
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {showNewSale && (
        <NewSaleDialog
          open={showNewSale}
          onClose={() => setShowNewSale(false)}
          onSuccess={() => { setShowNewSale(false); fetchSales(); toast.success('Venta registrada') }}
        />
      )}

      {selectedSale && (
        <VoidSaleDialog
          sale={selectedSale}
          onClose={() => setSelectedSale(null)}
          onSuccess={handleVoidSuccess}
        />
      )}
    </div>
  )
}
