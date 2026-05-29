'use client'

import { useEffect, useState, useCallback } from 'react'
import { format } from 'date-fns'
import { Lock, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

const fmt = (n: number) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(n)

interface Closure {
  id: string; date: string; totalSales: number; totalCash: number
  totalYape: number; totalBcp: number; totalBbva: number; totalBancoNacion: number
  totalCredits: number; totalVoided: number
  createdBy: { name: string }
}

export default function CierresPage() {
  const [closures, setClosures] = useState<Closure[]>([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [showNew, setShowNew] = useState(false)

  const fetchClosures = useCallback(async () => {
    setLoading(true)
    const res = await fetch('/api/closures?pageSize=30')
    const data = await res.json()
    setClosures(data.closures ?? [])
    setTotal(data.total ?? 0)
    setLoading(false)
  }, [])

  useEffect(() => { fetchClosures() }, [fetchClosures])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Cierres Diarios</h1>
          <p className="text-muted-foreground text-sm">{total} cierres registrados</p>
        </div>
        <Button onClick={() => setShowNew(true)}>
          <Lock className="mr-2 h-4 w-4" />Cerrar Día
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
                  <th className="py-3 pr-4 font-medium">Fecha</th>
                  <th className="py-3 pr-4 font-medium text-right">Total Ventas</th>
                  <th className="py-3 pr-4 font-medium text-right">Efectivo</th>
                  <th className="py-3 pr-4 font-medium text-right">Yape</th>
                  <th className="py-3 pr-4 font-medium text-right">BCP</th>
                  <th className="py-3 pr-4 font-medium text-right">Créditos</th>
                  <th className="py-3 pr-4 font-medium text-right">Anuladas</th>
                  <th className="py-3 font-medium">Cerrado por</th>
                </tr>
              </thead>
              <tbody>
                {closures.length === 0 ? (
                  <tr><td colSpan={8} className="text-center py-8 text-muted-foreground">No hay cierres registrados</td></tr>
                ) : closures.map(c => (
                  <tr key={c.id} className="border-b last:border-0 hover:bg-muted/30">
                    <td className="py-3 pr-4 font-medium">{format(new Date(c.date), 'dd/MM/yyyy')}</td>
                    <td className="py-3 pr-4 text-right font-semibold text-green-700">{fmt(c.totalSales)}</td>
                    <td className="py-3 pr-4 text-right">{fmt(c.totalCash)}</td>
                    <td className="py-3 pr-4 text-right">{fmt(c.totalYape)}</td>
                    <td className="py-3 pr-4 text-right">{fmt(c.totalBcp)}</td>
                    <td className="py-3 pr-4 text-right">{fmt(c.totalCredits)}</td>
                    <td className="py-3 pr-4 text-right text-red-600">{fmt(c.totalVoided)}</td>
                    <td className="py-3 text-muted-foreground">{c.createdBy.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {showNew && (
        <NewClosureDialog
          onClose={() => setShowNew(false)}
          onSuccess={() => { setShowNew(false); fetchClosures(); toast.success('Cierre registrado correctamente') }}
        />
      )}
    </div>
  )
}

function NewClosureDialog({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async () => {
    setLoading(true)
    const res = await fetch('/api/closures', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ date, notes }),
    })
    setLoading(false)
    if (res.ok) onSuccess()
    else { const e = await res.json(); toast.error(e.error) }
  }

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5 text-red-600" />
            Cerrar el Día
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            Al cerrar el día, las ventas quedarán bloqueadas para edición normal. Solo el ADMIN puede realizar correcciones posteriores.
          </p>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Fecha a cerrar *</Label>
            <Input type="date" min={new Date().toISOString().split('T')[0]} value={date} onChange={e => setDate(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Notas</Label>
            <Input placeholder="Observaciones del cierre..." value={notes} onChange={e => setNotes(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button className="bg-red-600 hover:bg-red-700" onClick={handleSubmit} disabled={loading}>
            {loading ? 'Cerrando...' : 'Confirmar Cierre'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
