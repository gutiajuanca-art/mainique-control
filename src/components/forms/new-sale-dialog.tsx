'use client'

import { useEffect, useState, useRef } from 'react'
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

function nowDatetimeLocal() {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60000
  return new Date(now.getTime() - offset).toISOString().slice(0, 16)
}

function minDatetimeLocal() {
  const d = new Date()
  d.setDate(d.getDate() - 5)
  const offset = d.getTimezoneOffset() * 60000
  return new Date(d.getTime() - offset).toISOString().slice(0, 16)
}

const EMPTY_FUEL_ITEM = (): FuelItem => ({ fuelCat: '', inputMode: 'gallons', inputValue: 1, unitPrice: 0 })

export function NewSaleDialog({ open, onClose, onSuccess }: Props) {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(false)
  const submittingRef = useRef(false)
  const [paymentType, setPaymentType] = useState<PaymentType>('COMPLETO')
  const [cashMethod, setCashMethod] = useState<CashMethod>('EFECTIVO')
  const [discount, setDiscount] = useState(0)
  const [registerClientOnComplete, setRegisterClientOnComplete] = useState(false)
  const [clientPersonType, setClientPersonType] = useState<'persona' | 'entidad'>('persona')

  const [fuelItems, setFuelItems] = useState<FuelItem[]>([EMPTY_FUEL_ITEM()])
  const [productItems, setProductItems] = useState<ProductItem[]>([])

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
        setProducts(data.map(p => ({ ...p, price: parseFloat(String(p.price)) })))
      })
      .catch(() => {})
  }, [open])

  useEffect(() => {
    if (!open) {
      setFuelItems([EMPTY_FUEL_ITEM()])
      setProductItems([])
      setPaymentType('COMPLETO')
      setCashMethod('EFECTIVO')
      setDiscount(0)
      setRegisterClientOnComplete(false)
      setClientPersonType('persona')
    }
  }, [open])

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
      return { ...item, inputMode: newMode, inputValue: newMode === 'gallons' ? 1 : 0 }
    }))
  }

  const addProductItem = () => setProductItems(prev => [...prev, { productId: '', inputValue: 1, unitPrice: 0 }])
  const removeProductItem = (idx: number) => setProductItems(prev => prev.filter((_, i) => i !== idx))
  const updateProductItem = (idx: number, patch: Partial<ProductItem>) =>
    setProductItems(prev => prev.map((item, i) => i === idx ? { ...item, ...patch } : item))

  // Totales
  const fuelTotal = fuelItems.reduce((sum, e) => {
    if (!e.fuelCat || !e.inputValue) return sum
    return sum + (e.inputMode === 'gallons' ? e.inputValue * e.unitPrice : e.inputValue)
  }, 0)

  const productTotal = productItems.reduce((sum, item) => {
    if (!item.productId || !item.inputValue) return sum
    return sum + item.inputValue * item.unitPrice
  }, 0)

  const subtotal = fuelTotal + productTotal
  const total = Math.max(0, subtotal - discount)
  const pendingAfterAdvance = Math.max(0, total - (advancePayment || 0))

  const needsClient = paymentType === 'ORDEN_COMPRA'
    ? false
    : paymentType !== 'COMPLETO' || registerClientOnComplete
  const isDebt = paymentType === 'CON_DEUDA'
  const isFiado = paymentType === 'CREDITO'
  const isOrder = paymentType === 'ORDEN_COMPRA'

  const onSubmit = async (formData: CreateSaleInput) => {
    if (submittingRef.current) return
    if (needsClient) {
      if (!formData.clientData?.name?.trim()) {
        toast.error('El nombre del cliente es obligatorio')
        return
      }
      if (clientPersonType === 'persona' && !formData.clientData?.dni?.trim()) {
        toast.error('El DNI es obligatorio')
        return
      }
      if (clientPersonType === 'entidad' && !formData.clientData?.ruc?.trim()) {
        toast.error('El RUC es obligatorio')
        return
      }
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

    submittingRef.current = true
    setLoading(true)
    try {
      const res = await fetch('/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          items,
          paymentMethod,
          discount,
          clientId: undefined,
          clientData: needsClient ? { ...formData.clientData, clientType: clientPersonType } : undefined,
          advancePayment: isDebt ? (formData.advancePayment ?? 0) : 0,
          advancePaymentMethod: isDebt ? (formData.advancePaymentMethod ?? 'EFECTIVO') : undefined,
        }),
      })
      if (!res.ok) {
        const err = await res.json()
        toast.error(err.error ?? 'Error al registrar la venta')
        return
      }
      const result = await res.json()
      if (result.lowStockProducts?.length > 0) {
        for (const p of result.lowStockProducts) {
          toast.warning(
            `Stock bajo: ${p.name} — quedan ${p.stockQty} ${p.unit.toLowerCase()}s`,
            { duration: 6000 }
          )
        }
      }
      onSuccess()
    } finally {
      submittingRef.current = false
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="w-[95vw] sm:max-w-2xl max-h-[90vh] overflow-y-auto">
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
            <Input type="datetime-local" min={minDatetimeLocal()} max={nowDatetimeLocal()} {...register('date')} />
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
              const subtotalItem = selected
                ? (item.inputMode === 'gallons' ? item.inputValue * item.unitPrice : item.inputValue)
                : 0
              const gallonsEquiv = selected && item.inputMode === 'soles' && item.unitPrice > 0
                ? item.inputValue / item.unitPrice
                : null

              const usedCats = fuelItems.filter((_, i) => i !== idx).map(f => f.fuelCat)

              return (
                <div key={idx} className={cn(
                  'border rounded-lg p-3 space-y-3 transition-colors',
                  selected ? 'border-blue-300 bg-blue-50/50' : 'border-border'
                )}>
                  <div className="flex items-center gap-2">
                    <Select value={item.fuelCat || ''} onValueChange={v => { if (v) selectFuelCat(idx, v) }}>
                      <SelectTrigger className="flex-1">
                        <SelectValue placeholder="Seleccionar combustible...">
                          {item.fuelCat
                            ? `${FUEL_CAT_LABELS[item.fuelCat] ?? item.fuelCat}${fuelProductMap[item.fuelCat] ? ` — S/ ${fuelProductMap[item.fuelCat].price.toFixed(2)}/gal` : ''}`
                            : undefined}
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
                    {item.fuelCat && (
                      <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground hover:text-foreground shrink-0"
                        title="Cancelar selección"
                        onClick={() => updateFuelItem(idx, { fuelCat: '', inputValue: 0, unitPrice: 0 })}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                    {!item.fuelCat && fuelItems.length > 1 && (
                      <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-red-400 hover:text-red-600 hover:bg-red-50 shrink-0"
                        onClick={() => setFuelItems(prev => prev.filter((_, i) => i !== idx))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>

                  {selected && (
                    <div className="space-y-3">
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
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="soles">Por monto (S/)</SelectItem>
                              <SelectItem value="gallons">Por galones</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      <div className="flex items-end gap-3">
                        <div className="flex-1 space-y-1">
                          <Label className="text-xs text-muted-foreground">
                            {item.inputMode === 'gallons' ? 'Galones' : 'Monto (S/)'}
                          </Label>
                          <Input
                            type="number"
                            step={item.inputMode === 'gallons' ? '0.001' : '0.01'}
                            min="0"
                            onKeyDown={blockLetterKeys}
                            value={item.inputValue === 0 && item.inputMode === 'soles' ? 0 : (item.inputValue || '')}
                            onChange={e => updateFuelItem(idx, { inputValue: parseFloat(e.target.value) || 0 })}
                          />
                        </div>
                        <div className="text-right pb-1 min-w-[120px]">
                          <p className="text-xs text-muted-foreground">Subtotal</p>
                          <p className="font-semibold text-sm text-blue-700">S/ {subtotalItem.toFixed(2)}</p>
                          {/* En modo soles: mostrar galones equivalentes grande y visible */}
                          {gallonsEquiv !== null && item.inputValue > 0 && (
                            <p className="text-base font-bold text-orange-600 mt-0.5">
                              {gallonsEquiv.toFixed(2)} gal
                            </p>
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
              const subtotalItem = (item.inputValue || 0) * (item.unitPrice || 0)

              return (
                <div key={idx} className="border rounded-lg p-3 space-y-3">
                  <Select value={item.productId} onValueChange={v => {
                    if (!v) return
                    const p = nonFuelProducts.find(x => x.id === v)
                    updateProductItem(idx, { productId: v, unitPrice: p?.price ?? 0 })
                  }}>
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Seleccionar producto...">
                        {item.productId ? nonFuelProducts.find(p => p.id === item.productId)?.name : undefined}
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
                      <p className="font-semibold text-sm text-green-700">S/ {subtotalItem.toFixed(2)}</p>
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

          {/* Descuento */}
          <div className="flex items-end gap-3">
            <div className="space-y-1 flex-1">
              <Label className="text-xs text-muted-foreground">Descuento (S/)</Label>
              <Input
                type="number" step="0.01" min="0"
                onKeyDown={blockLetterKeys}
                value={discount || ''}
                placeholder="0.00"
                onChange={e => setDiscount(parseFloat(e.target.value) || 0)}
              />
            </div>
            {discount > 0 && (
              <div className="text-right pb-1 min-w-[110px]">
                <p className="text-xs text-muted-foreground">Subtotal sin desc.</p>
                <p className="text-sm text-muted-foreground line-through">S/ {subtotal.toFixed(2)}</p>
              </div>
            )}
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
            <Select value={paymentType} onValueChange={v => { setPaymentType(v as PaymentType); setRegisterClientOnComplete(false) }}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_TYPES.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Forma de cobro + opción registrar cliente */}
          {paymentType === 'COMPLETO' && (
            <>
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
              {/* Checkbox registrar cliente */}
              <label className="flex items-center gap-2 cursor-pointer select-none w-fit">
                <input
                  type="checkbox"
                  checked={registerClientOnComplete}
                  onChange={e => setRegisterClientOnComplete(e.target.checked)}
                  className="h-4 w-4 rounded border-border"
                />
                <span className="text-sm text-muted-foreground">Registrar cliente</span>
              </label>
            </>
          )}

          {/* Datos del cliente */}
          {needsClient && (
            <div className="space-y-3 border rounded-lg p-4 bg-muted/20">
              <div>
                <Label className="text-sm font-semibold">Datos del cliente</Label>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Si ya existe por {clientPersonType === 'persona' ? 'DNI' : 'RUC'} se vinculará automáticamente
                </p>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Tipo de persona</Label>
                <Select value={clientPersonType} onValueChange={v => setClientPersonType(v as 'persona' | 'entidad')}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="persona">Persona natural</SelectItem>
                    <SelectItem value="entidad">Entidad / Empresa</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">{clientPersonType === 'entidad' ? 'Razón social' : 'Nombre completo'} *</Label>
                <Input {...register('clientData.name')} placeholder={clientPersonType === 'entidad' ? 'Razón social' : 'Nombre completo'} autoComplete="off" />
                {errors.clientData?.name && <p className="text-xs text-red-500">{errors.clientData.name.message}</p>}
              </div>
              <div className="grid grid-cols-2 gap-3">
                {clientPersonType === 'persona' ? (
                  <div className="space-y-1">
                    <Label className="text-xs">DNI *</Label>
                    <Input {...register('clientData.dni')} placeholder="12345678" maxLength={8} autoComplete="off" />
                    {errors.clientData?.dni && <p className="text-xs text-red-500">{errors.clientData.dni.message}</p>}
                  </div>
                ) : (
                  <div className="space-y-1">
                    <Label className="text-xs">RUC *</Label>
                    <Input {...register('clientData.ruc')} placeholder="20XXXXXXXXX" maxLength={11} autoComplete="off" />
                    {errors.clientData?.ruc && <p className="text-xs text-red-500">{errors.clientData.ruc.message}</p>}
                  </div>
                )}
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
                          <SelectValue />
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
