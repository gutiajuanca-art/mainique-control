import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { getDashboardSummary } from '@/server/services/reports.service'

export async function GET() {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const today = new Date().toISOString().split('T')[0]
  const summary = await getDashboardSummary(today)
  return NextResponse.json(summary)
}
