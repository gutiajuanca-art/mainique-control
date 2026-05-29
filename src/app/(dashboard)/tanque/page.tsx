'use client'

import { useEffect, useState, useCallback } from 'react'
import { format } from 'date-fns'
import { Droplets, RefreshCw, Pencil, Check, X, AlertCircle, History, Trash2, TrendingUp, TrendingDown } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

interface FuelProduct {
  id: string
  name: string
  price: number
  fuelCategory: string | null
  fuelStock: { gallons: number; updatedAt: string; notes: string | null } | null
}

interface LogEntry {
  id: string
  gallonsBefore: number
  gallonsAfter: number
  delta: number
  notes: string | null
  createdAt: string
  createdBy: { name: string }
}

const CAT_LABEL: Record<string, string> = { REGULAR: 'Regular', PREMIUM: 'Premium', DIESEL: 'Diesel' }
const CAT_COLOR: Record<string, string> = {
  REGULAR: 'bg-green-100 text-green-700 border-green-300',
  PREMIUM: 'bg-purple-100 text-purple-700 border-purple-300',
  DIESEL: 'bg-yellow-100 text-yellow-700 border-yellow-300',
}

function stockColor(gallons: number) {
  if (gallons <= 0) return 'text-red-600 bg-red-50 border-red-200'
  if (gallons < 100) return 'text-orange-600 bg-orange-50 border-orange-200'
  if (gallons < 500) return 'text-yellow-600 bg-yellow-50 border-yellow-200'
  return 'text-green-600 bg-green-50 border-green-200'
}

function fmtGal(n: number) { return `${n.toFixed(3)} gal` }

