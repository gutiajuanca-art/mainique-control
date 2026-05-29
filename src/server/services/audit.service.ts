import { AuditAction } from '@prisma/client'
import { prisma } from '@/lib/prisma'

interface AuditParams {
  userId: string
  action: AuditAction
  entity: string
  entityId: string
  oldValues?: Record<string, string | number | boolean | null>
  newValues?: Record<string, string | number | boolean | null>
  ipAddress?: string
  userAgent?: string
}

export async function createAuditLog(params: AuditParams): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: params.userId,
        action: params.action,
        entity: params.entity,
        entityId: params.entityId,
        oldValues: params.oldValues ?? undefined,
        newValues: params.newValues ?? undefined,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      },
    })
  } catch {
    // Audit failures must not break main operations
  }
}
