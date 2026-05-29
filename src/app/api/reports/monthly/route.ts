import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { getMonthlyReport } from '@/server/services/reports.service'
import { can } from '@/lib/permissions'
import type { UserRole } from '@prisma/client'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!can(session.user.role as UserRole, 'reports:view')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  const { searchParams } = req.nextUrl
  const now = new Date()
  const year = parseInt(searchParams.get('year') ?? now.getFullYear().toString())
  const month = parseInt(searchParams.get('month') ?? (now.getMonth() + 1).toString())

  const report = await getMonthlyReport(year, month)
  return NextResponse.json(report)
}
