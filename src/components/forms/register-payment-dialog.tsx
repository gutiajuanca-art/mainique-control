'use client'

import { useState } from 'react'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { registerPaymentSchema, RegisterPaymentInput } from '@/lib/validations'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

const fmt = (n: number) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(n)

interface Props {
  credit: { id: string; pendingAmount: number; client: { name: string } }
  onClose: () => void
  onSuccess: () => void
}

export function RegisterPaymentDialog({ credit, onClose, onSuccess }: Props) {
  const [loading, setLoading] = useState(false)

  const { register, control, handleSubmit, formState: { errors } } = useForm<RegisterPaymentInput>({
    resolver: zodResolver(registerPaymentSchema),
    defaultValues: {
      creditId: credit.id,
      paymentMethod: 'EFECTIVO',
      amount: parseFloat(credit.pendingAmount.toString()),
    },
  })

  const onSubmit = async (data: RegisterPaymentInput) => {
    setLoading(true)
    const res = await fetch(`/api/credits/${credit.id}/payments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    })
    setLoading(false)
    if (res.ok) {
      onSuccess()
    } else {
      const e = await res.json()
      toast.error(e.error ?? 'Error al registrar el pago')
    }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Registrar Pago</DialogTitle>
          <p className="text-sm text-muted-foreground">
            Cliente: <strong>{credit.client.name}</strong> — Saldo pendiente: <strong>{fmt(credit.pendingAmount)}</strong>
          </p>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label>Monto a pagar (S/) *</Label>
            <Input
              type="number"
              step="0.01"
              min="0.01"
              max={credit.pendingAmount}
              {...register('amount', { valueAsNumber: true })}
            />
            {errors.amount && <p className="text-xs text-red-500">{errors.amount.message}</p>}
          </div>

          <div className="space-y-2">
            <Label>Forma de Pago *</Label>
            <Controller
              control={control}
              name="paymentMethod"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue>
                      {(v: string | null) => ({
                        EFECTIVO: 'Efectivo', YAPE: 'Yape', BCP: 'BCP',
                        BBVA: 'BBVA', BANCO_NACION: 'Banco de la Nación', OTROS: 'Otros',
                      }[v ?? ''] ?? 'Seleccionar...')}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="EFECTIVO">Efectivo</SelectItem>
                    <SelectItem value="YAPE">Yape</SelectItem>
                    <SelectItem value="BCP">BCP</SelectItem>
                    <SelectItem value="BBVA">BBVA</SelectItem>
                    <SelectItem value="BANCO_NACION">Banco de la Nación</SelectItem>
                    <SelectItem value="OTROS">Otros</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="space-y-2">
            <Label>Fecha del pago</Label>
            <Input type="date" min={new Date().toISOString().split('T')[0]} {...register('paymentDate')} defaultValue={new Date().toISOString().split('T')[0]} />
          </div>

          <div className="space-y-2">
            <Label>Notas</Label>
            <Input {...register('notes')} placeholder="Observaciones del pago..." />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={loading}>
              {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Registrando...</> : 'Registrar Pago'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
