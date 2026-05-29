import Redis from 'ioredis'

const globalForRedis = globalThis as unknown as { redis: Redis }

export const redis =
  globalForRedis.redis ??
  new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379', {
    maxRetriesPerRequest: 3,
    lazyConnect: true,
  })

if (process.env.NODE_ENV !== 'production') globalForRedis.redis = redis

export const CACHE_KEYS = {
  DASHBOARD_SUMMARY: (date: string) => `dashboard:summary:${date}`,
  DAILY_REPORT: (date: string) => `report:daily:${date}`,
  MONTHLY_REPORT: (year: number, month: number) => `report:monthly:${year}:${month}`,
  ACTIVE_PRODUCTS: 'products:active',
  SYSTEM_SETTINGS: 'settings:all',
  LOGIN_ATTEMPTS: (email: string) => `login:attempts:${email}`,
} as const

export const CACHE_TTL = {
  DASHBOARD: 60,
  DAILY_REPORT: 300,
  MONTHLY_REPORT: 600,
  PRODUCTS: 3600,
  SETTINGS: 3600,
} as const

export async function cacheGet<T>(key: string): Promise<T | null> {
  try {
    const data = await redis.get(key)
    return data ? (JSON.parse(data) as T) : null
  } catch {
    return null
  }
}

export async function cacheSet(key: string, value: unknown, ttl: number): Promise<void> {
  try {
    await redis.setex(key, ttl, JSON.stringify(value))
  } catch {
    // Redis failures are non-fatal — PostgreSQL is the source of truth
  }
}

export async function cacheDel(...keys: string[]): Promise<void> {
  try {
    if (keys.length > 0) await redis.del(...keys)
  } catch {
    // Non-fatal
  }
}

export async function invalidateSalesCaches(date: Date): Promise<void> {
  const dateStr = date.toISOString().split('T')[0]
  const year = date.getFullYear()
  const month = date.getMonth() + 1
  await cacheDel(
    CACHE_KEYS.DASHBOARD_SUMMARY(dateStr),
    CACHE_KEYS.DAILY_REPORT(dateStr),
    CACHE_KEYS.MONTHLY_REPORT(year, month)
  )
}
