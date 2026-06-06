'use client'

import { useEffect, useState, useCallback } from 'react'
import { Plus, Pencil } from 'lucide-react'
import { toast } from 'sonner'
import { format } from 'date-fns'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { createUserSchema, CreateUserInput, changePasswordSchema } from '@/lib/validations'
import type { z } from 'zod'

type ChangePasswordInput = z.infer<typeof changePasswordSchema>

interface User { id: string; name: string; email: string; role: string; isActive: boolean; createdAt: string }

export default function UsuariosPage() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [showNew, setShowNew] = useState(false)
  const [editing, setEditing] = useState<User | null>(null)

  const fetchUsers = useCallback(async () => {
    setLoading(true)
    const res = await fetch('/api/users?pageSize=50')
    const data = await res.json()
    setUsers(data.users ?? [])
    setTotal(data.total ?? 0)
    setLoading(false)
  }, [])

  useEffect(() => { fetchUsers() }, [fetchUsers])

  const handleToggle = async (id: string, current: boolean) => {
    await fetch(`/api/users/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !current }),
    })
    fetchUsers()
    toast.success(`Usuario ${current ? 'desactivado' : 'activado'}`)
  }

  const handleRoleChange = async (id: string, role: string) => {
    await fetch(`/api/users/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    })
    fetchUsers()
    toast.success('Rol actualizado')
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Usuarios</h1>
          <p className="text-muted-foreground text-sm">{total} usuarios</p>
        </div>
        <Button onClick={() => setShowNew(true)}><Plus className="mr-2 h-4 w-4" />Nuevo Usuario</Button>
      </div>

      <Card>
        <CardContent className="pt-4">
          {loading ? (
            <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground text-left">
                  <th className="py-3 pr-4 font-medium">Nombre</th>
                  <th className="py-3 pr-4 font-medium">Email</th>
                  <th className="py-3 pr-4 font-medium">Rol</th>
                  <th className="py-3 pr-4 font-medium">Creado</th>
                  <th className="py-3 pr-4 font-medium">Activo</th>
                  <th className="py-3 font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {users.map(user => (
                  <tr key={user.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="py-3 pr-4 font-medium">{user.name}</td>
                    <td className="py-3 pr-4 text-muted-foreground">{user.email}</td>
                    <td className="py-3 pr-4">
                      <Select value={user.role} onValueChange={(v) => { if (v) handleRoleChange(user.id, v) }}>
                        <SelectTrigger className="h-7 w-36 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="ADMIN">ADMIN</SelectItem>
                          <SelectItem value="EMPLEADO">EMPLEADO</SelectItem>
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="py-3 pr-4 text-muted-foreground text-xs">{format(new Date(user.createdAt), 'dd/MM/yyyy')}</td>
                    <td className="py-3 pr-4">
                      <Switch checked={user.isActive} onCheckedChange={() => handleToggle(user.id, user.isActive)} />
                    </td>
                    <td className="py-3">
                      <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => setEditing(user)}>
                        <Pencil className="h-3 w-3" />Editar
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {showNew && (
        <NewUserDialog
          onClose={() => setShowNew(false)}
          onSuccess={() => { setShowNew(false); fetchUsers(); toast.success('Usuario creado') }}
        />
      )}

      {editing && (
        <EditUserDialog
          user={editing}
          onClose={() => setEditing(null)}
          onSuccess={() => { setEditing(null); fetchUsers(); toast.success('Usuario actualizado') }}
        />
      )}
    </div>
  )
}

function EditUserDialog({ user, onClose, onSuccess }: { user: User; onClose: () => void; onSuccess: () => void }) {
  const [loading, setLoading] = useState(false)
  const [changingPwd, setChangingPwd] = useState(false)
  const { register: regInfo, handleSubmit: handleInfo } = useForm({ defaultValues: { name: user.name, email: user.email } })
  const { register: regPwd, handleSubmit: handlePwd, formState: { errors: pwdErrors }, reset: resetPwd } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
  })

  const onSubmitInfo = async (data: { name: string; email: string }) => {
    setLoading(true)
    const res = await fetch(`/api/users/${user.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    setLoading(false)
    if (res.ok) onSuccess()
    else { const e = await res.json(); toast.error(e.error ?? 'Error al actualizar') }
  }

  const onSubmitPwd = async (data: ChangePasswordInput) => {
    setChangingPwd(true)
    const res = await fetch(`/api/users/${user.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'changePassword', ...data }),
    })
    setChangingPwd(false)
    if (res.ok) { toast.success('Contraseña actualizada'); resetPwd() }
    else { const e = await res.json(); toast.error(e.error ?? 'Error al cambiar contraseña') }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="w-[95vw] sm:max-w-md">
        <DialogHeader><DialogTitle>Editar Usuario — {user.name}</DialogTitle></DialogHeader>
        <div className="space-y-6">
          <form onSubmit={handleInfo(onSubmitInfo)} className="space-y-4">
            <div className="space-y-2">
              <Label>Nombre completo *</Label>
              <Input {...regInfo('name')} />
            </div>
            <div className="space-y-2">
              <Label>Email *</Label>
              <Input type="email" {...regInfo('email')} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
              <Button type="submit" disabled={loading}>Guardar cambios</Button>
            </DialogFooter>
          </form>

          <div className="border-t pt-4">
            <p className="text-sm font-medium mb-3">Cambiar contraseña</p>
            <form onSubmit={handlePwd(onSubmitPwd)} className="space-y-3">
              <div className="space-y-2">
                <Label>Contraseña actual</Label>
                <Input type="password" {...regPwd('currentPassword')} placeholder="••••••••" />
                {pwdErrors.currentPassword && <p className="text-xs text-red-500">{pwdErrors.currentPassword.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Nueva contraseña</Label>
                <Input type="password" {...regPwd('newPassword')} placeholder="Mínimo 8 caracteres" />
                {pwdErrors.newPassword && <p className="text-xs text-red-500">{pwdErrors.newPassword.message}</p>}
              </div>
              <Button type="submit" variant="outline" size="sm" disabled={changingPwd}>
                Actualizar contraseña
              </Button>
            </form>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function NewUserDialog({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [loading, setLoading] = useState(false)
  const { register, control, handleSubmit, formState: { errors } } = useForm<CreateUserInput>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { role: 'EMPLEADO' },
  })

  const onSubmit = async (data: CreateUserInput) => {
    setLoading(true)
    const res = await fetch('/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    setLoading(false)
    if (res.ok) onSuccess()
    else { const e = await res.json(); toast.error(e.error) }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Nuevo Usuario</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Nombre completo *</Label>
            <Input {...register('name')} placeholder="Juan Quispe" />
            {errors.name && <p className="text-xs text-red-500">{errors.name.message}</p>}
          </div>
          <div className="space-y-2">
            <Label>Email *</Label>
            <Input type="email" {...register('email')} placeholder="juan@mainique.local" />
            {errors.email && <p className="text-xs text-red-500">{errors.email.message}</p>}
          </div>
          <div className="space-y-2">
            <Label>Contraseña *</Label>
            <Input type="password" {...register('password')} placeholder="Mínimo 8 caracteres" />
            {errors.password && <p className="text-xs text-red-500">{errors.password.message}</p>}
          </div>
          <div className="space-y-2">
            <Label>Rol *</Label>
            <Controller control={control} name="role" render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ADMIN">Administrador</SelectItem>
                  <SelectItem value="EMPLEADO">Empleado / Grifero</SelectItem>
                </SelectContent>
              </Select>
            )} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={loading}>Crear Usuario</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
