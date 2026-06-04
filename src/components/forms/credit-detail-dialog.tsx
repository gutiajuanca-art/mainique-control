'use client'

import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { FileText, TrendingDown, TrendingUp, Loader2, X } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { CreditStatusBadge } from '@/components/dashboard/credit-status-badge'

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
}

interface Statement {
  movements: Movement[]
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

  useEffect(() => {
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
    load()
  }, [credit.clientId])

  const METHOD_LABELS: Record<string, string> = {
    EFECTIVO: 'Efectivo', YAPE: 'Yape', BCP: 'BCP', BBVA: 'BBVA',
    BANCO_NACION: 'B. Nación', OTROS: 'Otros',
  }

  return (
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
        </DialogHeader>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : statement ? (
          <div className="space-y-6">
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

            {/* Todos los créditos */}
            <div>
              <h3 className="text-sm font-semibold mb-2 text-muted-foreground uppercase tracking-wide">
                Créditos ({allCredits.length})
              </h3>
              <div className="space-y-2">
                {allCredits.map(c => (
                  <div
                    key={c.id}
                    className={`border rounded-lg p-3 text-sm ${c.id === credit.id ? 'border-blue-400 bg-blue-50' : 'border-border'}`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <CreditStatusBadge status={c.status} />
                        {c.id === credit.id && (
                          <Badge variant="outline" className="text-xs border-blue-400 text-blue-700">actual</Badge>
                        )}
                        <span className="text-muted-foreground text-xs">
                          {format(new Date(c.creditDate), 'dd/MM/yyyy HH:mm', { locale: es })}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 text-xs">
                        <span>Orig: <span className="font-semibold text-red-700">{fmt(c.originalAmount)}</span></span>
                        <span>Pagado: <span className="font-semibold text-green-700">{fmt(c.paidAmount)}</span></span>
                        <span>Saldo: <span className={`font-semibold ${c.pendingAmount > 0 ? 'text-orange-700' : 'text-gray-500'}`}>{fmt(c.pendingAmount)}</span></span>
                      </div>
                    </div>
                    {c.promisedPaymentDate && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Vence: {format(new Date(c.promisedPaymentDate), 'dd/MM/yyyy', { locale: es })}
                      </p>
                    )}
                    {c.payments.length > 0 && (
                      <div className="mt-2 space-y-1 pl-3 border-l-2 border-green-300">
                        {c.payments.map(p => (
                          <div key={p.id} className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>
                              {format(new Date(p.paymentDate), 'dd/MM/yyyy HH:mm', { locale: es })} — {METHOD_LABELS[p.paymentMethod] ?? p.paymentMethod}
                            </span>
                            <span className="font-medium text-green-700">{fmt(p.amount)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Movimientos cronológicos */}
            <div>
              <h3 className="text-sm font-semibold mb-2 text-muted-foreground uppercase tracking-wide">
                Movimientos ({statement.movements.length})
              </h3>
              <div className="border rounded-lg overflow-x-auto">
                <table className="min-w-full text-xs">
                  <thead className="bg-muted/50">
                    <tr className="border-b">
                      <th className="py-2 px-3 text-left font-medium">Fecha / Hora</th>
                      <th className="py-2 px-3 text-left font-medium">Descripción</th>
                      <th className="py-2 px-3 text-right font-medium text-red-600">Cargo</th>
                      <th className="py-2 px-3 text-right font-medium text-green-600">Abono</th>
                      <th className="py-2 px-3 text-right font-medium">Saldo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {statement.movements.map((m, i) => (
                      <tr key={i} className="border-b last:border-0 hover:bg-muted/20">
                        <td className="py-2 px-3 text-muted-foreground whitespace-nowrap">
                          {format(new Date(m.date), 'dd/MM/yy HH:mm', { locale: es })}
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span className="flex items-center gap-1">
                            {m.type === 'credit'
                              ? <TrendingDown className="h-3 w-3 text-red-500 shrink-0" />
                              : <TrendingUp className="h-3 w-3 text-green-500 shrink-0" />}
                            {m.description}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right text-red-600 font-medium">
                          {m.debit > 0 ? fmt(m.debit) : '—'}
                        </td>
                        <td className="py-2 px-3 text-right text-green-600 font-medium">
                          {m.credit > 0 ? fmt(m.credit) : '—'}
                        </td>
                        <td className={`py-2 px-3 text-right font-semibold ${m.balance > 0 ? 'text-orange-700' : 'text-gray-500'}`}>
                          {fmt(m.balance)}
                        </td>
                      </tr>
                    ))}
                    {statement.movements.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-muted-foreground">
                          Sin movimientos
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
