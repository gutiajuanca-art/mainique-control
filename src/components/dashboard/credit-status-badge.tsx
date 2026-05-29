import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

type CreditStatus = 'PENDIENTE' | 'PARCIAL' | 'PAGADO' | 'VENCIDO' | 'MOROSO'
type SaleStatus = 'ACTIVA' | 'ANULADA'
type OrderStatus = 'PENDIENTE' | 'FACTURADA' | 'COBRADA' | 'VENCIDA' | 'MOROSA'

const creditStatusConfig: Record<CreditStatus, { label: string; className: string }> = {
  PENDIENTE: { label: 'Pendiente', className: 'bg-yellow-100 text-yellow-800 border-yellow-200' },
  PARCIAL: { label: 'Parcial', className: 'bg-blue-100 text-blue-800 border-blue-200' },
  PAGADO: { label: 'Pagado', className: 'bg-green-100 text-green-800 border-green-200' },
  VENCIDO: { label: 'Vencido', className: 'bg-orange-100 text-orange-800 border-orange-200' },
  MOROSO: { label: 'Moroso', className: 'bg-red-100 text-red-800 border-red-200' },
}

const saleStatusConfig: Record<SaleStatus, { label: string; className: string }> = {
  ACTIVA: { label: 'Activa', className: 'bg-green-100 text-green-800 border-green-200' },
  ANULADA: { label: 'Anulada', className: 'bg-red-100 text-red-800 border-red-200' },
}

const orderStatusConfig: Record<OrderStatus, { label: string; className: string }> = {
  PENDIENTE: { label: 'Pendiente', className: 'bg-yellow-100 text-yellow-800 border-yellow-200' },
  FACTURADA: { label: 'Facturada', className: 'bg-blue-100 text-blue-800 border-blue-200' },
  COBRADA: { label: 'Cobrada', className: 'bg-green-100 text-green-800 border-green-200' },
  VENCIDA: { label: 'Vencida', className: 'bg-orange-100 text-orange-800 border-orange-200' },
  MOROSA: { label: 'Morosa', className: 'bg-red-100 text-red-800 border-red-200' },
}

export function CreditStatusBadge({ status }: { status: CreditStatus }) {
  const config = creditStatusConfig[status]
  return <Badge className={cn('border font-medium', config.className)}>{config.label}</Badge>
}

export function SaleStatusBadge({ status }: { status: SaleStatus }) {
  const config = saleStatusConfig[status]
  return <Badge className={cn('border font-medium', config.className)}>{config.label}</Badge>
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const config = orderStatusConfig[status]
  return <Badge className={cn('border font-medium', config.className)}>{config.label}</Badge>
}

export function PaymentMethodBadge({ method }: { method: string }) {
  const methodLabels: Record<string, string> = {
    EFECTIVO: 'Efectivo',
    YAPE: 'Yape',
    BCP: 'BCP',
    BBVA: 'BBVA',
    BANCO_NACION: 'Banco Nación',
    OTROS: 'Otros',
    CREDITO: 'Crédito',
    ORDEN_COMPRA: 'Orden de Compra',
  }
  return <Badge variant="outline">{methodLabels[method] ?? method}</Badge>
}
