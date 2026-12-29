import type { Prisma } from '@prisma/client'
import { prisma } from './prisma'
import type { Blueprint } from './blueprint'

export function setting(key: string, fallback = 0) {
  const n = Number(process.env[key] ?? fallback)
  return Number.isSafeInteger(n) && n > 0 && n <= 10000000 ? n : 0
}
export const enabled = () =>
  Boolean(process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_MODEL && setting('CLAUDE_CALLS_PER_DAY'))
export async function balance(owner: string, tx: Prisma.TransactionClient = prisma) {
  const [counts] = await tx.$queryRaw<{ used: number; spent: number; bought: number; printed: number }[]>`
    SELECT count(*) FILTER(WHERE NOT paid AND created>=date_trunc('month',now()))::int AS used,
    count(*) FILTER(WHERE paid)::int AS spent,
    (SELECT coalesce(sum(credits),0)::int FROM slice_private.sales WHERE owner=${owner} AND state='paid') AS bought,
    (SELECT count(*)::int FROM public.orders o JOIN public.quotes q ON q."orderId"=o.id WHERE o."userId"=${owner} AND o.status IN ('PAID','PRINTING','QC','SHIPPED','DELIVERED')
      AND q."paidAt">=date_trunc('month',now())) AS printed
    FROM slice_private.usage WHERE owner=${owner} AND (state='done' OR (state='pending' AND created>now()-interval '2 minutes'))`
  const free = Math.max(
    0,
    setting('STUDIO_FREE_CREDITS', 5) + counts.printed * setting('STUDIO_PRINT_BONUS', 2) - counts.used,
  )
  const paid = Math.max(0, counts.bought - counts.spent)
  return { free, paid, total: free + paid }
}
export type Version = { id: string; parent: string | null; spec: Blueprint; unlocked: boolean; created: Date }
export async function versions(owner: string) {
  return prisma.$queryRaw<Version[]>`
    SELECT d.id,d.parent,d.spec,d.created,
      (EXISTS(SELECT 1 FROM slice_private.sales s WHERE s.design=d.id AND s.owner=d.owner AND s.state='paid')
       OR EXISTS(SELECT 1 FROM slice_private.prints p JOIN public.orders o ON o.id=p.job WHERE p.design=d.id
       AND o."userId"=d.owner AND o.status IN ('PAID','PRINTING','QC','SHIPPED','DELIVERED'))) AS unlocked
    FROM slice_private.designs d WHERE d.owner=${owner} ORDER BY d.created DESC`
}
