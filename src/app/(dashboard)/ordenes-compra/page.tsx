'use client'

import { useEffect, useState, useCallback } from 'react'
import { format } from 'date-fns'
import { Plus, RefreshCw, Pencil } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { OrderStatusBadge } from '@/components/dashboard/credit-status-badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { createPurchaseOrderSchema, CreatePurchaseOrderInput } from '@/lib/validations'

const fmt = (n: number) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(n)

interface Order {
  id: string; institutionName: string; orderNumber: string
  orderDate: string; amount: number; gallons: number | null
  status: 'PENDIENTE' | 'FACTURADA' | 'COBRADA' | 'VENCIDA' | 'MOROSA'
  client: { id: string; name: string }
  estimatedPaymentDate: string | null
}

interface Client { id: string; name: string }

export default function OrdenesCompraPage() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [statusFilter, setStatusFilter] = useState('all')
  const [showNew, setShowNew] = useState(false)
  const [editTarget, setEditTarget] = useState<Order | null>(null)

  const fetchOrders = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ pageSize: '20' })
    if (statusFilter !== 'all') params.set('status', statusFilter)
    const res = await fetch(`/api/purchase-orders?${params}`)
    const data = await res.json()
    setOrders(data.orders ?? [])
    setTotal(data.total ?? 0)
    setLoading(false)
  }, [statusFilter])

  useEffect(() => { fetchOrders() }, [fetchOrders])

  const handleStatusChange = async (id: string, status: string) => {
    const res = await fetch(`/api/purchase-orders/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    if (res.ok) { fetchOrders(); toast.success('Estado actualizado') }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Órdenes de Compra</h1>
          <p className="text-muted-foreground text-sm">{total} registros</p>
        </div>
        <Button onClick={() => setShowNew(true)}><Plus className="mr-2 h-4 w-4" />Nueva Orden</Button>
      </div>

      <div className="flex gap-3">
        <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v ?? 'all')}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Estado" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas</SelectItem>
            <SelectItem value="PENDIENTE">Pendientes</SelectItem>
            <SelectItem value="FACTURADA">Facturadas</SelectItem>
            <SelectItem value="COBRADA">Cobradas</SelectItem>
            <SelectItem value="VENCIDA">Vencidas</SelectItem>
            <SelectItem value="MOROSA">Morosas</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="icon" onClick={fetchOrders}><RefreshCw className="h-4 w-4" /></Button>
      </div>

      <Card>
        <CardContent className="pt-4">
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground text-left">
                  <th className="py-3 pr-3 font-medium w-8">#</th>
                  <th className="py-3 pr-4 font-medium">Institución</th>
                  <th className="py-3 pr-4 font-medium">N° Orden</th>
                  <th className="py-3 pr-4 font-medium">Cliente</th>
                  <th className="py-3 pr-4 font-medium">Fecha</th>
                  <th className="py-3 pr-4 font-medium">Vencimiento</th>
                  <th className="py-3 pr-4 font-medium text-right">Monto</th>
                  <th className="py-3 pr-4 font-medium">Estado</th>
                  <th className="py-3 font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {orders.length === 0 ? (
                  <tr><td colSpan={9} className="text-center py-8 text-muted-foreground">No hay órdenes de compra</td></tr>
                ) : orders.map((order, i) => (
                  <tr key={order.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="py-3 pr-3 text-muted-foreground text-xs">{i + 1}</td>
                    <td className="py-3 pr-4 font-medium">{order.institutionName}</td>
                    <td className="py-3 pr-4 text-muted-foreground">{order.orderNumber}</td>
                    <td className="py-3 pr-4">{order.client.name}</td>
                    <td className="py-3 pr-4 text-muted-foreground">{format(new Date(order.orderDate), 'dd/MM/yyyy')}</td>
                    <td className="py-3 pr-4 text-muted-foreground">
                      {order.estimatedPaymentDate ? format(new Date(order.estimatedPaymentDate), 'dd/MM/yyyy') : '—'}
                    </td>
                    <td className="py-3 pr-4 text-right font-semibold">{fmt(order.amount)}</td>
                    <td className="py-3 pr-4"><OrderStatusBadge status={order.status} /></td>
                    <td className="py-3">
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" className="h-7 text-muted-foreground hover:text-foreground"
                          onClick={() => setEditTarget(order)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Select value={order.status} onValueChange={(v) => { if (v) handleStatusChange(order.id, v) }}>
                          <SelectTrigger className="h-7 w-36 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="PENDIENTE">Pendiente</SelectItem>
                            <SelectItem value="FACTURADA">Facturada</SelectItem>
                            <SelectItem value="COBRADA">Cobrada</SelectItem>
                            <SelectItem value="VENCIDA">Vencida</SelectItem>
                            <SelectItem value="MOROSA">Morosa</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {showNew && (
        <NewOrderDialog
          onClose={() => setShowNew(false)}
          onSuccess={() => { setShowNew(false); fetchOrders(); toast.success('Orden creada') }}
        />
      )}

      {editTarget && (
        <EditOrderDialog
          order={editTarget}
          onClose={() => setEditTarget(null)}
          onSuccess={() => { setEditTarget(null); fetchOrders(); toast.success('Orden actualizada') }}
        />
      )}
    </div>
  )
}

function NewOrderDialog({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetch('/api/clients?pageSize=200').then(r => r.json()).then(d => setClients(d.clients ?? []))
  }, [])

  const { register, control, handleSubmit, formState: { errors } } = useForm<CreatePurchaseOrderInput>({
    resolver: zodResolver(createPurchaseOrderSchema),
  })

  const onSubmit = async (data: CreatePurchaseOrderInput) => {
    setLoading(true)
    const res = await fetch('/api/purchase-orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    setLoading(false)
    if (res.ok) onSuccess()
    else { const e = await res.json(); toast.error(e.error) }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Nueva Orden de Compra</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Cliente *</Label>
            <Controller control={control} name="clientId" render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar...">
                    {field.value ? clients.find(c => c.id === field.value)?.name : undefined}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {clients.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                </SelectContent>
              </Select>
            )} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Institución *</Label>
              <Input {...register('institutionName')} placeholder="Nombre institución" />
              {errors.institutionName && <p className="text-xs text-red-500">{errors.institutionName.message}</p>}
            </div>
            <div className="space-y-2">
              <Label>RUC</Label>
              <Input {...register('ruc')} placeholder="20XXXXXXXXX" maxLength={11} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>N° de Orden *</Label>
              <Input {...register('orderNumber')} placeholder="OC-001" />
            </div>
            <div className="space-y-2">
              <Label>Fecha de Orden *</Label>
              <Input type="date" min={new Date().toISOString().split('T')[0]} {...register('orderDate')} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Monto Total (S/) *</Label>
              <Input type="number" step="0.01" {...register('amount', { valueAsNumber: true })} />
            </div>
            <div className="space-y-2">
              <Label>Galones</Label>
              <Input type="number" step="0.01" {...register('gallons', { valueAsNumber: true })} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Fecha estimada de pago</Label>
            <Input type="date" min={new Date().toISOString().split('T')[0]} {...register('estimatedPaymentDate')} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={loading}>Crear Orden</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EditOrderDialog({ order, onClose, onSuccess }: { order: Order; onClose: () => void; onSuccess: () => void }) {
  const [loading, setLoading] = useState(false)
  const [institutionName, setInstitutionName] = useState(order.institutionName)
  const [orderNumber, setOrderNumber] = useState(order.orderNumber)
  const [amount, setAmount] = useState(String(order.amount))
  const [gallons, setGallons] = useState(order.gallons != null ? String(order.gallons) : '')
  const [estimatedPaymentDate, setEstimatedPaymentDate] = useState(
    order.estimatedPaymentDate ? order.estimatedPaymentDate.split('T')[0] : ''
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const amountNum = parseFloat(amount)
    if (isNaN(amountNum) || amountNum <= 0) { toast.error('Monto inválido'); return }
    setLoading(true)
    const res = await fetch(`/api/purchase-orders/${order.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        institutionName,
        orderNumber,
        amount: amountNum,
        gallons: gallons ? parseFloat(gallons) : null,
        estimatedPaymentDate: estimatedPaymentDate || undefined,
      }),
    })
    setLoading(false)
    if (res.ok) onSuccess()
    else { const e = await res.json(); toast.error(e.error ?? 'Error al guardar') }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Editar Orden de Compra</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Institución *</Label>
            <Input value={institutionName} onChange={e => setInstitutionName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>N° de Orden *</Label>
              <Input value={orderNumber} onChange={e => setOrderNumber(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Monto Total (S/) *</Label>
              <Input type="number" step="0.01" value={amount} onChange={e => setAmount(e.target.value)}
                onKeyDown={(e) => ['e','E','+','-'].includes(e.key) && e.preventDefault()} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Galones</Label>
              <Input type="number" step="0.01" value={gallons} onChange={e => setGallons(e.target.value)}
                onKeyDown={(e) => ['e','E','+','-'].includes(e.key) && e.preventDefault()} />
            </div>
            <div className="space-y-2">
              <Label>Fecha estimada de pago</Label>
              <Input type="date" value={estimatedPaymentDate} onChange={e => setEstimatedPaymentDate(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={loading}>{loading ? 'Guardando...' : 'Guardar cambios'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
