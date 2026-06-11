'use client'

import { useEffect, useState, use } from 'react'
import { useRouter } from 'next/navigation'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { ArrowLeft, User, Phone, FileText, TrendingDown, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'

const fmt = (n: number) =>
  new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(n)

interface Client {
  id: string
  name: string
  dni: string | null
  ruc: string | null
  phone: string | null
  address: string | null
  isDebtor: boolean
  isActive: boolean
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

export default function ClientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const [client, setClient] = useState<Client | null>(null)
  const [statement, setStatement] = useState<Statement | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      fetch(`/api/clients/${id}`).then(r => r.json()),
      fetch(`/api/clients/${id}/statement`).then(r => r.json()),
    ]).then(([c, s]) => {
      setClient(c)
      setStatement(s)
    }).finally(() => setLoading(false))
  }, [id])

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <Skeleton className="h-64" />
      </div>
    )
  }

  if (!client) {
    return (
      <div className="text-center py-16">
        <p className="text-muted-foreground">Cliente no encontrado</p>
        <Button variant="outline" className="mt-4" onClick={() => router.push('/clientes')}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Volver
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.push('/clientes')}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold">{client.name}</h1>
            {client.isDebtor && (
              <Badge className="bg-red-100 text-red-800 border border-red-200">Moroso</Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground">
            {client.dni ? `DNI: ${client.dni}` : client.ruc ? `RUC: ${client.ruc}` : 'Sin documento'}
          </p>
        </div>
      </div>

      {/* Client Info */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <User className="h-3.5 w-3.5" /> Documento
            </div>
            <p className="font-medium text-sm">{client.dni ?? client.ruc ?? '—'}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <Phone className="h-3.5 w-3.5" /> Teléfono
            </div>
            <p className="font-medium text-sm">{client.phone ?? '—'}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <FileText className="h-3.5 w-3.5" /> Dirección
            </div>
            <p className="font-medium text-sm">{client.address ?? '—'}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              Estado
            </div>
            <p className="font-medium text-sm">{client.isActive ? 'Activo' : 'Inactivo'}</p>
          </CardContent>
        </Card>
      </div>

      {/* Statement Summary */}
      {statement && (
        <>
          <div className="grid grid-cols-3 gap-4">
            <Card>
              <CardContent className="pt-4">
                <p className="text-xs text-muted-foreground mb-1">Deuda total</p>
                <p className="text-xl font-bold text-red-600">{fmt(statement.totalDebt)}</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-4">
                <p className="text-xs text-muted-foreground mb-1">Total pagado</p>
                <p className="text-xl font-bold text-green-600">{fmt(statement.totalPaid)}</p>
              </CardContent>
            </Card>
            <Card className={statement.totalPending > 0 ? 'border-orange-200' : ''}>
              <CardContent className="pt-4">
                <p className="text-xs text-muted-foreground mb-1">Saldo pendiente</p>
                <p className={`text-xl font-bold ${statement.totalPending > 0 ? 'text-orange-600' : 'text-green-600'}`}>
                  {fmt(statement.totalPending)}
                </p>
                {(statement.overdueCredits > 0 || statement.delinquentCredits > 0) && (
                  <div className="flex gap-2 mt-2">
                    {statement.overdueCredits > 0 && (
                      <span className="flex items-center gap-1 text-xs text-yellow-700 bg-yellow-50 px-1.5 py-0.5 rounded">
                        <AlertTriangle className="h-3 w-3" />{statement.overdueCredits} vencido(s)
                      </span>
                    )}
                    {statement.delinquentCredits > 0 && (
                      <span className="flex items-center gap-1 text-xs text-red-700 bg-red-50 px-1.5 py-0.5 rounded">
                        <TrendingDown className="h-3 w-3" />{statement.delinquentCredits} moroso(s)
                      </span>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Account Statement Table */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Estado de Cuenta</CardTitle>
            </CardHeader>
            <CardContent>
              {statement.movements.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">Sin movimientos registrados</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-muted-foreground">
                        <th className="text-left py-2 pr-3 font-medium w-8">#</th>
                        <th className="text-left py-2 pr-4 font-medium">Fecha</th>
                        <th className="text-left py-2 pr-4 font-medium">Descripción</th>
                        <th className="text-right py-2 pr-4 font-medium">Cargo</th>
                        <th className="text-right py-2 pr-4 font-medium">Abono</th>
                        <th className="text-right py-2 font-medium">Saldo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {statement.movements.map((mov, i) => (
                        <tr key={`${mov.referenceId}-${i}`} className="border-b last:border-0 hover:bg-muted/30">
                          <td className="py-2 pr-3 text-muted-foreground text-xs">{i + 1}</td>
                          <td className="py-2 pr-4 text-muted-foreground whitespace-nowrap">
                            {format(new Date(mov.date), 'dd/MM/yyyy', { locale: es })}
                          </td>
                          <td className="py-2 pr-4">
                            <span className={mov.type === 'credit' ? 'text-red-700' : 'text-green-700'}>
                              {mov.description}
                            </span>
                          </td>
                          <td className="py-2 pr-4 text-right text-red-600">
                            {mov.debit > 0 ? fmt(mov.debit) : '—'}
                          </td>
                          <td className="py-2 pr-4 text-right text-green-600">
                            {mov.credit > 0 ? fmt(mov.credit) : '—'}
                          </td>
                          <td className={`py-2 text-right font-semibold ${mov.balance > 0 ? 'text-orange-600' : 'text-green-600'}`}>
                            {fmt(mov.balance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t bg-muted/30">
                        <td colSpan={2} className="py-3 font-semibold">Total</td>
                        <td className="py-3 text-right font-semibold text-red-600">{fmt(statement.totalDebt)}</td>
                        <td className="py-3 text-right font-semibold text-green-600">{fmt(statement.totalPaid)}</td>
                        <td className={`py-3 text-right font-bold ${statement.totalPending > 0 ? 'text-orange-600' : 'text-green-600'}`}>
                          {fmt(statement.totalPending)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
