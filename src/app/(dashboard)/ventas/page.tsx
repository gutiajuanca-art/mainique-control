'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { useSession } from 'next-auth/react'
import { format } from 'date-fns'
import { Plus, RefreshCw, RotateCcw, Pencil, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  EFECTIVO: 'Efectivo',
  YAPE: 'Yape',
  BCP: 'BCP',
  BBVA: 'BBVA',
  BANCO_NACION: 'Banco Nación',
  OTROS: 'Otros',
  CREDITO: 'Crédito',
  ORDEN_COMPRA: 'Orden de Compra',
}
import { SaleStatusBadge, PaymentMethodBadge } from '@/components/dashboard/credit-status-badge'
import { NewSaleDialog } from '@/components/forms/new-sale-dialog'
import { VoidSaleDialog } from '@/components/forms/void-sale-dialog'
import { LegacySaleDialog } from '@/components/forms/legacy-sale-dialog'
import { can } from '@/lib/permissions'
import type { UserRole } from '@prisma/client'

const fmt = (n: number) =>
  new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(n)

function todayStr() {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

interface SaleItem {
  product: { name: string; type: string }
  quantity: number
  gallons: number | null
  unitPrice: number
  subtotal: number
  inputMode: string
}

interface Sale {
  id: string
  date: string
  paymentMethod: string
  totalSoles: number
  discount: number
  status: 'ACTIVA' | 'ANULADA'
  voidReason?: string
  client: { id: string; name: string } | null
  createdBy: { id: string; name: string }
  items: SaleItem[]
}

export default function VentasPage() {
  const { data: session } = useSession()
  const [sales, setSales] = useState<Sale[]>([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('all')
  const [methodFilter, setMethodFilter] = useState('all')
  const [startDate, setStartDate] = useState(todayStr())
  const [endDate, setEndDate] = useState(todayStr())
  const [showNewSale, setShowNewSale] = useState(false)
  const [showLegacySale, setShowLegacySale] = useState(false)
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null)
  const [editSale, setEditSale] = useState<Sale | null>(null)
  const [unvoidingId, setUnvoidingId] = useState<string | null>(null)

  const role = (session?.user?.role ?? 'EMPLEADO') as UserRole

  const fetchSales = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ page: page.toString(), pageSize: '20' })
    if (statusFilter !== 'all') params.set('status', statusFilter)
    if (methodFilter !== 'all') params.set('paymentMethod', methodFilter)
    if (startDate) params.set('startDate', startDate)
    if (endDate) params.set('endDate', endDate)

    const res = await fetch(`/api/sales?${params}`)
    const data = await res.json()
    setSales(data.sales ?? [])
    setTotal(data.total ?? 0)
    setLoading(false)
  }, [page, statusFilter, methodFilter, startDate, endDate])

  useEffect(() => { fetchSales() }, [fetchSales])

  const handleVoidSuccess = () => {
    setSelectedSale(null)
    fetchSales()
    toast.success('Venta anulada correctamente')
  }

  const handleUnvoid = async (sale: Sale) => {
    setUnvoidingId(sale.id)
    try {
      const res = await fetch(`/api/sales/${sale.id}/unvoid`, { method: 'POST' })
      if (!res.ok) {
        const err = await res.json()
        toast.error(err.error ?? 'No se pudo revertir la anulación')
        return
      }
      toast.success('Anulación revertida — venta activa nuevamente')
      fetchSales()
    } finally {
      setUnvoidingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Ventas</h1>
          <p className="text-muted-foreground text-sm">{total} registros</p>
        </div>
        <div className="flex gap-2">
          {can(role, 'sales:createLegacy') && (
            <Button variant="outline" onClick={() => setShowLegacySale(true)}
              className="border-amber-400 text-amber-700 hover:bg-amber-50">
              <Plus className="mr-2 h-4 w-4" />
              Venta Antigua
            </Button>
          )}
          {can(role, 'sales:create') && (
            <Button onClick={() => setShowNewSale(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Nueva Venta
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap gap-3 items-end">
            {/* Filtros de fecha */}
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Desde</Label>
              <Input type="date" value={startDate} onChange={e => { setStartDate(e.target.value); setPage(1) }} className="w-36" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Hasta</Label>
              <Input type="date" value={endDate} onChange={e => { setEndDate(e.target.value); setPage(1) }} className="w-36" />
            </div>
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v ?? 'all'); setPage(1) }}>
              <SelectTrigger className="w-36">
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="ACTIVA">Activas</SelectItem>
                <SelectItem value="ANULADA">Anuladas</SelectItem>
              </SelectContent>
            </Select>
            <Select value={methodFilter} onValueChange={(v) => { setMethodFilter(v ?? 'all'); setPage(1) }}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Forma de pago" />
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
                    <th className="py-3 pr-3 font-medium w-8">#</th>
                    <th className="py-3 pr-4 font-medium">Fecha/Hora</th>
                    <th className="py-3 pr-4 font-medium">Detalle</th>
                    <th className="py-3 pr-4 font-medium">Cliente</th>
                    <th className="py-3 pr-4 font-medium">Forma de Pago</th>
                    <th className="py-3 pr-4 font-medium text-right">Total</th>
                    <th className="py-3 pr-4 font-medium">Estado</th>
                    <th className="py-3 font-medium">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.length === 0 ? (
                    <tr><td colSpan={8} className="text-center py-8 text-muted-foreground">No hay ventas registradas</td></tr>
                  ) : sales.map((sale, i) => (
                    <tr key={sale.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="py-3 pr-3 align-top text-muted-foreground text-xs">{(page - 1) * 20 + i + 1}</td>
                      <td className="py-3 pr-4 align-top">
                        <div>{format(new Date(sale.date), 'dd/MM/yyyy')}</div>
                        <div className="text-muted-foreground text-xs">{format(new Date(sale.date), 'HH:mm')}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">{sale.createdBy.name}</div>
                      </td>
                      <td className="py-3 pr-4 align-top max-w-[220px]">
                        {sale.items.map((item, i) => (
                          <div key={i} className="text-xs leading-snug">
                            <span className="font-medium">{item.product.name}</span>
                            {item.product.type === 'COMBUSTIBLE' ? (
                              item.inputMode === 'soles'
                                ? <span className="text-blue-600"> · S/ {Number(item.subtotal).toFixed(2)} ({(Number(item.gallons ?? item.quantity)).toFixed(2)} gal)</span>
                                : <span className="text-blue-600"> · {Number(item.quantity).toFixed(2)} gal (S/ {Number(item.subtotal).toFixed(2)})</span>
                            ) : (
                              <span className="text-green-600"> · {Number(item.quantity).toFixed(0)} × S/ {Number(item.unitPrice).toFixed(2)}</span>
                            )}
                          </div>
                        ))}
                        {Number(sale.discount) > 0 && (
                          <div className="text-xs text-orange-600 mt-0.5">Descuento: −S/ {Number(sale.discount).toFixed(2)}</div>
                        )}
                      </td>
                      <td className="py-3 pr-4 align-top">{sale.client?.name ?? <span className="text-muted-foreground">—</span>}</td>
                      <td className="py-3 pr-4 align-top"><PaymentMethodBadge method={sale.paymentMethod} /></td>
                      <td className="py-3 pr-4 align-top text-right font-semibold">{fmt(sale.totalSoles)}</td>
                      <td className="py-3 pr-4 align-top">
                        <SaleStatusBadge status={sale.status} />
                        {sale.status === 'ANULADA' && sale.voidReason && (
                          <div className="text-xs text-muted-foreground mt-0.5 max-w-[120px] truncate" title={sale.voidReason}>
                            {sale.voidReason}
                          </div>
                        )}
                      </td>
                      <td className="py-3 align-top">
                        <div className="flex flex-col gap-1">
                          {sale.status === 'ACTIVA' && can(role, 'sales:edit') && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-muted-foreground hover:text-foreground h-7"
                              onClick={() => setEditSale(sale)}
                            >
                              <Pencil className="h-3 w-3 mr-1" />Editar
                            </Button>
                          )}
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
                          {sale.status === 'ANULADA' && can(role, 'sales:void') && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-green-600 hover:text-green-700 hover:bg-green-50 h-7"
                              disabled={unvoidingId === sale.id}
                              onClick={() => handleUnvoid(sale)}
                            >
                              <RotateCcw className="h-3 w-3 mr-1" />
                              Revertir
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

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

      {showLegacySale && (
        <LegacySaleDialog
          open={showLegacySale}
          onClose={() => setShowLegacySale(false)}
          onSuccess={() => { setShowLegacySale(false); fetchSales(); toast.success('Venta antigua registrada') }}
        />
      )}

      {selectedSale && (
        <VoidSaleDialog
          sale={selectedSale}
          onClose={() => setSelectedSale(null)}
          onSuccess={handleVoidSuccess}
        />
      )}

      {editSale && (
        <EditSaleDialog
          sale={editSale}
          onClose={() => setEditSale(null)}
          onSuccess={() => { setEditSale(null); fetchSales(); toast.success('Venta actualizada') }}
        />
      )}
    </div>
  )
}

function EditSaleDialog({ sale, onClose, onSuccess }: { sale: Sale; onClose: () => void; onSuccess: () => void }) {
  const submittingRef = useRef(false)
  const [loading, setLoading] = useState(false)

  function toDatetimeLocal(iso: string) {
    const d = new Date(iso)
    const offset = d.getTimezoneOffset() * 60000
    return new Date(d.getTime() - offset).toISOString().slice(0, 16)
  }

  const [date, setDate] = useState(toDatetimeLocal(sale.date))
  const [discount, setDiscount] = useState(String(sale.discount ?? 0))
  const [observation, setObservation] = useState('')
  const [paymentMethod, setPaymentMethod] = useState(sale.paymentMethod)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submittingRef.current) return
    submittingRef.current = true
    setLoading(true)
    try {
      const res = await fetch(`/api/sales/${sale.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date,
          discount: parseFloat(discount) || 0,
          observation: observation || undefined,
          paymentMethod,
        }),
      })
      if (res.ok) onSuccess()
      else { const err = await res.json(); toast.error(err.error ?? 'Error al guardar') }
    } finally {
      submittingRef.current = false
      setLoading(false)
    }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Editar Venta</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Fecha y hora</Label>
            <Input type="datetime-local" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Forma de pago</Label>
            <Select value={paymentMethod} onValueChange={(v) => { if (v) setPaymentMethod(v) }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(PAYMENT_METHOD_LABELS).map(([v, l]) => (
                  <SelectItem key={v} value={v}>{l}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Descuento (S/)</Label>
            <Input type="number" step="0.01" min="0" value={discount} onChange={e => setDiscount(e.target.value)}
              onKeyDown={(e) => ['e','E','+','-'].includes(e.key) && e.preventDefault()} />
          </div>
          <div className="space-y-2">
            <Label>Observación</Label>
            <Input value={observation} onChange={e => setObservation(e.target.value)} placeholder="Nota adicional..." />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={loading}>
              {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Guardando...</> : 'Guardar cambios'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
