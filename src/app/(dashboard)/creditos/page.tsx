'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { format } from 'date-fns'
import { RefreshCw, DollarSign, MessageCircle, FileText, Search, Calendar } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { CreditStatusBadge } from '@/components/dashboard/credit-status-badge'
import { RegisterPaymentDialog } from '@/components/forms/register-payment-dialog'
import { CreditDetailDialog } from '@/components/forms/credit-detail-dialog'

const fmt = (n: number) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(n)

interface Credit {
  id: string
  clientId: string
  originalAmount: number
  paidAmount: number
  pendingAmount: number
  status: 'PENDIENTE' | 'PARCIAL' | 'PAGADO' | 'VENCIDO' | 'MOROSO'
  creditDate: string
  promisedPaymentDate: string | null
  client: { id: string; name: string; phone: string | null }
  payments: Array<{ id: string; amount: number; paymentDate: string; paymentMethod: string }>
  createdBy: { name: string }
}

export default function CreditosPage() {
  const [credits, setCredits] = useState<Credit[]>([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('all')
  const [nameFilter, setNameFilter] = useState('')
  const [dniFilter, setDniFilter] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [selected, setSelected] = useState<Credit | null>(null)
  const [detail, setDetail] = useState<Credit | null>(null)

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const fetchCredits = useCallback(async (overrides?: { name?: string; dni?: string; pg?: number }) => {
    setLoading(true)
    const params = new URLSearchParams({
      page: (overrides?.pg ?? page).toString(),
      pageSize: '20',
    })
    if (statusFilter !== 'all') params.set('status', statusFilter)
    const name = overrides?.name !== undefined ? overrides.name : nameFilter
    const dni = overrides?.dni !== undefined ? overrides.dni : dniFilter
    if (name.trim()) params.set('name', name.trim())
    if (dni.trim()) params.set('dni', dni.trim())
    if (startDate) params.set('startDate', startDate)
    if (endDate) params.set('endDate', endDate)
    const res = await fetch(`/api/credits?${params}`)
    const data = await res.json()
    setCredits(data.credits ?? [])
    setTotal(data.total ?? 0)
    setLoading(false)
  }, [page, statusFilter, nameFilter, dniFilter, startDate, endDate])

  useEffect(() => { fetchCredits() }, [fetchCredits])

  const handleNameChange = (v: string) => {
    setNameFilter(v)
    setPage(1)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => fetchCredits({ name: v, pg: 1 }), 350)
  }

  const handleDniChange = (v: string) => {
    setDniFilter(v)
    setPage(1)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => fetchCredits({ dni: v, pg: 1 }), 350)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Créditos</h1>
          <p className="text-muted-foreground text-sm">{total} registros</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v ?? 'all'); setPage(1) }}>
          <SelectTrigger className="w-44">
            <SelectValue placeholder="Estado" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="PENDIENTE">Pendientes</SelectItem>
            <SelectItem value="PARCIAL">Parciales</SelectItem>
            <SelectItem value="PAGADO">Pagados</SelectItem>
            <SelectItem value="VENCIDO">Vencidos</SelectItem>
            <SelectItem value="MOROSO">Morosos</SelectItem>
          </SelectContent>
        </Select>

        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            className="pl-8 w-48"
            placeholder="Buscar por nombre..."
            value={nameFilter}
            onChange={e => handleNameChange(e.target.value)}
          />
        </div>

        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            className="pl-8 w-36"
            placeholder="Buscar por DNI..."
            value={dniFilter}
            maxLength={8}
            onChange={e => handleDniChange(e.target.value)}
          />
        </div>

        <div className="flex items-end gap-2">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground flex items-center gap-1"><Calendar className="h-3 w-3"/>Desde</Label>
            <Input type="date" className="w-36" value={startDate} onChange={e => { setStartDate(e.target.value); setPage(1) }} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Hasta</Label>
            <Input type="date" className="w-36" value={endDate} onChange={e => { setEndDate(e.target.value); setPage(1) }} />
          </div>
        </div>

        <Button variant="outline" size="icon" onClick={() => fetchCredits()}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      <Card>
        <CardContent className="pt-4">
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground text-left">
                  <th className="py-3 pr-4 font-medium">Cliente</th>
                  <th className="py-3 pr-4 font-medium">Registrado por</th>
                  <th className="py-3 pr-4 font-medium">Fecha</th>
                  <th className="py-3 pr-4 font-medium">Vencimiento</th>
                  <th className="py-3 pr-4 font-medium text-right">Deuda Original</th>
                  <th className="py-3 pr-4 font-medium text-right">Pagado</th>
                  <th className="py-3 pr-4 font-medium text-right">Saldo</th>
                  <th className="py-3 pr-4 font-medium">Estado</th>
                  <th className="py-3 font-medium">Acción</th>
                </tr>
              </thead>
              <tbody>
                {credits.length === 0 ? (
                  <tr><td colSpan={9} className="text-center py-8 text-muted-foreground">No hay créditos</td></tr>
                ) : credits.map(credit => {
                  const isOverdue = credit.status !== 'PAGADO'
                    && credit.promisedPaymentDate
                    && new Date(credit.promisedPaymentDate) < new Date()

                  const phone = credit.client.phone?.replace(/\D/g, '')
                  const duePart = credit.promisedPaymentDate
                    ? ` Su fecha de pago acordada es el ${format(new Date(credit.promisedPaymentDate), 'dd/MM/yyyy')}.`
                    : ''
                  const waMsg = phone
                    ? `https://wa.me/51${phone}?text=${encodeURIComponent(
                        `Hola ${credit.client.name}, le recordamos que tiene un saldo pendiente de ${fmt(credit.pendingAmount)} en Grifo Mainique E.I.R.L.${duePart} Para cualquier consulta comuníquese al +51 941913091. Gracias.`
                      )}`
                    : null

                  return (
                  <tr key={credit.id} className={`border-b last:border-0 ${isOverdue ? 'bg-red-50 hover:bg-red-100' : 'hover:bg-muted/30'}`}>
                    <td className="py-3 pr-4">
                      <div className={`font-medium ${isOverdue ? 'text-red-700' : ''}`}>{credit.client.name}</div>
                      <div className="text-xs text-muted-foreground">{credit.client.phone ?? <span className="italic">sin teléfono</span>}</div>
                    </td>
                    <td className="py-3 pr-4 text-xs text-muted-foreground">{credit.createdBy?.name ?? '—'}</td>
                    <td className="py-3 pr-4 text-muted-foreground">{format(new Date(credit.creditDate), 'dd/MM/yyyy')}</td>
                    <td className={`py-3 pr-4 font-medium ${isOverdue ? 'text-red-600' : 'text-muted-foreground'}`}>
                      {credit.promisedPaymentDate ? format(new Date(credit.promisedPaymentDate), 'dd/MM/yyyy') : '—'}
                      {isOverdue && <span className="ml-1 text-xs">(VENCIDO)</span>}
                    </td>
                    <td className="py-3 pr-4 text-right">{fmt(credit.originalAmount)}</td>
                    <td className="py-3 pr-4 text-right text-green-600">{fmt(credit.paidAmount)}</td>
                    <td className={`py-3 pr-4 text-right font-semibold ${isOverdue ? 'text-red-700' : ''}`}>{fmt(credit.pendingAmount)}</td>
                    <td className="py-3 pr-4"><CreditStatusBadge status={credit.status} /></td>
                    <td className="py-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Button
                          variant="outline" size="sm"
                          className="h-7 text-xs text-blue-700 border-blue-300 hover:bg-blue-50"
                          onClick={() => setDetail(credit)}
                        >
                          <FileText className="h-3 w-3 mr-1" />
                          Detalles
                        </Button>
                        {credit.status !== 'PAGADO' && (
                          <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setSelected(credit)}>
                            <DollarSign className="h-3 w-3 mr-1" />
                            Pagar
                          </Button>
                        )}
                        {credit.status !== 'PAGADO' && waMsg && (
                          <a href={waMsg} target="_blank" rel="noreferrer">
                            <Button variant="outline" size="sm"
                              className="h-7 text-xs text-green-700 border-green-300 hover:bg-green-50 hover:text-green-800">
                              <MessageCircle className="h-3 w-3 mr-1" />
                              Recordar
                            </Button>
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                  )
                })}
              </tbody>
            </table>
          )}

          {total > 20 && (
            <div className="flex items-center justify-between mt-4">
              <p className="text-sm text-muted-foreground">Página {page} de {Math.ceil(total / 20)}</p>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>Anterior</Button>
                <Button variant="outline" size="sm" disabled={page * 20 >= total} onClick={() => setPage(p => p + 1)}>Siguiente</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {selected && (
        <RegisterPaymentDialog
          credit={selected}
          onClose={() => setSelected(null)}
          onSuccess={() => { setSelected(null); fetchCredits(); toast.success('Pago registrado') }}
        />
      )}

      {detail && (
        <CreditDetailDialog
          credit={detail}
          onClose={() => setDetail(null)}
        />
      )}
    </div>
  )
}
