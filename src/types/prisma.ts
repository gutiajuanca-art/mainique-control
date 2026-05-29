// Enums duplicated from Prisma schema for frontend use
export enum UserRole {
  ADMIN = 'ADMIN',
  EMPLEADO = 'EMPLEADO',
}

export enum ProductType {
  COMBUSTIBLE = 'COMBUSTIBLE',
  ACEITE = 'ACEITE',
  REPUESTO = 'REPUESTO',
  OTRO = 'OTRO',
}

export enum ProductUnit {
  GALON = 'GALON',
  LITRO = 'LITRO',
  UNIDAD = 'UNIDAD',
  OTRO = 'OTRO',
}

export enum PaymentMethod {
  EFECTIVO = 'EFECTIVO',
  YAPE = 'YAPE',
  BCP = 'BCP',
  BBVA = 'BBVA',
  BANCO_NACION = 'BANCO_NACION',
  OTROS = 'OTROS',
  CREDITO = 'CREDITO',
  ORDEN_COMPRA = 'ORDEN_COMPRA',
}

export enum SaleStatus {
  ACTIVA = 'ACTIVA',
  ANULADA = 'ANULADA',
}

export enum CreditStatus {
  PENDIENTE = 'PENDIENTE',
  PARCIAL = 'PARCIAL',
  PAGADO = 'PAGADO',
  VENCIDO = 'VENCIDO',
  MOROSO = 'MOROSO',
}

export enum PurchaseOrderStatus {
  PENDIENTE = 'PENDIENTE',
  FACTURADA = 'FACTURADA',
  COBRADA = 'COBRADA',
  VENCIDA = 'VENCIDA',
  MOROSA = 'MOROSA',
}

export enum AuditAction {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
  LOGIN = 'LOGIN',
  LOGOUT = 'LOGOUT',
  VOID = 'VOID',
  PAYMENT = 'PAYMENT',
  CLOSURE = 'CLOSURE',
  ROLE_CHANGE = 'ROLE_CHANGE',
  STATUS_CHANGE = 'STATUS_CHANGE',
}
