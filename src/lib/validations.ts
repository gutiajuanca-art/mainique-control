import { z } from 'zod'

// ─── User Schemas ──────────────────────────────────────────────────────────

export const createUserSchema = z.object({
  name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(100),
  email: z.string().email('Email inválido'),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
  role: z.enum(['ADMIN', 'EMPLEADO']),
})

export const updateUserSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  email: z.string().email().optional(),
  role: z.enum(['ADMIN', 'EMPLEADO']).optional(),
  isActive: z.boolean().optional(),
})

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Ingresa tu contraseña actual'),
  newPassword: z.string().min(8, 'La nueva contraseña debe tener al menos 8 caracteres'),
})

export const loginSchema = z.object({
  email: z.string().email('Email inválido'),
  password: z.string().min(1, 'Ingresa tu contraseña'),
})

// ─── Client Schemas ────────────────────────────────────────────────────────

export const createClientSchema = z.discriminatedUnion('clientType', [
  z.object({
    clientType: z.literal('persona'),
    name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(200),
    dni: z.string().length(8, 'El DNI debe tener 8 dígitos'),
    ruc: z.string().length(11).optional().or(z.literal('')),
    phone: z.string().max(9).optional().or(z.literal('')),
    email: z.string().email().optional().or(z.literal('')),
    address: z.string().max(300).optional().or(z.literal('')),
    notes: z.string().max(500).optional().or(z.literal('')),
  }),
  z.object({
    clientType: z.literal('entidad'),
    name: z.string().min(2, 'El nombre de la entidad debe tener al menos 2 caracteres').max(200),
    ruc: z.string().length(11, 'El RUC debe tener 11 dígitos'),
    dni: z.string().length(8).optional().or(z.literal('')),
    phone: z.string().max(9).optional().or(z.literal('')),
    email: z.string().email().optional().or(z.literal('')),
    address: z.string().max(300).optional().or(z.literal('')),
    notes: z.string().max(500).optional().or(z.literal('')),
  }),
])

export const updateClientSchema = z.object({
  name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(200).optional(),
  clientType: z.enum(['persona', 'entidad']).optional(),
  dni: z.string().length(8, 'El DNI debe tener 8 dígitos').nullable().optional().or(z.literal('')),
  ruc: z.string().length(11, 'El RUC debe tener 11 dígitos').nullable().optional().or(z.literal('')),
  phone: z.string().max(9).nullable().optional().or(z.literal('')),
  email: z.string().email().nullable().optional().or(z.literal('')),
  address: z.string().max(300).nullable().optional().or(z.literal('')),
  notes: z.string().max(500).nullable().optional().or(z.literal('')),
  isActive: z.boolean().optional(),
})

// ─── Product Schemas ───────────────────────────────────────────────────────

const PRODUCT_CATEGORIES = ['Aceites', 'Repuestos', 'Lubricantes', 'Limpieza', 'Aditivos', 'Otros'] as const

export const createProductSchema = z.object({
  name: z.string().min(2).max(100),
  type: z.enum(['COMBUSTIBLE', 'ACEITE', 'REPUESTO', 'OTRO']),
  unit: z.enum(['GALON', 'LITRO', 'UNIDAD', 'OTRO']),
  price: z.number().positive('El precio debe ser mayor a 0'),
  category: z.enum(PRODUCT_CATEGORIES).optional().nullable(),
  fuelCategory: z.enum(['REGULAR', 'PREMIUM', 'DIESEL']).optional().nullable(),
  stockQty: z.number().min(0).optional().nullable(),
})

export const updateProductSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  price: z.number().positive().optional(),
  isActive: z.boolean().optional(),
  category: z.enum(PRODUCT_CATEGORIES).optional().nullable(),
  fuelCategory: z.enum(['REGULAR', 'PREMIUM', 'DIESEL']).optional().nullable(),
  stockQty: z.number().min(0).optional().nullable(),
})

// ─── Inline Client Schema (auto-create from sale form) ────────────────────

