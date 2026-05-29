import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import type { LucideIcon } from 'lucide-react'

interface StatCardProps {
  title: string
  value: string | number
  subtitle?: string
  icon: LucideIcon
  iconColor?: string
  trend?: { value: number; label: string }
  variant?: 'default' | 'warning' | 'danger' | 'success'
}

const variantStyles = {
  default: { card: '', icon: 'bg-blue-50 text-blue-600' },
  warning: { card: 'border-yellow-200', icon: 'bg-yellow-50 text-yellow-600' },
  danger: { card: 'border-red-200', icon: 'bg-red-50 text-red-600' },
  success: { card: 'border-green-200', icon: 'bg-green-50 text-green-600' },
}

export function StatCard({ title, value, subtitle, icon: Icon, variant = 'default' }: StatCardProps) {
  const styles = variantStyles[variant]

  return (
    <Card className={cn('transition-shadow hover:shadow-md', styles.card)}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <div className={cn('p-2 rounded-lg', styles.icon)}>
          <Icon className="h-4 w-4" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value}</div>
        {subtitle && <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>}
      </CardContent>
    </Card>
  )
}
