import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { getDailyReport } from '@/server/services/reports.service'
import { exportDailyReportExcel } from '@/lib/exports'
import { can } from '@/lib/permissions'
import type { UserRole } from '@prisma/client'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!can(session.user.role as UserRole, 'reports:export')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  const { searchParams } = req.nextUrl
  const date = searchParams.get('date') ?? new Date().toISOString().split('T')[0]
  const format = searchParams.get('format') ?? 'xlsx'

  const report = await getDailyReport(date)

  if (format === 'xlsx') {
    const buffer = exportDailyReportExcel(report)
    return new NextResponse(Buffer.from(buffer), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="reporte_diario_${date}.xlsx"`,
      },
    })
  }

  return NextResponse.json({ error: 'Formato no soportado' }, { status: 400 })
}
