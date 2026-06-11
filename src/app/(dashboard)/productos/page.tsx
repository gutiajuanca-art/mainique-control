'use client'

import { useEffect, useState, useCallback } from 'react'
import { Plus, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { createProductSchema, CreateProductInput } from '@/lib/validations'
import { cn } from '@/lib/utils'
import { useSession } from 'next-auth/react'
import { can } from '@/lib/permissions'
import type { UserRole } from '@prisma/client'

interface Product {
  id: string; name: string; type: string; unit: string
  price: number; isActive: boolean; fuelCategory: string | null; category: string | null
  stockQty: number | null
}

const TYPE_LABELS: Record<string, string> = { COMBUSTIBLE: 'Combustible', ACEITE: 'Aceite', REPUESTO: 'Repuesto', OTRO: 'Otro' }
const UNIT_LABELS: Record<string, string> = { GALON: 'Galón', LITRO: 'Litro', UNIDAD: 'Unidad', OTRO: 'Otro' }
const FUEL_CATS = ['REGULAR', 'PREMIUM', 'DIESEL']
const FUEL_CAT_LABELS: Record<string, string> = { REGULAR: 'Regular', PREMIUM: 'Premium', DIESEL: 'Diesel' }
const PRODUCT_CATS = ['Aceites', 'Repuestos', 'Lubricantes', 'Limpieza', 'Aditivos', 'Otros'] as const

export default function ProductosPage() {
  const { data: session } = useSession()
  const role = (session?.user?.role ?? 'EMPLEADO') as UserRole
  const isAdmin = role === 'ADMIN'

  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [showNew, setShowNew] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [deleting, setDeleting] = useState<Product | null>(null)

  const fetchProducts = useCallback(async () => {
    setLoading(true)
    const res = await fetch('/api/products?active=false')
    if (res.ok) setProducts(await res.json())
    setLoading(false)
  }, [])

  useEffect(() => { fetchProducts() }, [fetchProducts])

  const handleToggle = async (id: string, current: boolean) => {
    const res = await fetch(`/api/products/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !current }),
    })
    if (res.ok) { fetchProducts(); toast.success(`Producto ${current ? 'desactivado' : 'activado'}`) }
  }

  const handleUpdate = async (id: string, data: Record<string, unknown>) => {
    const res = await fetch(`/api/products/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    if (res.ok) { fetchProducts(); setEditing(null); toast.success('Producto actualizado') }
    else { const e = await res.json(); toast.error(e.error ?? 'Error') }
  }

  const handleDelete = async (product: Product) => {
    const res = await fetch(`/api/products/${product.id}`, { method: 'DELETE' })
    if (res.ok) {
      fetchProducts()
      setDeleting(null)
      toast.success(`"${product.name}" eliminado permanentemente`)
    } else {
      const e = await res.json()
      toast.error(e.error ?? 'Error al eliminar')
      setDeleting(null)
    }
  }

  // Group by type for display
  const combustibles = products.filter(p => p.type === 'COMBUSTIBLE')
  const otros = products.filter(p => p.type !== 'COMBUSTIBLE')

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Productos</h1>
        {can(role, 'products:create') && (
          <Button onClick={() => setShowNew(true)}><Plus className="mr-2 h-4 w-4" />Nuevo Producto</Button>
        )}
      </div>

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
      ) : (
        <div className="space-y-6">
          {/* Combustibles */}
          {combustibles.length > 0 && (
            <Card>
              <CardContent className="pt-4">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Gasolinas / Combustibles</p>
                <ProductTable
                  products={combustibles}
                  onToggle={handleToggle}
                  onEdit={setEditing}
                  onDelete={setDeleting}
                  canManage={isAdmin}
                />
              </CardContent>
            </Card>
          )}

          {/* Productos del grifo */}
          {otros.length > 0 && (
            <Card>
              <CardContent className="pt-4">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Productos del Grifo</p>
                <ProductTable
                  products={otros}
                  onToggle={handleToggle}
                  onEdit={setEditing}
                  onDelete={setDeleting}
                  showStock
                  canManage={can(role, 'products:edit')}
                />
              </CardContent>
            </Card>
          )}

          {products.length === 0 && (
            <Card><CardContent className="py-12 text-center text-muted-foreground">Sin productos. Crea el primero.</CardContent></Card>
          )}
        </div>
      )}

      {showNew && (
        <NewProductDialog
          onClose={() => setShowNew(false)}
          onSuccess={() => { setShowNew(false); fetchProducts(); toast.success('Producto creado') }}
          isAdmin={isAdmin}
        />
      )}

      {editing && (
        <EditProductDialog
          product={editing}
          onClose={() => setEditing(null)}
          onSave={handleUpdate}
        />
      )}

      {deleting && (
        <ConfirmDeleteDialog
          product={deleting}
          onClose={() => setDeleting(null)}
          onConfirm={() => handleDelete(deleting)}
        />
      )}
    </div>
  )
}

