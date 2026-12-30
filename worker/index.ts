import { withCookies } from './headers'
import { withDatabase } from '../lib/prisma'
import * as account from '../app/api/account/route'
import * as session from '../app/api/session/route'
import * as signout from '../app/api/auth/signout/route'
import * as designer from '../app/api/designer/route'
import * as dispatch from '../app/api/dispatch/route'
import * as invoice from '../app/api/invoice/route'
import * as models from '../app/api/models/route'
import * as operations from '../app/api/operations/route'
import * as orders from '../app/api/orders/route'
import * as payment from '../app/api/payment/route'
import * as quotes from '../app/api/quotes/route'
import * as store from '../app/api/store/route'
import * as studio from '../app/api/studio/route'
import * as telemetry from '../app/api/telemetry/route'
import * as workshop from '../app/api/workshop/route'
import * as filament from '../app/api/filament/route'

const routes = {
  account,
  session,
  'auth/signout': signout,
  designer,
  dispatch,
  invoice,
  models,
  operations,
  orders,
  payment,
  quotes,
  store,
  studio,
  telemetry,
  workshop,
  filament,
}
export default {
  async fetch(req: Request, env: { ASSETS: { fetch: (req: Request) => Promise<Response> }; SLICE_PREVIEW_MODE?: string }) {
    const url = new URL(req.url)
    if (url.hostname === "slicedynamics.in") {
      return Response.redirect("https://slicedynamics.com" + url.pathname + url.search, 301)
    }
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req)
    // A preview without an isolated backend must not call production services.
    if (env.SLICE_PREVIEW_MODE === '1' || url.hostname.endsWith('.a.slicedynamics.com')) {
      return Response.json({ error: 'Visual preview only; live services are disabled.' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } })
    }
    const name = url.pathname.slice(5)
    if (!Object.hasOwn(routes, name)) return new Response(null, { status: 404 })
    const route = routes[name as keyof typeof routes]
    if (!['GET', 'POST', 'PATCH', 'PUT'].includes(req.method) || !Object.hasOwn(route, req.method))
      return new Response(null, { status: 405 })
    const origin = req.headers.get('origin')
    if (origin && origin !== url.origin && req.method !== 'GET') return new Response(null, { status: 403 })
    const handler = Reflect.get(route, req.method) as (request: Request) => Promise<Response>
    try {
      return await withCookies(req, () => withDatabase(() => handler(req)))
    } catch {
      return Response.json(
        { error: 'Service unavailable. Check the Cloudflare Worker settings.' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } },
      )
    }
  },
}
