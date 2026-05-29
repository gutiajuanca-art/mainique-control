import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { getMonthlyReport } from '@/server/services/reports.service'
import { exportMonthlyReportExcel } from '@/lib/exports'
import { can } from '@/lib/permissions'
import type { UserRole } from '@prisma/client'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  if (!can(session.user.role as UserRole, 'reports:export')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 })
  }

  const { searchParams } = req.nextUrl
  const now = new Date()
  const year = parseInt(searchParams.get('year') ?? now.getFullYear().toString())
  const month = parseInt(searchParams.get('month') ?? (now.getMonth() + 1).toString())
  const format = searchParams.get('format') ?? 'xlsx'

  const report = await getMonthlyReport(year, month)

  if (format === 'xlsx') {
    const buffer = exportMonthlyReportExcel(report)
    return new NextResponse(Buffer.from(buffer), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="reporte_mensual_${year}_${month}.xlsx"`,
      },
    })
  }

  return NextResponse.json({ error: 'Formato no soportado' }, { status: 400 })
}
