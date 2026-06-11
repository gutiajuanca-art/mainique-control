'use client'

import { useEffect, useState, useRef } from 'react'
import { format } from 'date-fns'
import { Plus, Trash2, RefreshCw, Receipt, Pencil, Loader2 } from 'lucide-react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { useSession } from 'next-auth/react'
import { createExpenseSchema } from '@/lib/validations'
import type { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'

type ExpenseInput = z.infer<typeof createExpenseSchema>

interface Expense {
  id: string
  amount: number
  description: string
  date: string
  expenseType: string
  gallons: number | null
  notes: string | null
  createdBy: { name: string }
}

const fmt = (n: number) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(n)

function nowDatetimeLocal() {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60000
  return new Date(now.getTime() - offset).toISOString().slice(0, 16)
}

function todayStr() {
  return new Date().toISOString().split('T')[0]
}

export default function GastosPage() {
  const { data: session } = useSession()
  const isAdmin = session?.user?.role === 'ADMIN'

  const [expenses, setExpenses] = useState<Expense[]>([])
  const [loading, setLoading] = useState(true)
  const [totalDinero, setTotalDinero] = useState(0)
  const [date, setDate] = useState(todayStr())
  const [showForm, setShowForm] = useState(false)
  const [editTarget, setEditTarget] = useState<Expense | null>(null)

  const fetchExpenses = async () => {
    setLoading(true)
    const res = await fetch(`/api/expenses?date=${date}`)
    if (res.ok) {
      const data = await res.json()
      setExpenses(data.expenses ?? [])
      setTotalDinero(data.totalDinero ?? 0)
    }
    setLoading(false)
  }

  useEffect(() => { fetchExpenses() }, [date])

  const handleDelete = async (id: string) => {
    if (!confirm('¿Eliminar este gasto?')) return
    const res = await fetch(`/api/expenses?id=${id}`, { method: 'DELETE' })
    if (res.ok) { fetchExpenses(); toast.success('Gasto eliminado') }
    else toast.error('Error al eliminar')
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Receipt className="h-6 w-6 text-red-600" />
          <div>
            <h1 className="text-2xl font-bold">Gastos del Grifo</h1>
            <p className="text-muted-foreground text-sm">Registro de salidas de dinero y galones</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={fetchExpenses}><RefreshCw className="h-4 w-4" /></Button>
          <Button onClick={() => setShowForm(true)}><Plus className="mr-2 h-4 w-4" />Nuevo gasto</Button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Label className="text-sm">Fecha:</Label>
        <Input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-44" />
      </div>

      {/* Resumen */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <Card className="border-red-200 bg-red-50">
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-red-600 font-medium">Total gastos en dinero</p>
            <p className="text-xl font-bold text-red-800">{fmt(totalDinero)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground">N° de gastos</p>
            <p className="text-xl font-bold">{expenses.length}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Gastos del {format(new Date(date + 'T00:00'), 'dd/MM/yyyy')}</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : expenses.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground text-sm">Sin gastos registrados para este día</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground text-left">
                  <th className="py-2 pr-3 font-medium w-8">#</th>
                  <th className="py-2 pr-4 font-medium">Hora</th>
                  <th className="py-2 pr-4 font-medium">Motivo</th>
                  <th className="py-2 pr-4 font-medium">Tipo</th>
                  <th className="py-2 pr-4 font-medium text-right">Monto</th>
                  <th className="py-2 pr-4 font-medium">Registrado por</th>
                  <th className="py-2 font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {expenses.map((expense, i) => (
                  <tr key={expense.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="py-2 pr-3 text-muted-foreground text-xs">{i + 1}</td>
                    <td className="py-2 pr-4 text-muted-foreground">
                      {format(new Date(expense.date), 'HH:mm')}
                    </td>
                    <td className="py-2 pr-4">
                      <div className="font-medium">{expense.description}</div>
                      {expense.notes && <div className="text-xs text-muted-foreground">{expense.notes}</div>}
                    </td>
                    <td className="py-2 pr-4">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        expense.expenseType === 'DINERO'
                          ? 'bg-red-100 text-red-700'
                          : 'bg-orange-100 text-orange-700'
                      }`}>
                        {expense.expenseType === 'DINERO' ? 'Dinero' : 'Galones'}
                      </span>
                    </td>
                    <td className="py-2 pr-4 text-right font-semibold">
                      {expense.expenseType === 'DINERO'
                        ? fmt(expense.amount)
                        : `${expense.gallons?.toFixed(2) ?? '—'} gal`}
                    </td>
                    <td className="py-2 pr-4 text-muted-foreground text-xs">{expense.createdBy.name}</td>
                    <td className="py-2">
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" className="h-7 text-muted-foreground hover:text-foreground"
                          onClick={() => setEditTarget(expense)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        {isAdmin && (
                          <Button variant="ghost" size="sm" className="h-7 text-red-600 hover:text-red-700 hover:bg-red-50"
                            onClick={() => handleDelete(expense.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {showForm && (
        <NewExpenseDialog
          onClose={() => setShowForm(false)}
          onSuccess={() => { setShowForm(false); fetchExpenses(); toast.success('Gasto registrado') }}
        />
      )}

      {editTarget && (
        <EditExpenseDialog
          expense={editTarget}
          onClose={() => setEditTarget(null)}
          onSuccess={() => { setEditTarget(null); fetchExpenses(); toast.success('Gasto actualizado') }}
        />
      )}
    </div>
  )
}

interface FuelProduct { id: string; name: string; fuelCategory: string | null }

function NewExpenseDialog({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [loading, setLoading] = useState(false)
  const submittingRef = useRef(false)
  const [fuelProducts, setFuelProducts] = useState<FuelProduct[]>([])
  const { register, control, handleSubmit, watch, formState: { errors } } = useForm<ExpenseInput>({
    resolver: zodResolver(createExpenseSchema),
    defaultValues: { expenseType: 'DINERO', date: nowDatetimeLocal() },
  })

  const expenseType = watch('expenseType') ?? 'DINERO'

  useEffect(() => {
    fetch('/api/fuel-stock')
      .then(r => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() })
      .then(data => {
        setFuelProducts((data.products ?? []).map((p: { id: string; name: string; fuelCategory?: string | null }) => ({
          id: p.id,
          name: p.name,
          fuelCategory: p.fuelCategory ?? null,
        })))
      })
      .catch(() => {})
  }, [])

  const onSubmit = async (data: ExpenseInput) => {
    if (submittingRef.current) return
    submittingRef.current = true
    setLoading(true)
    try {
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (res.ok) onSuccess()
      else { const e = await res.json(); toast.error(e.error ?? 'Error') }
    } finally {
      submittingRef.current = false
      setLoading(false)
    }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Registrar Gasto</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">

          <div className="space-y-2">
            <Label>Tipo de gasto *</Label>
            <Controller control={control} name="expenseType"
              render={({ field }) => (
                <Select value={field.value ?? 'DINERO'} onValueChange={field.onChange}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="DINERO">Dinero en efectivo</SelectItem>
                    <SelectItem value="GALONES">Galones (descuenta tanque)</SelectItem>
                  </SelectContent>
                </Select>
              )} />
          </div>

          {expenseType === 'GALONES' && (
            <div className="space-y-2">
              <Label>Tanque afectado *</Label>
              <Controller control={control} name="productId"
                render={({ field }) => (
                  <Select value={field.value ?? ''} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Seleccionar tanque...">
                        {field.value ? fuelProducts.find(p => p.id === field.value)?.name : undefined}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {fuelProducts.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                )} />
            </div>
          )}

          <div className="space-y-2">
            <Label>Motivo / Descripción *</Label>
            <Input {...register('description')} placeholder="Ej: Pérdida por derrame, uso interno..." />
            {errors.description && <p className="text-xs text-red-500">{errors.description.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            {expenseType === 'DINERO' ? (
              <div className="space-y-2 col-span-2">
                <Label>Monto (S/) *</Label>
                <Input type="number" step="0.01" min="0.01" placeholder="0.00"
                  onKeyDown={(e) => ['e','E','+','-'].includes(e.key) && e.preventDefault()}
                  {...register('amount', { valueAsNumber: true })} />
                {errors.amount && <p className="text-xs text-red-500">{errors.amount.message}</p>}
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label>Galones *</Label>
                  <Input type="number" step="0.001" min="0.001" placeholder="0.000"
                    onKeyDown={(e) => ['e','E','+','-'].includes(e.key) && e.preventDefault()}
                    {...register('gallons', { valueAsNumber: true })} />
                </div>
                <div className="space-y-2">
                  <Label>Valor referencial (S/)</Label>
                  <Input type="number" step="0.01" min="0.01" placeholder="0.00"
                    onKeyDown={(e) => ['e','E','+','-'].includes(e.key) && e.preventDefault()}
                    {...register('amount', { valueAsNumber: true })} />
                  {errors.amount && <p className="text-xs text-red-500">{errors.amount.message}</p>}
                </div>
              </>
            )}
          </div>

          <div className="space-y-2">
            <Label>Fecha y hora *</Label>
            <Input type="datetime-local" {...register('date')} />
          </div>

          <div className="space-y-2">
            <Label>Notas adicionales</Label>
            <Input {...register('notes')} placeholder="Observaciones..." />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={loading}>
              {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Guardando...</> : 'Registrar gasto'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EditExpenseDialog({ expense, onClose, onSuccess }: { expense: Expense; onClose: () => void; onSuccess: () => void }) {
  const [loading, setLoading] = useState(false)
  const submittingRef = useRef(false)

  function toDatetimeLocal(iso: string) {
    const d = new Date(iso)
    const offset = d.getTimezoneOffset() * 60000
    return new Date(d.getTime() - offset).toISOString().slice(0, 16)
  }

  const [description, setDescription] = useState(expense.description)
  const [amount, setAmount] = useState(expense.expenseType === 'DINERO' ? String(parseFloat(String(expense.amount)).toFixed(2)) : '')
  const [date, setDate] = useState(toDatetimeLocal(expense.date))
  const [notes, setNotes] = useState(expense.notes ?? '')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submittingRef.current) return
    if (!description.trim()) { toast.error('Ingresa el motivo'); return }

    submittingRef.current = true
    setLoading(true)
    try {
      const body: Record<string, unknown> = { description: description.trim(), date, notes: notes || null }
      if (expense.expenseType === 'DINERO') {
        const amountNum = parseFloat(amount)
        if (isNaN(amountNum) || amountNum <= 0) { toast.error('Ingresa un monto válido'); return }
        body.amount = amountNum
      }
      const res = await fetch(`/api/expenses/${expense.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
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
        <DialogHeader><DialogTitle>Editar Gasto</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Motivo / Descripción *</Label>
            <Input value={description} onChange={e => setDescription(e.target.value)} />
          </div>
          {expense.expenseType === 'DINERO' && (
            <div className="space-y-2">
              <Label>Monto (S/) *</Label>
              <Input type="number" step="0.01" min="0.01" value={amount} onChange={e => setAmount(e.target.value)}
                onKeyDown={(e) => ['e','E','+','-'].includes(e.key) && e.preventDefault()} />
            </div>
          )}
          <div className="space-y-2">
            <Label>Fecha y hora</Label>
            <Input type="datetime-local" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Notas</Label>
            <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Observaciones..." />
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
