'use client'

import { useEffect, useState, useRef, useMemo } from 'react'
import { format } from 'date-fns'
import { Plus, Trash2, RefreshCw, DollarSign, Loader2, Pencil, Printer, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'

interface ExternalIncome {
  id: string
  nombre: string
  celular: string | null
  fechaElegible: string | null
  monto: number
  montoPagado: number
  notes: string | null
  createdAt: string
  createdBy: { name: string }
}

const fmt = (n: number) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(n)

function blockLetterKeys(e: React.KeyboardEvent<HTMLInputElement>) {
  if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault()
}

export default function IngresosExternosPage() {
  const [items, setItems] = useState<ExternalIncome[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [payTarget, setPayTarget] = useState<ExternalIncome | null>(null)
  const [editTarget, setEditTarget] = useState<ExternalIncome | null>(null)

  const [filterNombre, setFilterNombre] = useState('')
  const [filterDesde, setFilterDesde] = useState('')
  const [filterHasta, setFilterHasta] = useState('')

  const fetchItems = async () => {
    setLoading(true)
    const res = await fetch('/api/external-income')
    if (res.ok) {
      const data = await res.json()
      setItems(data.items ?? [])
      setTotal(data.total ?? 0)
    }
    setLoading(false)
  }

  useEffect(() => { fetchItems() }, [])

  const filteredItems = useMemo(() => {
    return items.filter(item => {
      if (filterNombre && !item.nombre.toLowerCase().includes(filterNombre.toLowerCase())) return false
      const itemDate = item.createdAt.slice(0, 10)
      if (filterDesde && itemDate < filterDesde) return false
      if (filterHasta && itemDate > filterHasta) return false
      return true
    })
  }, [items, filterNombre, filterDesde, filterHasta])

  const hasFilter = filterNombre || filterDesde || filterHasta

  const handleDelete = async (id: string) => {
    if (!confirm('¿Eliminar este ingreso externo?')) return
    const res = await fetch(`/api/external-income/${id}`, { method: 'DELETE' })
    if (res.ok) { fetchItems(); toast.success('Registro eliminado') }
    else { const e = await res.json(); toast.error(e.error ?? 'Error al eliminar') }
  }

  const pendienteTotal = filteredItems.reduce((sum, i) => {
    const monto = parseFloat(String(i.monto))
    const pagado = parseFloat(String(i.montoPagado))
    return sum + Math.max(0, monto - pagado)
  }, 0)

  const cobradoTotal = filteredItems.reduce((sum, i) => sum + parseFloat(String(i.montoPagado)), 0)

  return (
    <div className="space-y-6">
      {/* Encabezado solo para impresión */}
      <div className="hidden print:block mb-4">
        <h1 className="text-xl font-bold">Ingresos Externos — Grifo Mainique</h1>
        <p className="text-sm text-gray-600">
          {filterDesde || filterHasta
            ? `Período: ${filterDesde ? format(new Date(filterDesde + 'T00:00:00'), 'dd/MM/yyyy') : '—'} al ${filterHasta ? format(new Date(filterHasta + 'T00:00:00'), 'dd/MM/yyyy') : '—'}`
            : `Impreso el ${format(new Date(), 'dd/MM/yyyy HH:mm')}`}
          {filterNombre ? ` · Filtro: "${filterNombre}"` : ''}
          {' '}· {filteredItems.length} registro{filteredItems.length !== 1 ? 's' : ''}
        </p>
      </div>

      <div className="flex items-center justify-between print:hidden">
        <div className="flex items-center gap-3">
          <DollarSign className="h-6 w-6 text-emerald-600" />
          <div>
            <h1 className="text-2xl font-bold">Ingresos Externos</h1>
            <p className="text-muted-foreground text-sm">Cobros externos al grifo — {total} registros</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={fetchItems}><RefreshCw className="h-4 w-4" /></Button>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="mr-2 h-4 w-4" />Imprimir
          </Button>
          <Button onClick={() => setShowForm(true)}>
            <Plus className="mr-2 h-4 w-4" />Ingreso Externo
          </Button>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap gap-3 items-end print:hidden">
        <div className="space-y-1 flex-1 min-w-[160px]">
          <Label className="text-xs text-muted-foreground">Nombre</Label>
          <Input
            placeholder="Buscar por nombre..."
            value={filterNombre}
            onChange={e => setFilterNombre(e.target.value)}
            className="h-8 text-sm"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Desde</Label>
          <Input type="date" value={filterDesde} onChange={e => setFilterDesde(e.target.value)} className="h-8 text-sm w-36" />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Hasta</Label>
          <Input type="date" value={filterHasta} onChange={e => setFilterHasta(e.target.value)} className="h-8 text-sm w-36" />
        </div>
        {hasFilter && (
          <Button variant="ghost" size="sm" className="h-8 text-muted-foreground" onClick={() => { setFilterNombre(''); setFilterDesde(''); setFilterHasta('') }}>
            <X className="h-3.5 w-3.5 mr-1" />Limpiar
          </Button>
        )}
      </div>

      {/* Resumen */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <Card className="border-emerald-200 bg-emerald-50">
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-emerald-700 font-medium">Total cobrado</p>
            <p className="text-xl font-bold text-emerald-900">{fmt(cobradoTotal)}</p>
          </CardContent>
        </Card>
        <Card className="border-orange-200 bg-orange-50">
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-orange-700 font-medium">Total pendiente</p>
            <p className="text-xl font-bold text-orange-900">{fmt(pendienteTotal)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground">Registros{hasFilter ? ' (filtrados)' : ''}</p>
            <p className="text-xl font-bold">{filteredItems.length}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3 print:hidden">
          <CardTitle className="text-base">Listado de ingresos externos</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : filteredItems.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground text-sm">
              {hasFilter ? 'Sin resultados para los filtros aplicados' : 'Sin registros'}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-muted-foreground text-left">
                    <th className="py-2 pr-3 font-medium w-8">#</th>
                    <th className="py-2 pr-4 font-medium">Nombre</th>
                    <th className="py-2 pr-4 font-medium">Celular</th>
                    <th className="py-2 pr-4 font-medium">Fecha elegible</th>
                    <th className="py-2 pr-4 font-medium text-right">Monto</th>
                    <th className="py-2 pr-4 font-medium text-right">Pagado</th>
                    <th className="py-2 pr-4 font-medium">Estado</th>
                    <th className="py-2 pr-4 font-medium">Registrado por</th>
                    <th className="py-2 font-medium print:hidden">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item, i) => {
                    const monto = parseFloat(String(item.monto))
                    const pagado = parseFloat(String(item.montoPagado))
                    const pendiente = Math.max(0, monto - pagado)
                    const isPaid = pendiente <= 0

                    return (
                      <tr key={item.id} className="border-b last:border-0 hover:bg-muted/30 align-top">
                        <td className="py-3 pr-3 align-middle text-muted-foreground text-xs">{i + 1}</td>
                        <td className="py-3 pr-4 align-middle">
                          <div className="font-medium">{item.nombre}</div>
                          {item.notes && <div className="text-xs text-muted-foreground">{item.notes}</div>}
                        </td>
                        <td className="py-3 pr-4 align-middle text-muted-foreground">
                          {item.celular ?? '—'}
                        </td>
                        <td className="py-3 pr-4 align-middle text-muted-foreground">
                          {item.fechaElegible
                            ? format(new Date(item.fechaElegible), 'dd/MM/yyyy')
                            : '—'}
                        </td>
                        <td className="py-3 pr-4 align-middle text-right font-semibold">
                          {fmt(monto)}
                        </td>
                        <td className="py-3 pr-4 align-middle text-right">
                          <span className="text-emerald-700 font-medium">{fmt(pagado)}</span>
                          {pendiente > 0 && (
                            <div className="text-xs text-orange-600">Pendiente: {fmt(pendiente)}</div>
                          )}
                        </td>
                        <td className="py-3 pr-4 align-middle">
                          {isPaid ? (
                            <Badge className="bg-emerald-100 text-emerald-800 border-emerald-200 border text-xs">Pagado</Badge>
                          ) : pagado > 0 ? (
                            <Badge className="bg-orange-100 text-orange-800 border-orange-200 border text-xs">Parcial</Badge>
                          ) : (
                            <Badge className="bg-slate-100 text-slate-700 border-slate-200 border text-xs">Pendiente</Badge>
                          )}
                        </td>
                        <td className="py-3 pr-4 align-middle text-xs text-muted-foreground">
                          {item.createdBy.name}
                          <div>{format(new Date(item.createdAt), 'dd/MM/yy')}</div>
                        </td>
                        <td className="py-3 align-middle print:hidden">
                          <div className="flex gap-1 flex-wrap">
                            {!isPaid && (
                              <Button
                                variant="outline"
                                size="sm"
                                className="h-7 text-emerald-700 border-emerald-300 hover:bg-emerald-50 text-xs px-2"
                                onClick={() => setPayTarget(item)}
                              >
                                Pagar
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 text-muted-foreground hover:text-foreground"
                              title="Editar"
                              onClick={() => setEditTarget(item)}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 text-red-600 hover:text-red-700 hover:bg-red-50"
                              onClick={() => handleDelete(item.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t font-semibold">
                    <td colSpan={4} className="py-2 pr-4 text-sm">Total</td>
                    <td className="py-2 pr-4 text-right">{fmt(filteredItems.reduce((s, i) => s + parseFloat(String(i.monto)), 0))}</td>
                    <td className="py-2 pr-4 text-right text-emerald-700">{fmt(cobradoTotal)}</td>
                    <td colSpan={3} className="py-2 pr-4 text-sm text-orange-600">Pendiente: {fmt(pendienteTotal)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {showForm && (
        <NewExternalIncomeDialog
          onClose={() => setShowForm(false)}
          onSuccess={() => { setShowForm(false); fetchItems(); toast.success('Ingreso externo registrado') }}
        />
      )}

      {payTarget && (
        <PayDialog
          item={payTarget}
          onClose={() => setPayTarget(null)}
          onSuccess={() => { setPayTarget(null); fetchItems() }}
        />
      )}

      {editTarget && (
        <EditExternalIncomeDialog
          item={editTarget}
          onClose={() => setEditTarget(null)}
          onSuccess={() => { setEditTarget(null); fetchItems(); toast.success('Registro actualizado') }}
        />
      )}
    </div>
  )
}

function NewExternalIncomeDialog({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [loading, setLoading] = useState(false)
  const submittingRef = useRef(false)
  const [nombre, setNombre] = useState('')
  const [celular, setCelular] = useState('')
  const [fechaElegible, setFechaElegible] = useState(new Date().toISOString().split('T')[0])
  const [monto, setMonto] = useState('')
  const [notes, setNotes] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submittingRef.current) return
    if (!nombre.trim() || nombre.trim().length < 2) { toast.error('El nombre debe tener al menos 2 caracteres'); return }
    const montoNum = monto.trim() ? parseFloat(monto) : 0

    submittingRef.current = true
    setLoading(true)
    try {
      const res = await fetch('/api/external-income', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nombre: nombre.trim(), celular: celular.trim() || null, fechaElegible: fechaElegible || null, monto: montoNum, notes: notes.trim() || null }),
      })
      if (res.ok) {
        onSuccess()
      } else {
        const e = await res.json()
        toast.error(e.error ?? 'Error al registrar')
      }
    } finally {
      submittingRef.current = false
      setLoading(false)
    }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Nuevo Ingreso Externo</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Nombre *</Label>
            <Input value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Nombre del cliente o concepto" autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Celular</Label>
              <Input value={celular} onChange={e => setCelular(e.target.value)} placeholder="999 000 000" maxLength={15} />
            </div>
            <div className="space-y-2">
              <Label>Fecha elegible</Label>
              <Input type="date" value={fechaElegible} onChange={e => setFechaElegible(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Monto (S/) *</Label>
            <Input
              type="number" step="0.01" min="0.01" placeholder="0.00"
              value={monto} onChange={e => setMonto(e.target.value)}
              onKeyDown={blockLetterKeys}
            />
          </div>
          <div className="space-y-2">
            <Label>Notas</Label>
            <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Descripción o concepto..." />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={loading}>
              {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Registrando...</> : 'Registrar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function PayDialog({ item, onClose, onSuccess }: { item: ExternalIncome; onClose: () => void; onSuccess: () => void }) {
  const [loading, setLoading] = useState(false)
  const submittingRef = useRef(false)
  const monto = parseFloat(String(item.monto))
  const montoPagado = parseFloat(String(item.montoPagado))
  const pendiente = Math.max(0, monto - montoPagado)
  const [amount, setAmount] = useState(pendiente.toFixed(2))

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submittingRef.current) return
    const amountNum = parseFloat(amount)
    if (isNaN(amountNum) || amountNum <= 0) { toast.error('Ingresa un monto válido'); return }
    if (amountNum > pendiente) { toast.error(`El monto no puede superar el pendiente (${fmt(pendiente)})`); return }

    submittingRef.current = true
    setLoading(true)
    try {
      const res = await fetch(`/api/external-income/${item.id}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: amountNum }),
      })
      if (res.ok) {
        toast.success(`Pago de ${fmt(amountNum)} registrado`)
        onSuccess()
      } else {
        const e = await res.json()
        toast.error(e.error ?? 'Error al registrar el pago')
      }
    } finally {
      submittingRef.current = false
      setLoading(false)
    }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Registrar Pago</DialogTitle>
          <p className="text-sm text-muted-foreground">
            Cliente: <strong>{item.nombre}</strong>
          </p>
        </DialogHeader>
        <form onSubmit={handlePay} className="space-y-4">
          <div className="rounded-lg bg-muted/40 border px-4 py-3 space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Monto total:</span>
              <span className="font-semibold">{fmt(monto)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Ya pagado:</span>
              <span className="text-emerald-700">{fmt(montoPagado)}</span>
            </div>
            <div className="flex justify-between border-t pt-1 mt-1">
              <span className="font-medium">Pendiente:</span>
              <span className="font-bold text-orange-700">{fmt(pendiente)}</span>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Monto a pagar ahora (S/) *</Label>
            <Input
              type="number" step="0.01" min="0.01" max={pendiente}
              value={amount} onChange={e => setAmount(e.target.value)}
              onKeyDown={blockLetterKeys}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={loading} className="bg-emerald-600 hover:bg-emerald-700">
              {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Registrando...</> : 'Registrar pago'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EditExternalIncomeDialog({ item, onClose, onSuccess }: { item: ExternalIncome; onClose: () => void; onSuccess: () => void }) {
  const [loading, setLoading] = useState(false)
  const submittingRef = useRef(false)
  const [nombre, setNombre] = useState(item.nombre)
  const [celular, setCelular] = useState(item.celular ?? '')
  const [fechaElegible, setFechaElegible] = useState(
    item.fechaElegible ? new Date(item.fechaElegible).toISOString().split('T')[0] : ''
  )
  const [monto, setMonto] = useState(parseFloat(String(item.monto)).toFixed(2))
  const [notes, setNotes] = useState(item.notes ?? '')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submittingRef.current) return
    if (!nombre.trim() || nombre.trim().length < 2) { toast.error('El nombre debe tener al menos 2 caracteres'); return }

    submittingRef.current = true
    setLoading(true)
    try {
      const res = await fetch(`/api/external-income/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: nombre.trim(),
          celular: celular.trim() || null,
          fechaElegible: fechaElegible || null,
          monto: monto.trim() ? parseFloat(monto) : 0,
          notes: notes.trim() || null,
        }),
      })
      if (res.ok) {
        onSuccess()
      } else {
        const e = await res.json()
        toast.error(e.error ?? 'Error al actualizar')
      }
    } finally {
      submittingRef.current = false
      setLoading(false)
    }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Editar Ingreso Externo</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Nombre *</Label>
            <Input value={nombre} onChange={e => setNombre(e.target.value)} autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Celular</Label>
              <Input value={celular} onChange={e => setCelular(e.target.value)} placeholder="999 000 000" maxLength={15} />
            </div>
            <div className="space-y-2">
              <Label>Fecha elegible</Label>
              <Input type="date" value={fechaElegible} onChange={e => setFechaElegible(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Monto (S/)</Label>
            <Input
              type="number" step="0.01" min="0" placeholder="0.00"
              value={monto} onChange={e => setMonto(e.target.value)}
              onKeyDown={blockLetterKeys}
            />
          </div>
          <div className="space-y-2">
            <Label>Notas</Label>
            <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Descripción o concepto..." />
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
