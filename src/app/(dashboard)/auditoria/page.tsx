'use client'

import { useEffect, useState, useCallback } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { useSession } from 'next-auth/react'
import { RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'

interface AuditLog {
  id: string
  action: string
  entity: string
  entityId: string
  oldValues: Record<string, unknown> | null
  newValues: Record<string, unknown> | null
  ipAddress: string | null
  createdAt: string
  user: { name: string; email: string } | null
}

const ACTION_COLORS: Record<string, string> = {
  CREATE: 'bg-green-100 text-green-800 border-green-200',
  UPDATE: 'bg-blue-100 text-blue-800 border-blue-200',
  DELETE: 'bg-red-100 text-red-800 border-red-200',
  VOID: 'bg-orange-100 text-orange-800 border-orange-200',
  PAYMENT: 'bg-purple-100 text-purple-800 border-purple-200',
  CLOSURE: 'bg-gray-100 text-gray-800 border-gray-200',
  LOGIN: 'bg-sky-100 text-sky-800 border-sky-200',
  LOGOUT: 'bg-slate-100 text-slate-800 border-slate-200',
}

export default function AuditoriaPage() {
  const { data: session } = useSession()
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [entityFilter, setEntityFilter] = useState('')
  const [actionFilter, setActionFilter] = useState('')

  const pageSize = 50

  const fetchLogs = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
    if (entityFilter) params.set('entity', entityFilter)
    if (actionFilter) params.set('action', actionFilter)
    const res = await fetch(`/api/audit?${params}`)
    if (res.ok) {
      const data = await res.json()
      setLogs(data.logs ?? [])
      setTotal(data.total ?? 0)
    }
    setLoading(false)
  }, [page, entityFilter, actionFilter])

  useEffect(() => { fetchLogs() }, [fetchLogs])

  if (session?.user?.role !== 'ADMIN') {
    return (
      <div className="text-center py-16">
        <p className="text-muted-foreground">Solo administradores pueden ver la auditoría.</p>
      </div>
    )
  }

  const totalPages = Math.ceil(total / pageSize)

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Auditoría del sistema</h1>
          <p className="text-sm text-muted-foreground">{total} registros</p>
        </div>
        <Button variant="outline" size="icon" onClick={fetchLogs}>
          <RefreshCw className="h-4 w-4" />
        </Button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <select
          value={entityFilter}
          onChange={e => { setEntityFilter(e.target.value); setPage(1) }}
          className="border rounded-md px-3 py-1.5 text-sm bg-background"
        >
          <option value="">Todos los módulos</option>
          <option value="Sale">Ventas</option>
          <option value="Credit">Créditos</option>
          <option value="CreditPayment">Pagos</option>
          <option value="Client">Clientes</option>
          <option value="Product">Productos</option>
          <option value="User">Usuarios</option>
          <option value="PurchaseOrder">Órdenes de Compra</option>
          <option value="DailyClosure">Cierres Diarios</option>
        </select>
        <select
          value={actionFilter}
          onChange={e => { setActionFilter(e.target.value); setPage(1) }}
          className="border rounded-md px-3 py-1.5 text-sm bg-background"
        >
          <option value="">Todas las acciones</option>
          <option value="CREATE">Crear</option>
          <option value="UPDATE">Actualizar</option>
          <option value="DELETE">Eliminar</option>
          <option value="VOID">Anular</option>
          <option value="PAYMENT">Pago</option>
          <option value="CLOSURE">Cierre</option>
          <option value="LOGIN">Login</option>
        </select>
      </div>

      <Card>
        <CardContent className="pt-4">
          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-12" />)}
            </div>
          ) : logs.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No hay registros de auditoría</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-muted-foreground">
                    <th className="text-left py-2 pr-3 font-medium">Fecha y Hora</th>
                    <th className="text-left py-2 pr-3 font-medium">Usuario</th>
                    <th className="text-left py-2 pr-3 font-medium">Acción</th>
                    <th className="text-left py-2 pr-3 font-medium">Módulo</th>
                    <th className="text-left py-2 pr-3 font-medium">ID Entidad</th>
                    <th className="text-left py-2 font-medium">Detalles</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map(log => (
                    <tr key={log.id} className="border-b last:border-0 hover:bg-muted/30 align-top">
                      <td className="py-2 pr-3 text-muted-foreground whitespace-nowrap">
                        {format(new Date(log.createdAt), 'dd/MM/yy HH:mm:ss', { locale: es })}
                      </td>
                      <td className="py-2 pr-3">
                        <span className="font-medium">{log.user?.name ?? '—'}</span>
                        <br />
                        <span className="text-xs text-muted-foreground">{log.user?.email ?? ''}</span>
                      </td>
                      <td className="py-2 pr-3">
                        <Badge className={`border text-xs ${ACTION_COLORS[log.action] ?? 'bg-gray-100 text-gray-800 border-gray-200'}`}>
                          {log.action}
                        </Badge>
                      </td>
                      <td className="py-2 pr-3 font-mono text-xs">{log.entity}</td>
                      <td className="py-2 pr-3 font-mono text-xs text-muted-foreground max-w-[120px] truncate">
                        {log.entityId}
                      </td>
                      <td className="py-2 text-xs text-muted-foreground max-w-[200px]">
                        {log.newValues && (
                          <pre className="whitespace-pre-wrap break-words">
                            {JSON.stringify(log.newValues, null, 1)}
                          </pre>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Página {page} de {totalPages}
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="icon" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="outline" size="icon" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
