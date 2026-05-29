import NextAuth from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { redis, CACHE_KEYS } from '@/lib/redis'

const MAX_LOGIN_ATTEMPTS = 5
const LOCKOUT_DURATION = 15 * 60 // 15 minutes

export const { handlers, signIn, signOut, auth } = NextAuth({
  session: { strategy: 'jwt' },
  pages: {
    signIn: '/login',
  },
  providers: [
    Credentials({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Contraseña', type: 'password' },
      },
      async authorize(credentials) {
        const email = credentials?.email as string
        const password = credentials?.password as string

        if (!email || !password) return null

        // Rate limiting
        const attemptsKey = CACHE_KEYS.LOGIN_ATTEMPTS(email)
        const attempts = await redis.get(attemptsKey)
        if (attempts && parseInt(attempts) >= MAX_LOGIN_ATTEMPTS) {
          throw new Error('Cuenta bloqueada temporalmente. Intenta en 15 minutos.')
        }

        const user = await prisma.user.findUnique({
          where: { email },
          select: { id: true, name: true, email: true, passwordHash: true, role: true, isActive: true },
        })

        if (!user || !user.isActive) {
          await redis.incr(attemptsKey)
          await redis.expire(attemptsKey, LOCKOUT_DURATION)
          return null
        }

        const valid = await bcrypt.compare(password, user.passwordHash)
        if (!valid) {
          await redis.incr(attemptsKey)
          await redis.expire(attemptsKey, LOCKOUT_DURATION)
          return null
        }

        await redis.del(attemptsKey)

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.role = (user as { role: string }).role
      }
      return token
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string
        session.user.role = token.role as string
      }
      return session
    },
  },
})
