'use client'

import { useEffect, useState, useRef } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { FileText, TrendingDown, TrendingUp, Loader2, Printer, Trash2, User, DollarSign, Pencil } from 'lucide-react'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { RegisterPaymentDialog } from './register-payment-dialog'

const fmt = (n: number) =>
  new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(n)

interface Credit {
  id: string
  clientId: string
  client: { id: string; name: string; phone: string | null }
  originalAmount: number
  paidAmount: number
  pendingAmount: number
  status: 'PENDIENTE' | 'PARCIAL' | 'PAGADO' | 'VENCIDO' | 'MOROSO'
  creditDate: string
  promisedPaymentDate: string | null
  payments: Array<{ id: string; amount: number; paymentDate: string; paymentMethod: string }>
}

interface Movement {
  date: string
  description: string
  debit: number
  credit: number
  balance: number
  type: 'credit' | 'payment'
  referenceId: string
  createdBy: string
  paymentId: string | null
  creditId: string | null
}

interface Statement {
  movements: Movement[]
  alternativeNames: string[]
  totalDebt: number
  totalPaid: number
  totalPending: number
  overdueCredits: number
  delinquentCredits: number
}

interface ClientCredits {
  credits: Credit[]
  total: number
}

interface Props {
  credit: Credit
  onClose: () => void
}

