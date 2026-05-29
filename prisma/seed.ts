import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'
import bcrypt from 'bcryptjs'

const pool = new Pool({ connectionString: process.env.DATABASE_URL })
const adapter = new PrismaPg(pool)
const prisma = new PrismaClient({ adapter })

async function main() {
  console.log('Seeding database...')

  const adminHash = await bcrypt.hash('Admin123456', 12)
  const admin = await prisma.user.upsert({
    where: { email: 'admin@mainique.local' },
    update: {},
    create: {
      name: 'Administrador',
      email: 'admin@mainique.local',
      passwordHash: adminHash,
      role: 'ADMIN',
      isActive: true,
    },
  })
  console.log('Admin user created:', admin.email)

  const products = [
    { name: 'Gasolina Regular', type: 'COMBUSTIBLE' as const, unit: 'GALON' as const, price: 14.5 },
    { name: 'Gasolina Premium', type: 'COMBUSTIBLE' as const, unit: 'GALON' as const, price: 16.8 },
    { name: 'Diesel B5', type: 'COMBUSTIBLE' as const, unit: 'GALON' as const, price: 13.9 },
    { name: 'Aceite Multigrado 15W-40', type: 'ACEITE' as const, unit: 'UNIDAD' as const, price: 45.0 },
    { name: 'Aceite Semisintético 10W-30', type: 'ACEITE' as const, unit: 'UNIDAD' as const, price: 65.0 },
    { name: 'Filtro de Aceite', type: 'REPUESTO' as const, unit: 'UNIDAD' as const, price: 25.0 },
    { name: 'Filtro de Aire', type: 'REPUESTO' as const, unit: 'UNIDAD' as const, price: 35.0 },
  ]

  for (const p of products) {
    const existing = await prisma.product.findFirst({ where: { name: p.name } })
    if (!existing) {
      await prisma.product.create({ data: p })
      console.log('Product created:', p.name)
    }
  }

  const settings = [
    { key: 'company_name', value: 'Grifo Mainique E.I.R.L.' },
    { key: 'company_ruc', value: '20601234567' },
    { key: 'company_address', value: 'Av. Principal 123, Cusco' },
    { key: 'company_phone', value: '084-123456' },
    { key: 'credit_overdue_days', value: '0' },
    { key: 'credit_delinquent_days', value: '30' },
  ]

  for (const s of settings) {
    await prisma.systemSetting.upsert({
      where: { key: s.key },
      update: { value: s.value },
      create: s,
    })
  }
  console.log('Settings seeded.')
  console.log('Seed complete.')
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
