'use client'

import { useEffect, useState, useRef } from 'react'
import { format } from 'date-fns'
import { Banknote, Plus, Trash2, RefreshCw, Loader2, Pencil } from 'lucide-react'
import { toast } from 'sonner'
import { useSession } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

type DepositMethod = 'YAPE' | 'BCP' | 'BBVA' | 'BANCO_NACION' | 'OTROS'

const DEPOSIT_LABELS: Record<DepositMethod, string> = {
  YAPE: 'Yape',
  BCP: 'BCP',
  BBVA: 'BBVA',
  BANCO_NACION: 'Banco de la Nación',
  OTROS: 'Otros',
}

interface CashWithdrawal {
  id: string
  amount: number
  depositMethod: DepositMethod
  notes: string | null
  date: string
  createdBy: { name: string }
}

const fmt = (n: number) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(n)

function todayStr() { return new Date().toISOString().split('T')[0] }

function nowDatetimeLocal() {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60000
  return new Date(now.getTime() - offset).toISOString().slice(0, 16)
}

function blockLetterKeys(e: React.KeyboardEvent<HTMLInputElement>) {
  if (['e', 'E', '+', '-'].includes(e.key)) e.preventDefault()
}

export default function RetirosPage() {
  const { data: session } = useSession()
  const isAdmin = session?.user?.role === 'ADMIN'

  const [items, setItems] = useState<CashWithdrawal[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [date, setDate] = useState(todayStr())
  const [showForm, setShowForm] = useState(false)
  const [editTarget, setEditTarget] = useState<CashWithdrawal | null>(null)

  const fetchItems = async () => {
    setLoading(true)
    const res = await fetch(`/api/cash-withdrawals?date=${date}`)
    if (res.ok) {
      const data = await res.json()
      setItems(data.items ?? [])
      setTotal(data.total ?? 0)
    }
    setLoading(false)
  }

  useEffect(() => { fetchItems() }, [date])

  const handleDelete = async (id: string) => {
    if (!confirm('¿Eliminar este retiro?')) return
    const res = await fetch(`/api/cash-withdrawals/${id}`, { method: 'DELETE' })
    if (res.ok) { fetchItems(); toast.success('Retiro eliminado') }
    else { const e = await res.json(); toast.error(e.error ?? 'Error al eliminar') }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Banknote className="h-6 w-6 text-violet-600" />
          <div>
            <h1 className="text-2xl font-bold">Retiros en Efectivo</h1>
            <p className="text-muted-foreground text-sm">Depósitos recibidos entregados en efectivo</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={fetchItems}><RefreshCw className="h-4 w-4" /></Button>
          <Button onClick={() => setShowForm(true)}>
            <Plus className="mr-2 h-4 w-4" />Nuevo Retiro
          </Button>
        </div>
      </div>

      {/* Selector de fecha */}
      <div className="flex items-center gap-3">
        <Label className="text-sm text-muted-foreground shrink-0">Fecha</Label>
        <Input type="date" value={date} onChange={e => setDate(e.target.value)} className="w-40" />
      </div>

      {/* Resumen */}
      <div className="grid grid-cols-2 gap-4">
        <Card className="border-violet-200 bg-violet-50">
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-violet-700 font-medium">Total retirado</p>
            <p className="text-xl font-bold text-violet-900">{fmt(total)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <p className="text-xs text-muted-foreground">Retiros del día</p>
            <p className="text-xl font-bold">{items.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Tabla */}
      <Card>
        <CardContent className="pt-4">
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>
          ) : items.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground text-sm">Sin retiros registrados para esta fecha</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-muted-foreground text-left">
                    <th className="py-2 pr-3 font-medium w-8">#</th>
                    <th className="py-2 pr-4 font-medium">Hora</th>
                    <th className="py-2 pr-4 font-medium">Método depósito</th>
                    <th className="py-2 pr-4 font-medium text-right">Monto</th>
                    <th className="py-2 pr-4 font-medium">Notas</th>
                    <th className="py-2 pr-4 font-medium">Registrado por</th>
                    <th className="py-2 font-medium">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, i) => (
                    <tr key={item.id} className="border-b last:border-0 hover:bg-muted/30">
                      <td className="py-3 pr-3 text-muted-foreground text-xs">{i + 1}</td>
                      <td className="py-3 pr-4 text-muted-foreground">
                        {format(new Date(item.date), 'HH:mm')}
                      </td>
                      <td className="py-3 pr-4 font-medium">
                        {DEPOSIT_LABELS[item.depositMethod] ?? item.depositMethod}
                      </td>
                      <td className="py-3 pr-4 text-right font-bold text-violet-700">
                        {fmt(parseFloat(String(item.amount)))}
                      </td>
                      <td className="py-3 pr-4 text-muted-foreground text-xs">
                        {item.notes ?? '—'}
                      </td>
                      <td className="py-3 pr-4 text-xs text-muted-foreground">
                        {item.createdBy.name}
                      </td>
                      <td className="py-3">
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" className="h-7 text-muted-foreground hover:text-foreground"
                            onClick={() => setEditTarget(item)}>
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          {isAdmin && (
                            <Button variant="ghost" size="sm" className="h-7 text-red-600 hover:text-red-700 hover:bg-red-50"
                              onClick={() => handleDelete(item.id)}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t font-semibold">
                    <td colSpan={3} className="py-2 text-sm">Total del día</td>
                    <td className="py-2 pr-4 text-right text-violet-700">{fmt(total)}</td>
                    <td colSpan={3} />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {showForm && (
        <WithdrawalFormDialog
          onClose={() => setShowForm(false)}
          onSuccess={() => { setShowForm(false); fetchItems(); toast.success('Retiro registrado') }}
        />
      )}

      {editTarget && (
        <WithdrawalFormDialog
          item={editTarget}
          onClose={() => setEditTarget(null)}
          onSuccess={() => { setEditTarget(null); fetchItems(); toast.success('Retiro actualizado') }}
        />
      )}
    </div>
  )
}

function WithdrawalFormDialog({
  item,
  onClose,
  onSuccess,
}: {
  item?: CashWithdrawal
  onClose: () => void
  onSuccess: () => void
}) {
  const isEdit = !!item
  const submittingRef = useRef(false)
  const [loading, setLoading] = useState(false)
  const [amount, setAmount] = useState(item ? parseFloat(String(item.amount)).toFixed(2) : '')
  const [depositMethod, setDepositMethod] = useState<DepositMethod>(item?.depositMethod ?? 'YAPE')
  const [notes, setNotes] = useState(item?.notes ?? '')
  const [date, setDate] = useState(
    item ? new Date(item.date).toISOString().slice(0, 16) : nowDatetimeLocal()
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submittingRef.current) return
    const amountNum = parseFloat(amount)
    if (isNaN(amountNum) || amountNum <= 0) { toast.error('Ingresa un monto válido'); return }

    submittingRef.current = true
    setLoading(true)
    try {
      const url = isEdit ? `/api/cash-withdrawals/${item!.id}` : '/api/cash-withdrawals'
      const method = isEdit ? 'PATCH' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: amountNum, depositMethod, notes: notes || null, date }),
      })
      if (res.ok) {
        onSuccess()
      } else {
        const err = await res.json()
        toast.error(err.error ?? 'Error al guardar')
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
          <DialogTitle>{isEdit ? 'Editar Retiro' : 'Nuevo Retiro en Efectivo'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Fecha y hora</Label>
            <Input type="datetime-local" value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Método de depósito recibido</Label>
            <Select value={depositMethod} onValueChange={v => setDepositMethod(v as DepositMethod)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.entries(DEPOSIT_LABELS) as [DepositMethod, string][]).map(([v, l]) => (
                  <SelectItem key={v} value={v}>{l}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Monto (S/) *</Label>
            <Input
              type="number" step="0.01" min="0.01" placeholder="0.00"
              value={amount} onChange={e => setAmount(e.target.value)}
              onKeyDown={blockLetterKeys}
              autoFocus={!isEdit}
            />
          </div>
          <div className="space-y-2">
            <Label>Notas</Label>
            <Input value={notes} onChange={e => setNotes(e.target.value)} placeholder="Nombre del cliente, observación..." />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={loading} className="bg-violet-600 hover:bg-violet-700">
              {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />{isEdit ? 'Guardando...' : 'Registrando...'}</> : isEdit ? 'Guardar cambios' : 'Registrar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