export const inlineClientSchema = z.object({
  clientType: z.enum(['persona', 'entidad']).optional(),
  name: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(200),
  dni: z.string().length(8, 'El DNI debe tener 8 dígitos').optional().or(z.literal('')),
  ruc: z.string().length(11, 'El RUC debe tener 11 dígitos').optional().or(z.literal('')),
  phone: z.string().max(9, 'El celular debe tener máximo 9 dígitos').optional().or(z.literal('')),
})

// ─── Sale Schemas ──────────────────────────────────────────────────────────

export const saleItemSchema = z.object({
  productId: z.string().min(1, 'Selecciona un producto'),
  quantity: z.number().positive('La cantidad debe ser mayor a 0'),
  unitPrice: z.number().positive('El precio debe ser mayor a 0'),
  inputMode: z.enum(['gallons', 'soles']),
  inputValue: z.number().positive('El valor debe ser mayor a 0'),
})

export const createSaleSchema = z.object({
  date: z.string().optional(),
  paymentMethod: z.enum(['EFECTIVO', 'YAPE', 'BCP', 'BBVA', 'BANCO_NACION', 'OTROS', 'CREDITO', 'ORDEN_COMPRA']),
  clientId: z.string().optional().or(z.literal('')),
  observation: z.string().max(500).optional().or(z.literal('')),
  items: z.array(saleItemSchema).min(1, 'Agrega al menos un producto'),
  discount: z.number().min(0).optional(),
  promisedPaymentDate: z.string().optional(),
  creditNotes: z.string().max(500).optional().or(z.literal('')),
  institutionName: z.string().optional().or(z.literal('')),
  orderNumber: z.string().optional().or(z.literal('')),
  orderDate: z.string().optional(),
  ruc: z.string().optional().or(z.literal('')),
  advancePayment: z.number().min(0).optional(),
  advancePaymentMethod: z.enum(['EFECTIVO', 'YAPE', 'BCP', 'BBVA', 'BANCO_NACION', 'OTROS']).optional(),
  clientData: inlineClientSchema.optional(),
  registerClient: z.boolean().optional(),
  isLegacy: z.boolean().optional(),
})

export const voidSaleSchema = z.object({
  saleId: z.string().min(1),
  reason: z.string().min(5, 'El motivo debe tener al menos 5 caracteres').max(500),
})

// ─── Credit Schemas ────────────────────────────────────────────────────────

export const registerPaymentSchema = z.object({
  creditId: z.string().min(1),
  amount: z.number().positive('El monto debe ser mayor a 0'),
  paymentMethod: z.enum(['EFECTIVO', 'YAPE', 'BCP', 'BBVA', 'BANCO_NACION', 'OTROS']),
  paymentDate: z.string().optional(),
  notes: z.string().max(500).optional().or(z.literal('')),
})

export const voidPaymentSchema = z.object({
  paymentId: z.string().min(1),
  reason: z.string().min(5).max(500),
})

// ─── Purchase Order Schemas ────────────────────────────────────────────────

export const createPurchaseOrderSchema = z.object({
  clientId: z.string().min(1, 'Selecciona un cliente'),
  institutionName: z.string().min(2, 'Ingresa el nombre de la institución').max(200),
  ruc: z.string().length(11).optional().or(z.literal('')),
  orderNumber: z.string().min(1, 'Ingresa el número de orden').max(100),
  orderDate: z.string().min(1, 'Selecciona la fecha de la orden'),
  estimatedPaymentDate: z.string().optional(),
  amount: z.number().positive('El monto debe ser mayor a 0'),
  gallons: z.number().positive().optional(),
  notes: z.string().max(500).optional().or(z.literal('')),
})

export const updatePurchaseOrderSchema = z.object({
  status: z.enum(['PENDIENTE', 'FACTURADA', 'COBRADA', 'VENCIDA', 'MOROSA']).optional(),
  notes: z.string().max(500).optional(),
  fileUrl: z.string().url().optional().or(z.literal('')),
  estimatedPaymentDate: z.string().optional(),
  institutionName: z.string().min(2).max(200).optional(),
  orderNumber: z.string().min(1).max(100).optional(),
  amount: z.number().positive().optional(),
  gallons: z.number().positive().optional().nullable(),
  orderDate: z.string().optional(),
})

