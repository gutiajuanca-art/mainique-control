import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { getDailyReport } from '@/server/services/reports.service'
import { can } from '@/lib/permissions'
import type { UserRole } from '@prisma/client'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!can(session.user.role as UserRole, 'reports:view')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  const { searchParams } = req.nextUrl
  const date = searchParams.get('date') ?? new Date().toISOString().split('T')[0]

  const report = await getDailyReport(date)
  return NextResponse.json(report)
}