export default function TanquePage() {
  const [products, setProducts] = useState<FuelProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [historyProduct, setHistoryProduct] = useState<FuelProduct | null>(null)

  const fetchStock = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/fuel-stock')
      if (!res.ok) {
        const e = await res.json().catch(() => ({}))
        setError(e.error ?? `Error ${res.status}`)
        return
      }
      const data = await res.json()
      setProducts(data.products ?? [])
    } catch {
      setError('No se pudo conectar con el servidor')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchStock() }, [])

  const startEdit = (product: FuelProduct) => {
    setEditing(product.id)
    setEditValue(product.fuelStock ? parseFloat(product.fuelStock.gallons.toString()).toFixed(3) : '0')
    setEditNotes(product.fuelStock?.notes ?? '')
  }

  const cancelEdit = () => { setEditing(null); setEditValue(''); setEditNotes('') }

  const saveStock = async (productId: string) => {
    const gallons = parseFloat(editValue)
    if (isNaN(gallons) || gallons < 0) { toast.error('Ingresa una cantidad válida de galones'); return }
    setSaving(true)
    try {
      const res = await fetch('/api/fuel-stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, gallons, notes: editNotes || null }),
      })
      if (res.ok) { toast.success('Stock actualizado'); setEditing(null); fetchStock() }
      else { const e = await res.json(); toast.error(e.error ?? 'Error al actualizar') }
    } finally { setSaving(false) }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Droplets className="h-6 w-6 text-blue-600" />
          <div>
            <h1 className="text-2xl font-bold">Tanque General</h1>
            <p className="text-muted-foreground text-sm">Stock de combustible por producto</p>
          </div>
        </div>
        <Button variant="outline" size="icon" onClick={fetchStock}>
          <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
        </Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-52" />)}
        </div>
      ) : error ? (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="py-8 text-center flex flex-col items-center gap-2">
            <AlertCircle className="h-6 w-6 text-red-500" />
            <p className="text-red-700 font-medium">{error}</p>
            <Button variant="outline" size="sm" onClick={fetchStock}>Reintentar</Button>
          </CardContent>
        </Card>
      ) : products.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            No hay productos de combustible activos. Créalos en la sección Productos.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {products.map(product => {
            const gallons = product.fuelStock ? parseFloat(product.fuelStock.gallons.toString()) : 0
            const isEditing = editing === product.id
            const hasStock = product.fuelStock !== null

            return (
              <Card key={product.id} className={cn('transition-shadow', isEditing && 'ring-2 ring-blue-400')}>
                <CardContent className="pt-4 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-base">{product.name}</p>
                      <p className="text-xs text-muted-foreground">S/ {parseFloat(product.price.toString()).toFixed(2)} / gal</p>
                    </div>
                    {product.fuelCategory && (
                      <Badge variant="outline" className={cn('text-xs shrink-0', CAT_COLOR[product.fuelCategory] ?? '')}>
                        {CAT_LABEL[product.fuelCategory] ?? product.fuelCategory}
                      </Badge>
                    )}
                  </div>

                  {!isEditing && (
                    <div className={cn('rounded-lg border px-4 py-3 text-center', hasStock ? stockColor(gallons) : 'bg-muted/40 border-border text-muted-foreground')}>
                      <p className="text-3xl font-bold">{gallons.toFixed(3)}</p>
                      <p className="text-xs font-medium mt-0.5">galones</p>
                    </div>
                  )}

                  {isEditing ? (
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Nuevo nivel (galones)</Label>
                        <div className="flex items-center gap-2">
                          <Input
                            type="number" step="0.001" min="0"
                            value={editValue} onChange={e => setEditValue(e.target.value)}
                            onKeyDown={e => ['e','E','+','-'].includes(e.key) && e.preventDefault()}
                            className="text-lg font-bold" autoFocus
                          />
                          <span className="text-sm text-muted-foreground whitespace-nowrap">gal</span>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Motivo del ajuste (opcional)</Label>
                        <Input value={editNotes} onChange={e => setEditNotes(e.target.value)}
                          placeholder="Ej: Medición física, reabastecimiento..." />
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" disabled={saving} onClick={() => saveStock(product.id)} className="flex-1 h-9">
                          <Check className="h-4 w-4 mr-1" />
                          {saving ? 'Guardando...' : 'Guardar'}
                        </Button>
                        <Button size="sm" variant="outline" onClick={cancelEdit} className="h-9">
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Button variant={hasStock ? 'outline' : 'default'} size="sm" className="flex-1"
                        onClick={() => startEdit(product)}>
                        <Pencil className="h-3.5 w-3.5 mr-2" />
                        {hasStock ? 'Actualizar stock' : 'Ingresar stock inicial'}
                      </Button>
                      <Button variant="outline" size="sm" className="px-3"
                        onClick={() => setHistoryProduct(product)}>
                        <History className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}

                  {hasStock && !isEditing && (
                    <div className="text-xs text-muted-foreground space-y-0.5">
                      <p>Actualizado: {new Date(product.fuelStock!.updatedAt).toLocaleString('es-PE')}</p>
                      {product.fuelStock!.notes && <p className="italic">{product.fuelStock!.notes}</p>}
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <Card className="bg-muted/30">
        <CardContent className="pt-4 pb-3">
          <p className="text-xs text-muted-foreground">
            El sistema descuenta automáticamente los galones por cada venta y gasto registrado.
            Usa <strong>Actualizar stock</strong> para corregir manualmente el nivel del tanque después de una medición física.
          </p>
        </CardContent>
      </Card>

      {historyProduct && (
        <HistoryDialog
          product={historyProduct}
          onClose={() => setHistoryProduct(null)}
        />
      )}
    </div>
  )
}

function HistoryDialog({ product, onClose }: { product: FuelProduct; onClose: () => void }) {
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [loading, setLoading] = useState(true)

  const fetchLogs = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/fuel-stock/history?productId=${product.id}&limit=50`)
    if (res.ok) { const d = await res.json(); setLogs(d.logs ?? []) }
    setLoading(false)
  }, [product.id])

  useEffect(() => { fetchLogs() }, [fetchLogs])

  const handleDelete = async (id: string) => {
    if (!confirm('¿Eliminar este registro del historial? No revierte el stock.')) return
    const res = await fetch(`/api/fuel-stock/history/${id}`, { method: 'DELETE' })
    if (res.ok) { toast.success('Registro eliminado'); fetchLogs() }
    else toast.error('Error al eliminar')
  }

  const cat = product.fuelCategory
  const catColor = cat ? CAT_COLOR[cat] : ''
  const catLabel = cat ? CAT_LABEL[cat] : ''

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-4 w-4" />
            Historial — {product.name}
            {cat && <Badge variant="outline" className={cn('text-xs', catColor)}>{catLabel}</Badge>}
          </DialogTitle>
        </DialogHeader>

        <div className="flex items-center justify-between mb-2">
          <p className="text-xs text-muted-foreground">Últimos 50 ajustes manuales</p>
          <Button variant="outline" size="sm" onClick={fetchLogs}>
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>

        <div className="overflow-auto flex-1">
          {loading ? (
            <div className="space-y-2">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
          ) : logs.length === 0 ? (
            <p className="text-center py-12 text-muted-foreground text-sm">Sin ajustes registrados</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-background">
                <tr className="border-b text-muted-foreground text-left">
                  <th className="py-2 pr-3 font-medium">Fecha</th>
                  <th className="py-2 pr-3 font-medium text-right">Antes</th>
                  <th className="py-2 pr-3 font-medium text-right">Después</th>
                  <th className="py-2 pr-3 font-medium text-right">Diferencia</th>
                  <th className="py-2 pr-3 font-medium">Motivo</th>
                  <th className="py-2 pr-3 font-medium">Usuario</th>
                  <th className="py-2 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {logs.map(log => {
                  const delta = parseFloat(log.delta.toString())
                  const before = parseFloat(log.gallonsBefore.toString())
                  const after = parseFloat(log.gallonsAfter.toString())
                  const isPos = delta >= 0

                  return (
                    <tr key={log.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="py-2 pr-3 text-muted-foreground whitespace-nowrap">
                        {format(new Date(log.createdAt), 'dd/MM/yy HH:mm')}
                      </td>
                      <td className="py-2 pr-3 text-right text-muted-foreground">{fmtGal(before)}</td>
                      <td className="py-2 pr-3 text-right font-medium">{fmtGal(after)}</td>
                      <td className="py-2 pr-3 text-right">
                        <span className={cn('inline-flex items-center gap-0.5 font-semibold text-xs px-1.5 py-0.5 rounded',
                          isPos ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700')}>
                          {isPos
                            ? <TrendingUp className="h-3 w-3" />
                            : <TrendingDown className="h-3 w-3" />}
                          {isPos ? '+' : ''}{delta.toFixed(3)}
                        </span>
                      </td>
                      <td className="py-2 pr-3 text-muted-foreground max-w-[140px] truncate">
                        {log.notes ?? <span className="italic opacity-50">—</span>}
                      </td>
                      <td className="py-2 pr-3 text-muted-foreground text-xs">{log.createdBy.name}</td>
                      <td className="py-2">
                        <Button variant="ghost" size="sm" className="h-7 text-red-500 hover:text-red-600 hover:bg-red-50"
                          onClick={() => handleDelete(log.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
