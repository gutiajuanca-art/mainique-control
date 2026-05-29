import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { getClientStatement } from '@/server/services/credits.service'

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const { id } = await params
  const statement = await getClientStatement(id)
  return NextResponse.json(statement)
}
