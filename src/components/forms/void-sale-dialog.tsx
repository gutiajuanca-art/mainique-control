'use client'

import { useState, useRef } from 'react'
import { toast } from 'sonner'
import { AlertTriangle, Loader2 } from 'lucide-react'
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from '@/components/ui/alert-dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

interface Props {
  sale: { id: string; totalSoles: number }
  onClose: () => void
  onSuccess: () => void
}

export function VoidSaleDialog({ sale, onClose, onSuccess }: Props) {
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(false)
  const submittingRef = useRef(false)

  const handleVoid = async () => {
    if (submittingRef.current) return
    if (reason.trim().length < 5) {
      toast.error('El motivo debe tener al menos 5 caracteres')
      return
    }
    submittingRef.current = true
    setLoading(true)
    try {
      const res = await fetch(`/api/sales/${sale.id}/void`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      })
      if (res.ok) {
        onSuccess()
      } else {
        const err = await res.json()
        toast.error(err.error ?? 'Error al anular la venta')
      }
    } finally {
      submittingRef.current = false
      setLoading(false)
    }
  }

  return (
    <AlertDialog open onOpenChange={onClose}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2 text-red-600">
            <AlertTriangle className="h-5 w-5" />
            Anular Venta
          </AlertDialogTitle>
          <AlertDialogDescription>
            Estás a punto de anular una venta por{' '}
            <strong>S/ {parseFloat(sale.totalSoles.toString()).toFixed(2)}</strong>.
            Esta acción quedará registrada en auditoría.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-2 px-1">
          <Label>Motivo de anulación *</Label>
          <Input
            placeholder="Describe el motivo..."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
          {reason.length > 0 && reason.length < 5 && (
            <p className="text-xs text-red-500">Mínimo 5 caracteres</p>
          )}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onClose}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            className="bg-red-600 hover:bg-red-700"
            onClick={handleVoid}
            disabled={loading || reason.length < 5}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Confirmar Anulación
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
