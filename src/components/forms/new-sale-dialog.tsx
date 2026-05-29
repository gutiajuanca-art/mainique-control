'use client'

import { useEffect, useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Plus, Trash2, Loader2, Fuel, ShoppingBag } from 'lucide-react'
import { createSaleSchema, CreateSaleInput } from '@/lib/validations'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'

type PaymentType = 'COMPLETO' | 'CON_DEUDA' | 'CREDITO' | 'ORDEN_COMPRA'
type CashMethod = 'EFECTIVO' | 'YAPE' | 'BCP' | 'BBVA' | 'BANCO_NACION' | 'OTROS'
type InputMode = 'soles' | 'gallons'

interface Product { id: string; name: string; type: string; unit: string; price: number; fuelCategory: string | null }

// One row in the fuel section — fuelCat='' means not yet selected
interface FuelItem {
  fuelCat: string
  inputMode: InputMode
  inputValue: number
  unitPrice: number
}

interface ProductItem {
  productId: string
  inputValue: number
  unitPrice: number
}

interface Props {
  open: boolean
  onClose: () => void
  onSuccess: () => void
}

const CASH_METHODS: { value: CashMethod; label: string }[] = [
  { value: 'EFECTIVO', label: 'Efectivo' },
  { value: 'YAPE', label: 'Yape' },
  { value: 'BCP', label: 'BCP' },
  { value: 'BBVA', label: 'BBVA' },
  { value: 'BANCO_NACION', label: 'Banco Nación' },
  { value: 'OTROS', label: 'Otros' },
]

const PAYMENT_TYPES: { value: PaymentType; label: string }[] = [
  { value: 'COMPLETO', label: 'Pago completo' },
  { value: 'CON_DEUDA', label: 'Con adelanto' },
  { value: 'CREDITO', label: 'Fiado / Crédito' },
  { value: 'ORDEN_COMPRA', label: 'Orden de compra' },
]

const FUEL_CAT_LABELS: Record<string, string> = { REGULAR: 'Regular', PREMIUM: 'Premium', DIESEL: 'Diesel' }

function blockLetterKeys(e: React.KeyboardEvent<HTMLInputElement>) {
  if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault()
}

