'use client'

import { useEffect, useState } from 'react'
import { Droplets, RefreshCw, Pencil, Check, X, AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

interface FuelProduct {
  id: string
  name: string
  price: number
  fuelCategory: string | null
  fuelStock: { gallons: number; updatedAt: string; notes: string | null } | null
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

export default function TanquePage() {
  const [products, setProducts] = useState<FuelProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const [saving, setSaving] = useState(false)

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

  const cancelEdit = () => {
    setEditing(null)
    setEditValue('')
    setEditNotes('')
  }

  const saveStock = async (productId: string) => {
    const gallons = parseFloat(editValue)
    if (isNaN(gallons) || gallons < 0) {
      toast.error('Ingresa una cantidad válida de galones')
      return
    }
    setSaving(true)
    try {
      const res = await fetch('/api/fuel-stock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, gallons, notes: editNotes || null }),
      })
      if (res.ok) {
        toast.success('Stock actualizado')
        setEditing(null)
        fetchStock()
      } else {
        const e = await res.json()
        toast.error(e.error ?? 'Error al actualizar')
      }
    } finally {
      setSaving(false)
    }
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
                  {/* Header */}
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

                  {/* Stock display */}
                  {!isEditing && (
                    <div className={cn('rounded-lg border px-4 py-3 text-center', hasStock ? stockColor(gallons) : 'bg-muted/40 border-border text-muted-foreground')}>
                      <p className="text-3xl font-bold">{gallons.toFixed(3)}</p>
                      <p className="text-xs font-medium mt-0.5">galones</p>
                    </div>
                  )}

                  {/* Edit form */}
                  {isEditing ? (
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <Label className="text-xs">Nuevo nivel (galones)</Label>
                        <div className="flex items-center gap-2">
                          <Input
                            type="number"
                            step="0.001"
                            min="0"
                            value={editValue}
                            onChange={e => setEditValue(e.target.value)}
                            onKeyDown={e => ['e','E','+','-'].includes(e.key) && e.preventDefault()}
                            className="text-lg font-bold"
                            autoFocus
                          />
                          <span className="text-sm text-muted-foreground whitespace-nowrap">gal</span>
                        </div>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Motivo del ajuste (opcional)</Label>
                        <Input
                          value={editNotes}
                          onChange={e => setEditNotes(e.target.value)}
                          placeholder="Ej: Medición física, reabastecimiento..."
                        />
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
                    <Button
                      variant={hasStock ? 'outline' : 'default'}
                      size="sm"
                      className="w-full"
                      onClick={() => startEdit(product)}
                    >
                      <Pencil className="h-3.5 w-3.5 mr-2" />
                      {hasStock ? 'Actualizar stock' : 'Ingresar stock inicial'}
                    </Button>
                  )}

                  {/* Last update info */}
                  {hasStock && !isEditing && (
                    <div className="text-xs text-muted-foreground space-y-0.5">
                      <p>Actualizado: {new Date(product.fuelStock!.updatedAt).toLocaleString('es-PE')}</p>
                      {product.fuelStock!.notes && (
                        <p className="italic">{product.fuelStock!.notes}</p>
                      )}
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
    </div>
  )
}
