'use client'

import { useEffect, useState, useCallback } from 'react'
import { Plus, Search, RefreshCw, Pencil, PowerOff, Power } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { createClientSchema, updateClientSchema } from '@/lib/validations'
import type { z } from 'zod'
type CreateClientInput = z.infer<typeof createClientSchema>
import { useSession } from 'next-auth/react'
import { can } from '@/lib/permissions'
import type { UserRole } from '@prisma/client'

type UpdateClientInput = z.infer<typeof updateClientSchema>

interface Client {
  id: string; name: string; dni: string | null; ruc: string | null
  phone: string | null; isDebtor: boolean; isActive: boolean
  address: string | null; notes: string | null; clientType: string
}

export default function ClientesPage() {
  const { data: session } = useSession()
  const role = (session?.user?.role ?? 'EMPLEADO') as UserRole

  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [total, setTotal] = useState(0)
  const [showNew, setShowNew] = useState(false)
  const [editing, setEditing] = useState<Client | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [showInactive, setShowInactive] = useState(false)

  const fetchClients = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams({ pageSize: '50' })
    if (search) params.set('search', search)
    if (showInactive) params.set('includeInactive', 'true')
    const res = await fetch(`/api/clients?${params}`)
    const data = await res.json()
    setClients(data.clients ?? [])
    setTotal(data.total ?? 0)
    setLoading(false)
  }, [search, showInactive])

  useEffect(() => { fetchClients() }, [fetchClients])

  const handleToggleActive = async (client: Client) => {
    if (client.isDebtor && client.isActive) {
      toast.error('No se puede desactivar un cliente con deudas pendientes')
      return
    }
    setTogglingId(client.id)
    try {
      const res = await fetch(`/api/clients/${client.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !client.isActive }),
      })
      if (!res.ok) {
        const err = await res.json()
        toast.error(err.error ?? 'Error al cambiar estado')
        return
      }
      toast.success(client.isActive ? 'Cliente desactivado' : 'Cliente activado')
      fetchClients()
    } finally {
      setTogglingId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Clientes</h1>
          <p className="text-muted-foreground text-sm">{total} registros</p>
        </div>
        {can(role, 'clients:create') && (
          <Button onClick={() => setShowNew(true)}>
            <Plus className="mr-2 h-4 w-4" />Nuevo Cliente
          </Button>
        )}
      </div>

      <div className="flex gap-3 flex-wrap items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar cliente..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
          <input type="checkbox" checked={showInactive} onChange={e => setShowInactive(e.target.checked)} className="h-4 w-4 rounded" />
          Mostrar inactivos
        </label>
        <Button variant="outline" size="icon" onClick={fetchClients}><RefreshCw className="h-4 w-4" /></Button>
      </div>

      <Card>
        <CardContent className="pt-4 overflow-x-auto">
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground text-left">
                  <th className="py-3 pr-3 font-medium w-8">#</th>
                  <th className="py-3 pr-4 font-medium">Nombre</th>
                  <th className="py-3 pr-4 font-medium">Tipo</th>
                  <th className="py-3 pr-4 font-medium">DNI</th>
                  <th className="py-3 pr-4 font-medium">RUC</th>
                  <th className="py-3 pr-4 font-medium">Teléfono</th>
                  <th className="py-3 pr-4 font-medium">Estado</th>
                  <th className="py-3 font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {clients.length === 0 ? (
                  <tr><td colSpan={8} className="text-center py-8 text-muted-foreground">No hay clientes registrados</td></tr>
                ) : clients.map((client, i) => (
                  <tr key={client.id} className={`border-b last:border-0 ${!client.isActive ? 'opacity-50' : 'hover:bg-muted/30'}`}>
                    <td className="py-3 pr-3 text-muted-foreground text-xs">{i + 1}</td>
                    <td className="py-3 pr-4 font-medium">
                      {client.name}
                      {!client.isActive && <span className="ml-2 text-xs text-muted-foreground">(inactivo)</span>}
                    </td>
                    <td className="py-3 pr-4">
                      <Badge variant="outline" className={`text-xs ${client.clientType === 'entidad' ? 'border-purple-300 text-purple-700 bg-purple-50' : 'border-blue-300 text-blue-700 bg-blue-50'}`}>
                        {client.clientType === 'entidad' ? 'Entidad' : 'Persona'}
                      </Badge>
                    </td>
                    <td className="py-3 pr-4 text-muted-foreground">{client.dni ?? '—'}</td>
                    <td className="py-3 pr-4 text-muted-foreground">{client.ruc ?? '—'}</td>
                    <td className="py-3 pr-4 text-muted-foreground">{client.phone ?? '—'}</td>
                    <td className="py-3 pr-4">
                      {client.isDebtor
                        ? <Badge className="bg-red-100 text-red-800 border-red-200 border">Moroso</Badge>
                        : <Badge className="bg-green-100 text-green-800 border-green-200 border">Normal</Badge>
                      }
                    </td>
                    <td className="py-3">
                      <div className="flex items-center gap-1">
                        {can(role, 'clients:edit') && (
                          <Button variant="ghost" size="sm" className="h-7 text-xs gap-1"
                            onClick={() => setEditing(client)}>
                            <Pencil className="h-3 w-3" />Editar
                          </Button>
                        )}
                        {can(role, 'clients:deactivate') && (
                          <Button
                            variant="ghost" size="sm"
                            className={`h-7 text-xs gap-1 ${client.isActive ? 'text-red-600 hover:bg-red-50' : 'text-green-600 hover:bg-green-50'}`}
                            disabled={togglingId === client.id || (client.isDebtor && client.isActive)}
                            title={client.isDebtor && client.isActive ? 'No se puede desactivar: tiene deudas' : ''}
                            onClick={() => handleToggleActive(client)}
                          >
                            {client.isActive
                              ? <><PowerOff className="h-3 w-3" />Desactivar</>
                              : <><Power className="h-3 w-3" />Activar</>}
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

      {showNew && (
        <NewClientDialog
          onClose={() => setShowNew(false)}
          onSuccess={() => { setShowNew(false); fetchClients(); toast.success('Cliente creado') }}
        />
      )}

      {editing && (
        <EditClientDialog
          client={editing}
          onClose={() => setEditing(null)}
          onSuccess={() => { setEditing(null); fetchClients(); toast.success('Cliente actualizado') }}
        />
      )}
    </div>
  )
}

function NewClientDialog({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [loading, setLoading] = useState(false)
  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<CreateClientInput>({
    resolver: zodResolver(createClientSchema),
    defaultValues: { clientType: 'persona' } as CreateClientInput,
  })
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const clientType = (watch as any)('clientType') as 'persona' | 'entidad'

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
      <DialogContent className="w-[95vw] sm:max-w-md">
        <DialogHeader><DialogTitle>Nuevo Cliente</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Tipo *</Label>
            <div className="flex gap-3">
              {(['persona', 'entidad'] as const).map(t => (
                <button
                  key={t}
                  type="button"
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  onClick={() => (setValue as any)('clientType', t)}
                  className={`flex-1 py-2 px-3 rounded-md border text-sm font-medium transition-colors ${
                    clientType === t
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-background border-input hover:bg-muted'
                  }`}
                >
                  {t === 'persona' ? 'Persona natural' : 'Entidad / Empresa'}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Nombre *</Label>
            <Input {...register('name')} placeholder={clientType === 'persona' ? 'Juan Pérez' : 'Municipalidad de...'} />
            {(errors as { name?: { message?: string } }).name && <p className="text-xs text-red-500">{(errors as { name?: { message?: string } }).name?.message}</p>}
          </div>
          {clientType === 'persona' ? (
            <div className="space-y-2">
              <Label>DNI *</Label>
              <Input {...register('dni')} placeholder="12345678" maxLength={8} />
              {(errors as { dni?: { message?: string } }).dni && <p className="text-xs text-red-500">{(errors as { dni?: { message?: string } }).dni?.message}</p>}
            </div>
          ) : (
            <div className="space-y-2">
              <Label>RUC *</Label>
              <Input {...register('ruc')} placeholder="20XXXXXXXXX" maxLength={11} />
              {(errors as { ruc?: { message?: string } }).ruc && <p className="text-xs text-red-500">{(errors as { ruc?: { message?: string } }).ruc?.message}</p>}
            </div>
          )}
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

function EditClientDialog({ client, onClose, onSuccess }: { client: Client; onClose: () => void; onSuccess: () => void }) {
  const [loading, setLoading] = useState(false)
  const { register, handleSubmit, watch, setValue } = useForm<UpdateClientInput>({
    resolver: zodResolver(updateClientSchema),
    defaultValues: {
      name: client.name,
      clientType: (client.clientType as 'persona' | 'entidad') ?? 'persona',
      dni: client.dni ?? '',
      ruc: client.ruc ?? '',
      phone: client.phone ?? '',
      address: client.address ?? '',
      notes: client.notes ?? '',
    },
  })
  const clientType = watch('clientType') as 'persona' | 'entidad'

  const onSubmit = async (data: UpdateClientInput) => {
    setLoading(true)
    const res = await fetch(`/api/clients/${client.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...data,
        dni: data.dni || null,
        ruc: data.ruc || null,
        phone: data.phone || null,
        address: data.address || null,
        notes: data.notes || null,
      }),
    })
    setLoading(false)
    if (res.ok) onSuccess()
    else { const e = await res.json(); toast.error(e.error ?? 'Error al actualizar') }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="w-[95vw] sm:max-w-md">
        <DialogHeader><DialogTitle>Editar Cliente — {client.name}</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Tipo</Label>
            <div className="flex gap-3">
              {(['persona', 'entidad'] as const).map(t => (
                <button key={t} type="button"
                  onClick={() => setValue('clientType', t)}
                  className={`flex-1 py-2 px-3 rounded-md border text-sm font-medium transition-colors ${
                    clientType === t ? 'bg-primary text-primary-foreground border-primary' : 'bg-background border-input hover:bg-muted'
                  }`}>
                  {t === 'persona' ? 'Persona natural' : 'Entidad / Empresa'}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Nombre *</Label>
            <Input {...register('name')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>DNI</Label>
              <Input {...register('dni')} maxLength={8} placeholder="12345678" />
            </div>
            <div className="space-y-2">
              <Label>RUC</Label>
              <Input {...register('ruc')} maxLength={11} placeholder="20XXXXXXXXX" />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Teléfono</Label>
            <Input {...register('phone')} maxLength={9} placeholder="999 999 999" />
          </div>
          <div className="space-y-2">
            <Label>Dirección</Label>
            <Input {...register('address')} placeholder="Av. Principal 123" />
          </div>
          <div className="space-y-2">
            <Label>Notas</Label>
            <Input {...register('notes')} placeholder="Observaciones..." />
          </div>
          {client.isDebtor && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded px-3 py-2">
              Este cliente tiene deudas pendientes. No podrá ser desactivado hasta saldarlas.
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={loading}>Guardar cambios</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