function todayMinLocal() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}T00:00`
}

function nowDatetimeLocal() {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60000
  return new Date(now.getTime() - offset).toISOString().slice(0, 16)
}

const EMPTY_FUEL_ITEM = (): FuelItem => ({ fuelCat: '', inputMode: 'soles', inputValue: 0, unitPrice: 0 })

export function NewSaleDialog({ open, onClose, onSuccess }: Props) {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(false)
  const [paymentType, setPaymentType] = useState<PaymentType>('COMPLETO')
  const [cashMethod, setCashMethod] = useState<CashMethod>('EFECTIVO')

  // One row per fuel entry — combobox to pick the type
  const [fuelItems, setFuelItems] = useState<FuelItem[]>([EMPTY_FUEL_ITEM()])

  // Non-combustible product items
  const [productItems, setProductItems] = useState<ProductItem[]>([])

  // Map fuelCategory → Product (only combustibles that have a category set)
  const fuelProductMap: Record<string, Product> = {}
  for (const p of products) {
    if (p.type === 'COMBUSTIBLE' && p.fuelCategory) {
      fuelProductMap[p.fuelCategory] = p
    }
  }
  const availableFuelCats = Object.keys(fuelProductMap)

  const nonFuelProducts = products.filter(p => p.type !== 'COMBUSTIBLE')

  const { register, control, handleSubmit, watch, formState: { errors } } = useForm<CreateSaleInput>({
    resolver: zodResolver(createSaleSchema),
    defaultValues: {
      date: nowDatetimeLocal(),
      paymentMethod: 'EFECTIVO',
      items: [{ productId: 'placeholder', inputMode: 'soles', inputValue: 1, unitPrice: 1, quantity: 1 }],
      advancePayment: 0,
      advancePaymentMethod: 'EFECTIVO',
    },
  })

  const advancePayment = watch('advancePayment') ?? 0

  useEffect(() => {
    if (!open) return
    fetch('/api/products?active=true')
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then((data: Product[]) => {
        // Prisma serializes Decimal as string — normalize to number
        setProducts(data.map(p => ({ ...p, price: parseFloat(String(p.price)) })))
      })
      .catch(() => {})
  }, [open])

  // Reset on close
  useEffect(() => {
    if (!open) {
      setFuelItems([EMPTY_FUEL_ITEM()])
      setProductItems([])
      setPaymentType('COMPLETO')
      setCashMethod('EFECTIVO')
    }
  }, [open])

  // ── Fuel helpers ──
  const updateFuelItem = (idx: number, patch: Partial<FuelItem>) => {
    setFuelItems(prev => prev.map((item, i) => i === idx ? { ...item, ...patch } : item))
  }

  const selectFuelCat = (idx: number, cat: string) => {
    const fp = fuelProductMap[cat]
    setFuelItems(prev => prev.map((item, i) => i === idx
      ? { ...item, fuelCat: cat, unitPrice: fp?.price ?? item.unitPrice }
      : item
    ))
  }

  const switchFuelMode = (idx: number, newMode: InputMode) => {
    setFuelItems(prev => prev.map((item, i) => {
      if (i !== idx) return item
      let newVal = item.inputValue
      if (newMode === 'gallons') {
        newVal = item.unitPrice > 0 && item.inputValue > 0
          ? parseFloat((item.inputValue / item.unitPrice).toFixed(3)) : 1
      } else {
        newVal = item.unitPrice > 0 && item.inputValue > 0
          ? parseFloat((item.inputValue * item.unitPrice).toFixed(2)) : 0
      }
      return { ...item, inputMode: newMode, inputValue: newVal }
    }))
  }

  // ── Product helpers ──
  const addProductItem = () => setProductItems(prev => [...prev, { productId: '', inputValue: 1, unitPrice: 0 }])
  const removeProductItem = (idx: number) => setProductItems(prev => prev.filter((_, i) => i !== idx))
  const updateProductItem = (idx: number, patch: Partial<ProductItem>) =>
    setProductItems(prev => prev.map((item, i) => i === idx ? { ...item, ...patch } : item))

  // ── Totals ──
  const fuelTotal = fuelItems.reduce((sum, e) => {
    if (!e.fuelCat || !e.inputValue) return sum
    return sum + (e.inputMode === 'gallons' ? e.inputValue * e.unitPrice : e.inputValue)
  }, 0)

  const productTotal = productItems.reduce((sum, item) => {
    if (!item.productId || !item.inputValue) return sum
    return sum + item.inputValue * item.unitPrice
  }, 0)

  const total = fuelTotal + productTotal
  const pendingAfterAdvance = Math.max(0, total - (advancePayment || 0))

  const needsClient = paymentType !== 'COMPLETO'
  const isDebt = paymentType === 'CON_DEUDA'
  const isFiado = paymentType === 'CREDITO'
  const isOrder = paymentType === 'ORDEN_COMPRA'

  const onSubmit = async (formData: CreateSaleInput) => {
    if (needsClient && !formData.clientData?.name?.trim()) {
      toast.error('El nombre del cliente es obligatorio')
      return
    }

    const items: CreateSaleInput['items'] = []

    for (const e of fuelItems) {
      if (!e.fuelCat || !e.inputValue) continue
      const fp = fuelProductMap[e.fuelCat]
      if (!fp) continue
      items.push({
        productId: fp.id,
        inputMode: e.inputMode,
        inputValue: e.inputValue,
        unitPrice: e.unitPrice,
        quantity: e.inputMode === 'gallons' ? e.inputValue : e.inputValue / e.unitPrice,
      })
    }

    for (const item of productItems) {
      if (!item.productId || !item.inputValue) continue
      items.push({
        productId: item.productId,
        inputMode: 'soles',
        inputValue: item.inputValue,
        unitPrice: item.unitPrice,
        quantity: item.inputValue,
      })
    }

    if (items.length === 0) {
      toast.error('Agrega al menos un producto o combustible')
      return
    }

    const paymentMethod: CreateSaleInput['paymentMethod'] =
      paymentType === 'COMPLETO' ? cashMethod :
      paymentType === 'ORDEN_COMPRA' ? 'ORDEN_COMPRA' : 'CREDITO'

    setLoading(true)
    try {
      const res = await fetch('/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          items,
          paymentMethod,
          clientId: undefined,
          clientData: needsClient ? formData.clientData : undefined,
          advancePayment: isDebt ? (formData.advancePayment ?? 0) : 0,
          advancePaymentMethod: isDebt ? (formData.advancePaymentMethod ?? 'EFECTIVO') : undefined,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        toast.error(err.error ?? 'Error al registrar la venta')
        return
      }
      onSuccess()
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Fuel className="h-5 w-5 text-blue-600" />
            Nueva Venta
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">

          {/* Fecha */}
          <div className="space-y-1">
            <Label className="text-xs">Fecha y hora</Label>
            <Input type="datetime-local" min={todayMinLocal()} {...register('date')} />
          </div>

          {/* ── Sección Gasolinas ── */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Fuel className="h-4 w-4 text-blue-500" />
              <Label className="text-sm font-semibold">Gasolinas</Label>
            </div>

            {fuelItems.map((item, idx) => {
              const fp = fuelProductMap[item.fuelCat] ?? null
              const selected = !!item.fuelCat && !!fp
              const subtotal = selected
                ? (item.inputMode === 'gallons' ? item.inputValue * item.unitPrice : item.inputValue)
                : 0

              // Fuel categories already used by other rows (to avoid duplicates)
              const usedCats = fuelItems.filter((_, i) => i !== idx).map(f => f.fuelCat)

              return (
                <div key={idx} className={cn(
                  'border rounded-lg p-3 space-y-3 transition-colors',
                  selected ? 'border-blue-300 bg-blue-50/50' : 'border-border'
                )}>
                  {/* Row header: combobox + clear/remove */}
                  <div className="flex items-center gap-2">
                    <Select value={item.fuelCat || ''} onValueChange={v => { if (v) selectFuelCat(idx, v) }}>
                      <SelectTrigger className="flex-1">
                        <SelectValue placeholder="Seleccionar combustible...">
                          {(v: string | null) => v && FUEL_CAT_LABELS[v]
                            ? <span className="font-medium">{FUEL_CAT_LABELS[v]}{fuelProductMap[v] ? ` — S/ ${fuelProductMap[v].price.toFixed(2)}/gal` : ''}</span>
                            : <span className="text-muted-foreground">Seleccionar combustible...</span>
                          }
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {availableFuelCats
                          .filter(cat => !usedCats.includes(cat))
                          .map(cat => (
                            <SelectItem key={cat} value={cat}>
                              {FUEL_CAT_LABELS[cat]} — S/ {fuelProductMap[cat].price.toFixed(2)}/gal
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                    {/* Clear selection (X) when a fuel is chosen */}
                    {item.fuelCat && (
                      <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-foreground shrink-0"
                        title="Cancelar selección"
                        onClick={() => updateFuelItem(idx, { fuelCat: '', inputValue: 0, unitPrice: 0 })}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                    {/* Remove entire row when multiple rows and no fuel selected */}
                    {!item.fuelCat && fuelItems.length > 1 && (
                      <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-red-400 hover:text-red-600 hover:bg-red-50 shrink-0"
                        onClick={() => setFuelItems(prev => prev.filter((_, i) => i !== idx))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  {/* Expanded fields — only when a fuel is selected */}
                  {selected && (
                    <div className="space-y-3">
                      {/* Mode + price/gal (if gallons) */}
                      <div className={cn('grid gap-3', item.inputMode === 'gallons' ? 'grid-cols-2' : 'grid-cols-1')}>
                        {item.inputMode === 'gallons' && (
                          <div className="space-y-1">
                            <Label className="text-xs text-muted-foreground">Precio/galón (S/)</Label>
                            <Input type="number" step="0.01" min="0" onKeyDown={blockLetterKeys}
                              value={item.unitPrice || ''}
                              onChange={e => updateFuelItem(idx, { unitPrice: parseFloat(e.target.value) || 0 })} />
                          </div>
                        )}
                        <div className="space-y-1">
                          <Label className="text-xs text-muted-foreground">Modo de ingreso</Label>
                          <Select value={item.inputMode} onValueChange={v => switchFuelMode(idx, v as InputMode)}>
                            <SelectTrigger>
                              <SelectValue>
                                {(v: string | null) => v === 'gallons' ? 'Por galones' : 'Por monto (S/)'}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="soles">Por monto (S/)</SelectItem>
                              <SelectItem value="gallons">Por galones</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      {/* Amount + subtotal */}
                      <div className="flex items-end gap-3">
                        <div className="flex-1 space-y-1">
                          <Label className="text-xs text-muted-foreground">
                            {item.inputMode === 'gallons' ? 'Galones' : 'Monto (S/)'}
                          </Label>
                          <Input
                            type="number"
                            step={item.inputMode === 'gallons' ? '0.001' : '0.01'}
                            min={item.inputMode === 'gallons' ? '0.001' : '0'}
                            onKeyDown={blockLetterKeys}
                            value={item.inputValue || ''}
                            onChange={e => updateFuelItem(idx, { inputValue: parseFloat(e.target.value) || 0 })}
                          />
                        </div>
                        <div className="text-right pb-1 min-w-[110px]">
                          <p className="text-xs text-muted-foreground">Subtotal</p>
                          <p className="font-semibold text-sm text-blue-700">S/ {subtotal.toFixed(2)}</p>
                          {item.inputMode === 'soles' && item.unitPrice > 0 && item.inputValue > 0 && (
                            <p className="text-xs text-muted-foreground">{(item.inputValue / item.unitPrice).toFixed(3)} gal</p>
                          )}
                          {item.inputMode === 'gallons' && item.inputValue > 0 && (
                            <p className="text-xs text-muted-foreground">{item.inputValue.toFixed(3)} gal</p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}

            {/* Add another fuel row — only if there are available categories left */}
            {fuelItems.filter(f => f.fuelCat).length < availableFuelCats.length && (
              <Button type="button" variant="outline" size="sm"
                onClick={() => setFuelItems(prev => [...prev, EMPTY_FUEL_ITEM()])}>
                <Plus className="h-4 w-4 mr-1" /> Agregar otro combustible
              </Button>
            )}
          </div>

          <Separator />

          {/* ── Sección Productos del Grifo ── */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4 text-green-500" />
              <Label className="text-sm font-semibold">Productos del Grifo</Label>
            </div>

            {productItems.map((item, idx) => {
              const prod = nonFuelProducts.find(p => p.id === item.productId)
              const subtotal = (item.inputValue || 0) * (item.unitPrice || 0)

              return (
                <div key={idx} className="border rounded-lg p-3 space-y-3">
                  <Select value={item.productId} onValueChange={v => {
                    if (!v) return
                    const p = nonFuelProducts.find(x => x.id === v)
                    updateProductItem(idx, { productId: v, unitPrice: p?.price ?? 0 })
                  }}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Seleccionar producto...">
                        {(v: string | null) => {
                          const p = nonFuelProducts.find(x => x.id === v)
                          return p ? p.name : <span className="text-muted-foreground">Seleccionar producto...</span>
                        }}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {nonFuelProducts.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                    </SelectContent>
                  </Select>

                  <div className="grid grid-cols-3 gap-3 items-end">
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">Precio unit. (S/)</Label>
                      <Input type="number" step="0.01" min="0" onKeyDown={blockLetterKeys}
                        value={item.unitPrice || ''} onChange={e => updateProductItem(idx, { unitPrice: parseFloat(e.target.value) || 0 })} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs text-muted-foreground">
                        Cantidad ({prod ? prod.unit.toLowerCase() : 'unid.'})
                      </Label>
                      <Input type="number" step="1" min="1" onKeyDown={blockLetterKeys}
                        value={item.inputValue || ''} onChange={e => updateProductItem(idx, { inputValue: parseInt(e.target.value) || 0 })} />
                    </div>
                    <div className="text-right pb-1">
                      <p className="text-xs text-muted-foreground">Subtotal</p>
                      <p className="font-semibold text-sm text-green-700">S/ {subtotal.toFixed(2)}</p>
                    </div>
                  </div>

                  <Button type="button" variant="ghost" size="sm" className="text-red-500 h-7 px-2" onClick={() => removeProductItem(idx)}>
                    <Trash2 className="h-3.5 w-3.5 mr-1" /> Eliminar
                  </Button>
                </div>
              )
            })}

            <Button type="button" variant="outline" size="sm" onClick={addProductItem}>
              <Plus className="h-4 w-4 mr-1" /> Agregar producto
            </Button>
          </div>

          {/* Total */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 flex items-center justify-between">
            <span className="text-sm text-blue-600 font-medium">Total a cobrar</span>
            <span className="text-2xl font-bold text-blue-800">S/ {total.toFixed(2)}</span>
          </div>

          <Separator />

          {/* Tipo de pago */}
          <div className="space-y-2">
            <Label className="text-sm font-semibold">Tipo de pago</Label>
            <Select value={paymentType} onValueChange={v => setPaymentType(v as PaymentType)}>
              <SelectTrigger>
                <SelectValue>
                  {(v: string | null) => PAYMENT_TYPES.find(p => p.value === v)?.label ?? 'Pago completo'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_TYPES.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Forma de cobro */}
          {paymentType === 'COMPLETO' && (
            <div className="space-y-2">
              <Label className="text-sm">Forma de cobro</Label>
              <div className="flex flex-wrap gap-2">
                {CASH_METHODS.map(m => (
                  <button key={m.value} type="button" onClick={() => setCashMethod(m.value)}
                    className={cn(
                      'px-3 py-1.5 rounded-md border text-sm transition-colors',
                      cashMethod === m.value
                        ? 'border-green-500 bg-green-100 text-green-800 font-medium'
                        : 'border-border hover:bg-muted/50'
                    )}>
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Datos del cliente */}
          {needsClient && (
            <div className="space-y-3 border rounded-lg p-4 bg-muted/20">
              <div>
                <Label className="text-sm font-semibold">Datos del cliente</Label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Si ya existe por DNI se vinculará automáticamente, si no se creará nuevo
                </p>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Nombre completo *</Label>
                <Input {...register('clientData.name')} placeholder="Nombre completo" autoComplete="off" />
                {errors.clientData?.name && <p className="text-xs text-red-500">{errors.clientData.name.message}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">DNI</Label>
                  <Input {...register('clientData.dni')} placeholder="12345678" maxLength={8} autoComplete="off" />
                  {errors.clientData?.dni && <p className="text-xs text-red-500">{errors.clientData.dni.message}</p>}
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Celular</Label>
                  <Input {...register('clientData.phone')} placeholder="999 000 000" maxLength={9} autoComplete="off" />
                </div>
              </div>
            </div>
          )}

          {/* Con adelanto */}
          {isDebt && (
            <div className="space-y-3 border rounded-lg p-4 bg-yellow-50 border-yellow-200">
              <Label className="text-yellow-800 font-semibold text-sm">Pago inicial (adelanto)</Label>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Monto que paga ahora (S/)</Label>
                  <Input type="number" step="0.01" min="0" max={total} placeholder="0.00" onKeyDown={blockLetterKeys}
                    {...register('advancePayment', { valueAsNumber: true })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Forma de pago</Label>
                  <Controller control={control} name="advancePaymentMethod"
                    render={({ field }) => (
                      <Select value={field.value ?? 'EFECTIVO'} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue>
                            {(v: string | null) => CASH_METHODS.find(m => m.value === v)?.label ?? 'Efectivo'}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {CASH_METHODS.map(m => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    )} />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Fecha prometida del saldo restante</Label>
                <Input type="date" min={new Date().toISOString().split('T')[0]} {...register('promisedPaymentDate')} />
              </div>
              {(advancePayment ?? 0) > 0 && (
                <div className="flex justify-between text-sm bg-white rounded p-2 border border-yellow-200">
                  <span className="text-muted-foreground">Saldo que queda en crédito:</span>
                  <span className="font-bold text-orange-600">S/ {pendingAfterAdvance.toFixed(2)}</span>
                </div>
              )}
            </div>
          )}

          {/* Fiado */}
          {isFiado && (
            <div className="space-y-3 border rounded-lg p-4 bg-orange-50 border-orange-200">
              <Label className="text-orange-800 font-semibold text-sm">Crédito / Fiado — S/ {total.toFixed(2)}</Label>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Fecha prometida de pago</Label>
                  <Input type="date" min={new Date().toISOString().split('T')[0]} {...register('promisedPaymentDate')} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Notas del crédito</Label>
                  <Input {...register('creditNotes')} placeholder="Observaciones..." />
                </div>
              </div>
            </div>
          )}

          {/* Orden de compra */}
          {isOrder && (
            <div className="space-y-3 border rounded-lg p-4 bg-blue-50 border-blue-200">
              <Label className="text-blue-800 font-semibold text-sm">Datos de la Orden de Compra</Label>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Institución *</Label>
                  <Input {...register('institutionName')} placeholder="Nombre de la institución" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">N° de Orden *</Label>
                  <Input {...register('orderNumber')} placeholder="OC-001" />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">RUC</Label>
                  <Input {...register('ruc')} placeholder="20XXXXXXXXX" maxLength={11} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Fecha estimada de pago</Label>
                  <Input type="date" min={new Date().toISOString().split('T')[0]} {...register('promisedPaymentDate')} />
                </div>
              </div>
            </div>
          )}

          {/* Observación */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Observación</Label>
            <Input {...register('observation')} placeholder="Notas adicionales..." />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={loading || total <= 0}>
              {loading
                ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Registrando...</>
                : `Registrar — S/ ${total.toFixed(2)}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
