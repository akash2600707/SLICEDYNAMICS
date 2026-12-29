import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { AsyncLocalStorage } from 'node:async_hooks'

type Scope = { db?: PrismaClient }
const requests = new AsyncLocalStorage<Scope>()
const local: Scope = {}

function connection() {
  const scope = requests.getStore() ?? local
  if (!scope.db) {
    const connectionString = process.env.DATABASE_URL
    if (!connectionString) throw Error('DATABASE_URL missing')
    const adapter = new PrismaPg({ connectionString, max: 1, connectionTimeoutMillis: 8000 })
    scope.db = new PrismaClient({ adapter })
  }
  return scope.db
}

// Cloudflare sockets belong to a single request. Don't cache pools across requests.
export function withDatabase<T>(work: () => Promise<T>) {
  const scope: Scope = {}
  return requests.run(scope, async () => {
    try {
      return await work()
    } finally {
      await scope.db?.$disconnect()
    }
  })
}
export const prisma = new Proxy({} as PrismaClient, {
  get(_, key) {
    const db = connection()
    const value = Reflect.get(db, key)
    return typeof value === 'function' ? value.bind(db) : value
  },
})