// ─── Expense Schema ────────────────────────────────────────────────────────

export const createExpenseSchema = z.object({
  amount: z.number().positive('El monto debe ser mayor a 0'),
  description: z.string().min(2, 'Ingresa el motivo').max(300),
  date: z.string().optional(),
  expenseType: z.enum(['DINERO', 'GALONES']).optional(),
  gallons: z.number().positive().optional(),
  productId: z.string().optional().or(z.literal('')),
  notes: z.string().max(500).optional().or(z.literal('')),
})

export const updateExpenseSchema = z.object({
  description: z.string().min(2).max(300).optional(),
  amount: z.number().positive().optional(),
  date: z.string().optional(),
  notes: z.string().max(500).optional().or(z.literal('')),
})

export const updateSaleSchema = z.object({
  date: z.string().optional(),
  discount: z.number().min(0).optional(),
  observation: z.string().max(500).optional().or(z.literal('')),
  clientId: z.string().optional().or(z.literal('')),
  paymentMethod: z.enum(['EFECTIVO', 'YAPE', 'BCP', 'BBVA', 'BANCO_NACION', 'OTROS', 'CREDITO', 'ORDEN_COMPRA']).optional(),
})

// ─── Fuel Stock Schema ─────────────────────────────────────────────────────

export const updateFuelStockSchema = z.object({
  productId: z.string().min(1),
  gallons: z.number().positive('Los galones deben ser mayores a 0'),
  notes: z.string().max(300).optional().or(z.literal('')),
  date: z.string().optional().or(z.literal('')),
  override: z.boolean().optional(),
})

// ─── External Income Schema ────────────────────────────────────────────────

export const createExternalIncomeSchema = z.object({
  nombre: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(200),
  celular: z.string().max(15).optional().or(z.literal('')),
  fechaElegible: z.string().optional().or(z.literal('')),
  monto: z.number().min(0).optional().default(0),
  notes: z.string().max(500).optional().or(z.literal('')),
})

export const payExternalIncomeSchema = z.object({
  amount: z.number().positive('El monto debe ser mayor a 0'),
})

// ─── Cash Withdrawal Schema ────────────────────────────────────────────────

export const DEPOSIT_METHODS = ['YAPE', 'BCP', 'BBVA', 'BANCO_NACION', 'OTROS'] as const
export type DepositMethod = typeof DEPOSIT_METHODS[number]

export const createCashWithdrawalSchema = z.object({
  amount: z.number().positive('El monto debe ser mayor a 0'),
  depositMethod: z.enum(DEPOSIT_METHODS).default('YAPE'),
  notes: z.string().max(300).optional().or(z.literal('')),
  date: z.string().optional(),
})

export const updateCashWithdrawalSchema = z.object({
  amount: z.number().positive('El monto debe ser mayor a 0').optional(),
  depositMethod: z.enum(DEPOSIT_METHODS).optional(),
  notes: z.string().max(300).optional().or(z.literal('')),
  date: z.string().optional(),
})

// ─── Daily Closure Schema ──────────────────────────────────────────────────

export const createClosureSchema = z.object({
  date: z.string().min(1, 'Selecciona la fecha'),
  notes: z.string().max(500).optional().or(z.literal('')),
})

// Types
export type CreateUserInput = z.infer<typeof createUserSchema>
export type UpdateUserInput = z.infer<typeof updateUserSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type CreateClientInput = z.infer<typeof createClientSchema>
export type CreateProductInput = z.infer<typeof createProductSchema>
export type CreateSaleInput = z.infer<typeof createSaleSchema>
export type RegisterPaymentInput = z.infer<typeof registerPaymentSchema>
export type CreatePurchaseOrderInput = z.infer<typeof createPurchaseOrderSchema>
