'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useSession } from 'next-auth/react'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  ShoppingCart,
  Users,
  CreditCard,
  Package,
  ClipboardList,
  BarChart3,
  Lock,
  Settings,
  Fuel,
  ChevronRight,
  ShieldCheck,
  Droplets,
  Receipt,
  DollarSign,
  Banknote,
} from 'lucide-react'

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'EMPLEADO'] },
  { href: '/ventas', label: 'Ventas', icon: ShoppingCart, roles: ['ADMIN', 'EMPLEADO'] },
  { href: '/clientes', label: 'Clientes', icon: Users, roles: ['ADMIN', 'EMPLEADO'] },
  { href: '/creditos', label: 'Créditos', icon: CreditCard, roles: ['ADMIN', 'EMPLEADO'] },
  { href: '/tanque', label: 'Tanque General', icon: Droplets, roles: ['ADMIN', 'EMPLEADO'] },
  { href: '/gastos', label: 'Gastos del Grifo', icon: Receipt, roles: ['ADMIN', 'EMPLEADO'] },
  { href: '/retiros', label: 'Retiros en Efectivo', icon: Banknote, roles: ['ADMIN', 'EMPLEADO'] },
  { href: '/ordenes-compra', label: 'Órdenes de Compra', icon: ClipboardList, roles: ['ADMIN', 'EMPLEADO'] },
  { href: '/productos', label: 'Productos', icon: Package, roles: ['ADMIN', 'EMPLEADO'] },
  { href: '/reportes', label: 'Reportes', icon: BarChart3, roles: ['ADMIN'] },
  { href: '/cierres', label: 'Cierres Diarios', icon: Lock, roles: ['ADMIN'] },
  { href: '/usuarios', label: 'Usuarios', icon: Settings, roles: ['ADMIN'] },
  { href: '/auditoria', label: 'Auditoría', icon: ShieldCheck, roles: ['ADMIN'] },
  { href: '/ingresos-externos', label: 'Ingresos Externos', icon: DollarSign, roles: ['ADMIN', 'EMPLEADO'] },
]

export function Sidebar() {
  const pathname = usePathname()
  const { data: session } = useSession()
  const role = session?.user?.role ?? 'EMPLEADO'

  const filtered = navItems.filter((item) => item.roles.includes(role))

  return (
    <aside className="hidden md:flex flex-col w-64 min-h-screen bg-slate-900 text-white border-r border-slate-800">
      <div className="flex items-center gap-3 px-6 py-5 border-b border-slate-800">
        <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-blue-600">
          <Fuel className="w-5 h-5 text-white" />
        </div>
        <div>
          <p className="font-semibold text-sm leading-tight">Mainique Control</p>
          <p className="text-xs text-slate-400">Grifo Mainique E.I.R.L.</p>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {filtered.map((item) => {
          const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href))
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors group',
                isActive
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              )}
            >
              <item.icon className="w-4 h-4 shrink-0" />
              <span className="flex-1">{item.label}</span>
              {isActive && <ChevronRight className="w-3 h-3" />}
            </Link>
          )
        })}
      </nav>

      <div className="px-4 py-3 border-t border-slate-800">
        <p className="text-xs text-slate-500 text-center">v1.0.0 — 2026</p>
      </div>
    </aside>
  )
}