function ProductTable({ products, onToggle, onEdit, onDelete, showStock = false, canManage = true }: {
  products: Product[]
  onToggle: (id: string, current: boolean) => void
  onEdit: (p: Product) => void
  onDelete: (p: Product) => void
  showStock?: boolean
  canManage?: boolean
}) {
  const fmt = (n: number) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(n)
  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b text-muted-foreground text-left">
          <th className="py-3 pr-3 font-medium w-8">#</th>
          <th className="py-3 pr-4 font-medium">Nombre</th>
          <th className="py-3 pr-4 font-medium">Categoría</th>
          <th className="py-3 pr-4 font-medium">Unidad</th>
          <th className="py-3 pr-4 font-medium text-right">Precio</th>
          {showStock && <th className="py-3 pr-4 font-medium text-right">Stock</th>}
          <th className="py-3 pr-4 font-medium">Activo</th>
          <th className="py-3 font-medium">Acciones</th>
        </tr>
      </thead>
      <tbody>
        {products.map((p, i) => (
          <tr key={p.id} className={cn('border-b last:border-0 hover:bg-muted/30', !p.isActive && 'opacity-50')}>
            <td className="py-3 pr-3 text-muted-foreground text-xs">{i + 1}</td>
            <td className="py-3 pr-4 font-medium">{p.name}</td>
            <td className="py-3 pr-4">
              {p.type === 'COMBUSTIBLE' ? (
                p.fuelCategory
                  ? <Badge variant="outline" className="text-blue-700 border-blue-300 bg-blue-50">{FUEL_CAT_LABELS[p.fuelCategory]}</Badge>
                  : <Badge variant="outline" className="text-yellow-700 border-yellow-300 bg-yellow-50">Sin categoría</Badge>
              ) : (
                p.category
                  ? <Badge variant="outline">{p.category}</Badge>
                  : <Badge variant="outline" className="text-yellow-700 border-yellow-300 bg-yellow-50">Sin categoría</Badge>
              )}
            </td>
            <td className="py-3 pr-4 text-muted-foreground">{UNIT_LABELS[p.unit] ?? p.unit}</td>
            <td className="py-3 pr-4 text-right font-semibold">{fmt(p.price)}</td>
            {showStock && (
              <td className="py-3 pr-4 text-right">
                {p.stockQty != null
                  ? <span className={cn('font-semibold',
                      p.stockQty <= 0 ? 'text-red-600' :
                      p.stockQty < 3 ? 'text-orange-600' : ''
                    )}>
                      {p.stockQty}
                      {p.stockQty < 3 && p.stockQty > 0 && <span className="ml-1 text-xs">⚠</span>}
                      {p.stockQty <= 0 && <span className="ml-1 text-xs">✖</span>}
                    </span>
                  : <span className="text-muted-foreground text-xs">—</span>}
              </td>
            )}
            <td className="py-3 pr-4">
              <Switch checked={p.isActive} onCheckedChange={() => onToggle(p.id, p.isActive)} disabled={!canManage} />
            </td>
            <td className="py-3">
              {canManage ? (
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="sm" className="h-7 px-2" onClick={() => onEdit(p)}>
                    <Pencil className="h-3 w-3" />
                  </Button>
                  <Button variant="ghost" size="sm" className="h-7 px-2 text-red-500 hover:text-red-700 hover:bg-red-50" onClick={() => onDelete(p)}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">—</span>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function NewProductDialog({ onClose, onSuccess, isAdmin }: { onClose: () => void; onSuccess: () => void; isAdmin: boolean }) {
  const [loading, setLoading] = useState(false)
  const { register, control, handleSubmit, watch, formState: { errors } } = useForm<CreateProductInput>({
    resolver: zodResolver(createProductSchema),
    defaultValues: { type: isAdmin ? 'COMBUSTIBLE' : 'ACEITE', unit: isAdmin ? 'GALON' : 'UNIDAD', fuelCategory: null, category: null },
  })

  const productType = watch('type')
  const selectedFuelCat = watch('fuelCategory')
  const selectedCat = watch('category')

  const onSubmit = async (data: CreateProductInput) => {
    setLoading(true)
    const res = await fetch('/api/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    setLoading(false)
    if (res.ok) onSuccess()
    else { const e = await res.json(); toast.error(e.error ?? 'Error') }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Nuevo Producto</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Nombre *</Label>
            <Input {...register('name')} placeholder="Ej: Aceite Castrol 20W50" />
            {errors.name && <p className="text-xs text-red-500">{errors.name.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Tipo *</Label>
              <Controller control={control} name="type" render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {isAdmin && <SelectItem value="COMBUSTIBLE">Combustible</SelectItem>}
                    <SelectItem value="ACEITE">Aceite</SelectItem>
                    <SelectItem value="REPUESTO">Repuesto</SelectItem>
                    <SelectItem value="OTRO">Otro</SelectItem>
                  </SelectContent>
                </Select>
              )} />
            </div>
            <div className="space-y-2">
              <Label>Unidad *</Label>
              <Controller control={control} name="unit" render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GALON">Galón</SelectItem>
                    <SelectItem value="LITRO">Litro</SelectItem>
                    <SelectItem value="UNIDAD">Unidad</SelectItem>
                    <SelectItem value="OTRO">Otro</SelectItem>
                  </SelectContent>
                </Select>
              )} />
            </div>
          </div>

          {/* Categoría según tipo */}
          {productType === 'COMBUSTIBLE' ? (
            <Controller control={control} name="fuelCategory" render={({ field }) => (
              <div className="space-y-2">
                <Label>Tipo de combustible</Label>
                <div className="flex gap-2">
                  {FUEL_CATS.map(cat => (
                    <button key={cat} type="button"
                      onClick={() => field.onChange(field.value === cat ? null : cat)}
                      className={cn('px-3 py-1.5 rounded-md border text-sm transition-colors',
                        field.value === cat ? 'border-blue-500 bg-blue-100 text-blue-800 font-medium' : 'border-border hover:bg-muted/50'
                      )}>
                      {FUEL_CAT_LABELS[cat]}
                    </button>
                  ))}
                </div>
              </div>
            )} />
          ) : (
            <Controller control={control} name="category" render={({ field }) => (
              <div className="space-y-2">
                <Label>Categoría del producto</Label>
                <div className="flex flex-wrap gap-2">
                  {PRODUCT_CATS.map(cat => (
                    <button key={cat} type="button"
                      onClick={() => field.onChange(field.value === cat ? null : cat)}
                      className={cn('px-3 py-1.5 rounded-md border text-sm transition-colors',
                        field.value === cat ? 'border-green-500 bg-green-100 text-green-800 font-medium' : 'border-border hover:bg-muted/50'
                      )}>
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            )} />
          )}

          <div className="space-y-2">
            <Label>Precio (S/) *</Label>
            <Input type="number" step="0.01"
              onKeyDown={(e) => ['e','E','+','-'].includes(e.key) && e.preventDefault()}
              {...register('price', { valueAsNumber: true })} placeholder="14.50" />
            {errors.price && <p className="text-xs text-red-500">{errors.price.message}</p>}
          </div>

          {productType !== 'COMBUSTIBLE' && (
            <div className="space-y-2">
              <Label>Stock inicial</Label>
              <Input type="number" step="1" min="0"
                onKeyDown={(e) => ['e','E','+','-'].includes(e.key) && e.preventDefault()}
                {...register('stockQty', { valueAsNumber: true })} placeholder="0" />
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={loading}>Crear Producto</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EditProductDialog({ product, onClose, onSave }: {
  product: Product
  onClose: () => void
  onSave: (id: string, data: Record<string, unknown>) => void
}) {
  const [name, setName] = useState(product.name)
  const [price, setPrice] = useState(product.price.toString())
  const [fuelCategory, setFuelCategory] = useState<string | null>(product.fuelCategory)
  const [category, setCategory] = useState<string | null>(product.category)
  const [stockQty, setStockQty] = useState(product.stockQty != null ? product.stockQty.toString() : '')

  const isCombustible = product.type === 'COMBUSTIBLE'

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Editar — {product.name}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Nombre</Label>
            <Input value={name} onChange={e => setName(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label>Precio (S/)</Label>
            <Input type="number" step="0.01"
              onKeyDown={(e) => ['e','E','+','-'].includes(e.key) && e.preventDefault()}
              value={price} onChange={e => setPrice(e.target.value)} />
          </div>

          {isCombustible ? (
            <div className="space-y-2">
              <Label>Tipo de combustible</Label>
              <Select value={fuelCategory ?? ''} onValueChange={(v) => setFuelCategory(v || null)}>
                <SelectTrigger><SelectValue placeholder="Sin categoría" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="REGULAR">Regular</SelectItem>
                  <SelectItem value="PREMIUM">Premium</SelectItem>
                  <SelectItem value="DIESEL">Diesel</SelectItem>
                </SelectContent>
              </Select>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label>Categoría</Label>
                <Select value={category ?? ''} onValueChange={(v) => setCategory(v || null)}>
                  <SelectTrigger><SelectValue placeholder="Sin categoría" /></SelectTrigger>
                  <SelectContent>
                    {PRODUCT_CATS.map(cat => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Stock actual ({UNIT_LABELS[product.unit] ?? product.unit}s)</Label>
                <Input type="number" step="1" min="0"
                  onKeyDown={(e) => ['e','E','+','-'].includes(e.key) && e.preventDefault()}
                  value={stockQty} onChange={e => setStockQty(e.target.value)}
                  placeholder="0" />
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={() => {
            const data: Record<string, unknown> = {
              name: name.trim(),
              price: parseFloat(price),
            }
            if (isCombustible) {
              data.fuelCategory = fuelCategory || null
            } else {
              data.category = category || null
              data.stockQty = stockQty !== '' ? parseFloat(stockQty) : null
            }
            onSave(product.id, data)
          }}>Guardar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function ConfirmDeleteDialog({ product, onClose, onConfirm }: {
  product: Product
  onClose: () => void
  onConfirm: () => void
}) {
  const [loading, setLoading] = useState(false)

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-red-600">Eliminar producto</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-sm">
            ¿Está seguro de eliminar <span className="font-semibold">"{product.name}"</span> permanentemente?
          </p>
          <p className="text-xs text-muted-foreground">
            Esta acción no se puede deshacer. Solo es posible si el producto no tiene ventas registradas.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button variant="destructive" disabled={loading} onClick={async () => {
            setLoading(true)
            await onConfirm()
            setLoading(false)
          }}>
            {loading ? 'Eliminando...' : 'Sí, eliminar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