export function CreditDetailDialog({ credit, onClose }: Props) {
  const [statement, setStatement] = useState<Statement | null>(null)
  const [allCredits, setAllCredits] = useState<Credit[]>([])
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [payingCredit, setPayingCredit] = useState<Credit | null>(null)
  const [editingCredit, setEditingCredit] = useState<Credit | null>(null)
  const printRef = useRef<HTMLDivElement>(null)

  const load = async () => {
    setLoading(true)
    try {
      const [stmtRes, credRes] = await Promise.all([
        fetch(`/api/clients/${credit.clientId}/statement`),
        fetch(`/api/credits?clientId=${credit.clientId}&pageSize=100`),
      ])
      const stmtData = await stmtRes.json()
      const credData: ClientCredits = await credRes.json()
      setStatement(stmtData)
      setAllCredits(credData.credits ?? [])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [credit.clientId])

  const handleDeletePayment = async (paymentId: string) => {
    if (!confirm('¿Eliminar este pago? Esta acción no se puede deshacer.')) return
    setDeletingId(paymentId)
    try {
      const res = await fetch(`/api/credits/payments/${paymentId}`, { method: 'DELETE' })
      if (!res.ok) {
        const err = await res.json()
        toast.error(err.error ?? 'Error al eliminar')
        return
      }
      toast.success('Pago eliminado')
      await load()
    } finally {
      setDeletingId(null)
    }
  }

  const handleDeleteCredit = async (creditId: string) => {
    if (!confirm('¿Eliminar este crédito? Solo se puede eliminar si no tiene pagos registrados. Esta acción no se puede deshacer.')) return
    setDeletingId(creditId)
    try {
      const res = await fetch(`/api/credits/${creditId}`, { method: 'DELETE' })
      if (!res.ok) {
        const err = await res.json()
        toast.error(err.error ?? 'Error al eliminar')
        return
      }
      toast.success('Crédito eliminado')
      await load()
    } finally {
      setDeletingId(null)
    }
  }

  const handlePrint = () => {
    const content = printRef.current
    if (!content) return
    const printWindow = window.open('', '_blank', 'width=800,height=600')
    if (!printWindow) return
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Historial — ${credit.client.name}</title>
          <style>
            body { font-family: Arial, sans-serif; font-size: 12px; color: #111; padding: 24px; }
            h1 { font-size: 18px; margin-bottom: 4px; }
            .sub { color: #666; font-size: 12px; margin-bottom: 16px; }
            .grid { display: grid; grid-template-columns: repeat(3,1fr); gap: 12px; margin-bottom: 20px; }
            .box { border: 1px solid #ddd; border-radius: 6px; padding: 10px; text-align: center; }
            .box .label { font-size: 10px; color: #666; margin-bottom: 4px; }
            .box .value { font-size: 16px; font-weight: bold; }
            .red { color: #c00; } .green { color: #060; } .orange { color: #c60; }
            h2 { font-size: 13px; border-bottom: 1px solid #ddd; padding-bottom: 4px; margin: 16px 0 8px; text-transform: uppercase; color: #555; }
            table { width: 100%; border-collapse: collapse; font-size: 11px; }
            th { background: #f5f5f5; padding: 5px 8px; text-align: left; border: 1px solid #ddd; }
            td { padding: 5px 8px; border: 1px solid #ddd; }
            .text-right { text-align: right; }
            .names { background:#fef9e7; border:1px solid #f0d060; border-radius:4px; padding:8px; margin-bottom:12px; font-size:11px; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>${content.innerHTML}</body>
      </html>
    `)
    printWindow.document.close()
    printWindow.focus()
    setTimeout(() => { printWindow.print(); printWindow.close() }, 300)
  }

  const otherNames = (statement?.alternativeNames ?? []).filter(n => n !== credit.client.name)

  return (
    <>
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="w-[95vw] sm:max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-blue-600" />
            Historial — {credit.client.name}
          </DialogTitle>
          {credit.client.phone && (
            <p className="text-sm text-muted-foreground">{credit.client.phone}</p>
          )}
          {otherNames.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap mt-1">
              <User className="h-3.5 w-3.5 text-amber-600" />
              <span className="text-xs text-amber-700">También registrado como:</span>
              {otherNames.map(n => (
                <Badge key={n} variant="outline" className="text-xs border-amber-300 text-amber-800 bg-amber-50">{n}</Badge>
              ))}
            </div>
          )}
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : statement ? (
          <div ref={printRef} className="space-y-6">
            {/* Header para impresión */}
            <div className="hidden print-header">
              <h1>Historial de créditos — {credit.client.name}</h1>
              <p className="sub">
                {credit.client.phone && `Tel: ${credit.client.phone} · `}
                Generado: {format(new Date(), 'dd/MM/yyyy HH:mm', { locale: es })}
              </p>
              {otherNames.length > 0 && (
                <div className="names">También registrado como: {otherNames.join(', ')}</div>
              )}
            </div>

            {/* Acciones */}
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={handlePrint} className="gap-1.5">
                <Printer className="h-4 w-4" />
                Imprimir / PDF
              </Button>
            </div>

            {/* Movimientos */}
            <div>
              <h3 className="text-sm font-semibold mb-2 text-muted-foreground uppercase tracking-wide">
                Movimientos ({statement.movements.length})
              </h3>
              <div className="border rounded-lg overflow-x-auto">
                <table className="min-w-full text-xs">
                  <thead className="bg-muted/50">
                    <tr className="border-b">
                      <th className="py-2 px-3 text-left font-medium whitespace-nowrap">Fecha / Hora</th>
                      <th className="py-2 px-3 text-left font-medium whitespace-nowrap">Registrado por</th>
                      <th className="py-2 px-3 text-left font-medium whitespace-nowrap">Descripción</th>
                      <th className="py-2 px-3 text-right font-medium text-red-600 whitespace-nowrap">Cargo</th>
                      <th className="py-2 px-3 text-right font-medium text-green-600 whitespace-nowrap">Abono</th>
                      <th className="py-2 px-3 font-medium whitespace-nowrap w-16"></th>
                      <th className="py-2 px-3 font-medium whitespace-nowrap w-8"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {statement.movements.map((m, i) => {
                      const rowCredit = m.type === 'credit'
                        ? allCredits.find(c => c.id === m.referenceId) ?? null
                        : null
                      const canPay = rowCredit !== null && rowCredit.status !== 'PAGADO'
                      return (
                        <tr key={i} className={`border-b last:border-0 hover:bg-muted/20 ${m.type === 'payment' ? 'bg-green-50/40' : ''}`}>
                          <td className="py-2 px-3 text-muted-foreground whitespace-nowrap">
                            {format(new Date(m.date), 'dd/MM/yy HH:mm', { locale: es })}
                          </td>
                          <td className="py-2 px-3 text-muted-foreground whitespace-nowrap">
                            {m.createdBy}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span className="flex items-center gap-1">
                              {m.type === 'credit'
                                ? <TrendingDown className="h-3 w-3 text-red-500 shrink-0" />
                                : <TrendingUp className="h-3 w-3 text-green-500 shrink-0" />}
                              {m.description}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right text-red-600 font-medium whitespace-nowrap">
                            {m.debit > 0 ? fmt(m.debit) : '—'}
                          </td>
                          <td className="py-2 px-3 text-right text-green-600 font-medium whitespace-nowrap">
                            {m.credit > 0 ? fmt(m.credit) : '—'}
                          </td>
                          <td className="py-2 px-3 w-24">
                            {m.type === 'credit' && rowCredit && (
                              <div className="flex gap-1">
                                {canPay && (
                                  <Button
                                    variant="outline" size="sm"
                                    className="h-6 text-xs text-blue-700 border-blue-300 hover:bg-blue-50 px-2 gap-1"
                                    onClick={() => setPayingCredit(rowCredit)}
                                  >
                                    <DollarSign className="h-3 w-3" />Pagar
                                  </Button>
                                )}
                                <Button
                                  variant="ghost" size="sm"
                                  className="h-6 text-xs text-muted-foreground hover:text-foreground px-1.5"
                                  title="Editar crédito"
                                  onClick={() => setEditingCredit(rowCredit)}
                                >
                                  <Pencil className="h-3 w-3" />
                                </Button>
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-3 w-8">
                            {m.type === 'payment' && m.paymentId && (
                              <Button
                                variant="ghost" size="icon"
                                className="h-6 w-6 text-red-400 hover:text-red-600 hover:bg-red-50"
                                disabled={deletingId === m.paymentId}
                                onClick={() => handleDeletePayment(m.paymentId!)}
                                title="Eliminar pago"
                              >
                                {deletingId === m.paymentId
                                  ? <Loader2 className="h-3 w-3 animate-spin" />
                                  : <Trash2 className="h-3 w-3" />}
                              </Button>
                            )}
                            {m.type === 'credit' && m.creditId && (
                              <Button
                                variant="ghost" size="icon"
                                className="h-6 w-6 text-red-400 hover:text-red-600 hover:bg-red-50"
                                disabled={deletingId === m.creditId}
                                onClick={() => handleDeleteCredit(m.creditId!)}
                                title="Eliminar crédito"
                              >
                                {deletingId === m.creditId
                                  ? <Loader2 className="h-3 w-3 animate-spin" />
                                  : <Trash2 className="h-3 w-3" />}
                              </Button>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                    {statement.movements.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-muted-foreground">Sin movimientos</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Resumen */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-center">
                <p className="text-xs text-red-600 font-medium">Total Deuda</p>
                <p className="text-lg font-bold text-red-700">{fmt(statement.totalDebt)}</p>
              </div>
              <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-center">
                <p className="text-xs text-green-600 font-medium">Total Pagado</p>
                <p className="text-lg font-bold text-green-700">{fmt(statement.totalPaid)}</p>
              </div>
              <div className={`border rounded-lg p-3 text-center ${statement.totalPending > 0 ? 'bg-orange-50 border-orange-200' : 'bg-gray-50 border-gray-200'}`}>
                <p className={`text-xs font-medium ${statement.totalPending > 0 ? 'text-orange-600' : 'text-gray-500'}`}>Saldo Pendiente</p>
                <p className={`text-lg font-bold ${statement.totalPending > 0 ? 'text-orange-700' : 'text-gray-600'}`}>{fmt(statement.totalPending)}</p>
              </div>
            </div>

            {statement.overdueCredits > 0 && (
              <div className="bg-red-50 border border-red-300 rounded-lg px-4 py-2 text-sm text-red-700 font-medium">
                {statement.overdueCredits} crédito(s) vencido(s) · {statement.delinquentCredits} moroso(s)
              </div>
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>

    {payingCredit && (
      <RegisterPaymentDialog
        credit={payingCredit}
        onClose={() => setPayingCredit(null)}
        onSuccess={() => { setPayingCredit(null); load(); toast.success('Pago registrado') }}
      />
    )}

    {editingCredit && (
      <EditCreditDialog
        credit={editingCredit}
        onClose={() => setEditingCredit(null)}
        onSuccess={() => { setEditingCredit(null); load(); toast.success('Crédito actualizado') }}
      />
    )}
  </>
  )
}

function EditCreditDialog({ credit, onClose, onSuccess }: { credit: Credit; onClose: () => void; onSuccess: () => void }) {
  const [loading, setLoading] = useState(false)
  const submittingRef = useRef(false)
  const [promisedDate, setPromisedDate] = useState(
    credit.promisedPaymentDate ? new Date(credit.promisedPaymentDate).toISOString().split('T')[0] : ''
  )
  const [notes, setNotes] = useState('')
  const [status, setStatus] = useState(credit.status)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submittingRef.current) return
    submittingRef.current = true
    setLoading(true)
    try {
      const res = await fetch(`/api/credits/${credit.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          promisedPaymentDate: promisedDate || null,
          notes: notes.trim() || null,
          status,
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
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-4 w-4" />
            Editar crédito
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            Cliente: <strong>{credit.client.name}</strong>
          </p>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label>Estado</Label>
            <Select value={status} onValueChange={v => setStatus(v as Credit['status'])}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PENDIENTE">Pendiente</SelectItem>
                <SelectItem value="PARCIAL">Parcial</SelectItem>
                <SelectItem value="PAGADO">Pagado</SelectItem>
                <SelectItem value="VENCIDO">Vencido</SelectItem>
                <SelectItem value="MOROSO">Moroso</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Fecha prometida de pago</Label>
            <Input type="date" value={promisedDate} onChange={e => setPromisedDate(e.target.value)} />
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
