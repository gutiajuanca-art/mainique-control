'use client'

import { useEffect, useState, useCallback } from 'react'
import { Plus, Search, RefreshCw, ExternalLink } from 'lucide-react' // eslint-disable-line @typescript-eslint/no-unused-vars
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { createClientSchema, CreateClientInput } from '@/lib/validations'

interface Client {
  id: string; name: string; dni: string | null; ruc: string | null
  phone: string | null; isDebtor: boolean; isActive: boolean
  credits: Array<{ status: string; pendingAmount: number }>
}

export default function ClientesPage() {
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [total, setTotal] = useState(0)
  const [showNew, setShowNew] = useState(false)

  const fetchClients = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ pageSize: '30' })
    if (search) params.set('search', search)
    const res = await fetch(`/api/clients?${params}`)
    const data = await res.json()
    setClients(data.clients ?? [])
    setTotal(data.total ?? 0)
    setLoading(false)
  }, [search])

  useEffect(() => { fetchClients() }, [fetchClients])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Clientes</h1>
          <p className="text-muted-foreground text-sm">{total} registros</p>
        </div>
        <Button onClick={() => setShowNew(true)}>
          <Plus className="mr-2 h-4 w-4" />Nuevo Cliente
        </Button>
      </div>

      <div className="flex gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar cliente..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <Button variant="outline" size="icon" onClick={fetchClients}><RefreshCw className="h-4 w-4" /></Button>
      </div>

      <Card>
        <CardContent className="pt-4">
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground text-left">
                  <th className="py-3 pr-4 font-medium">Nombre</th>
                  <th className="py-3 pr-4 font-medium">DNI/RUC</th>
                  <th className="py-3 pr-4 font-medium">Teléfono</th>
                  <th className="py-3 pr-4 font-medium">Estado</th>
                  <th className="py-3 font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {clients.length === 0 ? (
                  <tr><td colSpan={5} className="text-center py-8 text-muted-foreground">No hay clientes registrados</td></tr>
                ) : clients.map(client => (
                  <tr key={client.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="py-3 pr-4 font-medium">{client.name}</td>
                    <td className="py-3 pr-4 text-muted-foreground">{client.dni ?? client.ruc ?? '—'}</td>
                    <td className="py-3 pr-4 text-muted-foreground">{client.phone ?? '—'}</td>
                    <td className="py-3 pr-4">
                      {client.isDebtor
                        ? <Badge className="bg-red-100 text-red-800 border-red-200 border">Moroso</Badge>
                        : <Badge className="bg-green-100 text-green-800 border-green-200 border">Normal</Badge>
                      }
                    </td>
                    <td className="py-3">
                      <a href={`/clientes/${client.id}`} className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline py-1">
                        <ExternalLink className="h-3 w-3" />Ver
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {showNew && <NewClientDialog onClose={() => setShowNew(false)} onSuccess={() => { setShowNew(false); fetchClients(); toast.success('Cliente creado') }} />}
    </div>
  )
}

function NewClientDialog({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [loading, setLoading] = useState(false)
  const { register, handleSubmit, formState: { errors } } = useForm<CreateClientInput>({
    resolver: zodResolver(createClientSchema),
  })

  const onSubmit = async (data: CreateClientInput) => {
    setLoading(true)
    const res = await fetch('/api/clients', {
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
        <DialogHeader><DialogTitle>Nuevo Cliente</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Nombre *</Label>
            <Input {...register('name')} placeholder="Juan Pérez" />
            {errors.name && <p className="text-xs text-red-500">{errors.name.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>DNI</Label>
              <Input {...register('dni')} placeholder="12345678" maxLength={8} />
            </div>
            <div className="space-y-2">
              <Label>RUC</Label>
              <Input {...register('ruc')} placeholder="20XXXXXXXXX" maxLength={11} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Teléfono</Label>
            <Input {...register('phone')} placeholder="999 999 999" maxLength={9} />
          </div>
          <div className="space-y-2">
            <Label>Dirección</Label>
            <Input {...register('address')} placeholder="Av. Principal 123" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={loading}>Crear Cliente</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
