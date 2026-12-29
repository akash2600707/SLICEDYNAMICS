import { AsyncLocalStorage } from 'node:async_hooks'
import { parse, serialize, type SerializeOptions } from 'cookie'
function context(req: Request) {
  const jar = parse(req.headers.get('cookie') || '')
  const outgoing: string[] = []
  return {
    outgoing,
    getAll: () => Object.entries(jar).map(([name, value]) => ({ name, value })),
    set(name: string, value: string, options: SerializeOptions) {
      jar[name] = value
      outgoing.push(
        serialize(name, value, {
          ...options,
          httpOnly: true,
          secure: new URL(req.url).protocol === 'https:',
          sameSite: 'lax',
          path: '/',
        }),
      )
    },
  }
}
const storage = new AsyncLocalStorage<ReturnType<typeof context>>()
export const cookies = () => storage.getStore()!
export async function withCookies(req: Request, action: () => Promise<Response>) {
  const ctx = context(req)
  const response = await storage.run(ctx, action)
  const result = new Response(response.body, response)
  for (const cookie of ctx.outgoing) result.headers.append('Set-Cookie', cookie)
  result.headers.set('Cache-Control', 'private, no-store')
  return result
}
