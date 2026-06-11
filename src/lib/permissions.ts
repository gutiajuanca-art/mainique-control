// UserRole string literal type — mirrors Prisma enum without runtime dependency
type UserRole = 'ADMIN' | 'EMPLEADO'

type Permission =
  | 'users:create'
  | 'users:edit'
  | 'users:view'
  | 'users:toggle'
  | 'users:changeRole'
  | 'users:changePassword'
  | 'clients:create'
  | 'clients:edit'
  | 'clients:deactivate'
  | 'clients:view'
  | 'products:create'
  | 'products:edit'
  | 'products:view'
  | 'sales:create'
  | 'sales:createLegacy'
  | 'sales:edit'
  | 'sales:void'
  | 'sales:view'
  | 'credits:create'
  | 'credits:delete'
  | 'credits:view'
  | 'credits:payment:create'
  | 'credits:payment:void'
  | 'purchaseOrders:create'
  | 'purchaseOrders:edit'
  | 'purchaseOrders:view'
  | 'reports:view'
  | 'reports:export'
  | 'dailyClosure:create'
  | 'dailyClosure:view'
  | 'audit:view'
  | 'settings:view'
  | 'settings:edit'

const ADMIN_PERMISSIONS: Permission[] = [
  'users:create', 'users:edit', 'users:view', 'users:toggle', 'users:changeRole', 'users:changePassword',
  'clients:create', 'clients:edit', 'clients:deactivate', 'clients:view',
  'products:create', 'products:edit', 'products:view',
  'sales:create', 'sales:createLegacy', 'sales:edit', 'sales:void', 'sales:view',
  'credits:create', 'credits:delete', 'credits:view', 'credits:payment:create', 'credits:payment:void',
  'purchaseOrders:create', 'purchaseOrders:edit', 'purchaseOrders:view',
  'reports:view', 'reports:export',
  'dailyClosure:create', 'dailyClosure:view',
  'audit:view',
  'settings:view', 'settings:edit',
]

const EMPLEADO_PERMISSIONS: Permission[] = [
  'clients:view', 'clients:create', 'clients:edit',
  'products:view', 'products:create', 'products:edit',
  'sales:create', 'sales:edit', 'sales:view',
  'credits:create', 'credits:view', 'credits:payment:create',
  'purchaseOrders:create', 'purchaseOrders:edit', 'purchaseOrders:view',
]

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  ADMIN: ADMIN_PERMISSIONS,
  EMPLEADO: EMPLEADO_PERMISSIONS,
}

export function can(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false
}

export function requirePermission(role: UserRole, permission: Permission): void {
  if (!can(role, permission)) {
    throw new Error(`No tienes permisos para realizar esta acción: ${permission}`)
  }
}
