import { prisma } from '@/lib/prisma'
import { setting, enabled } from '@/lib/studio'
export async function usage() {
  const [stats] = await prisma.$queryRaw<{ calls: number; failed: number; tokens: number; amount: number }[]>`
    SELECT count(*)::int AS calls, count(*) FILTER(WHERE state='failed')::int AS failed,
    coalesce(sum(tokens),0)::float8 AS tokens,
    (SELECT coalesce(sum(amount),0)::float8 FROM slice_private.sales WHERE state='paid') AS amount
    FROM slice_private.usage WHERE created>=date_trunc('day',now())`.catch(() => [])
  return stats ? { ...stats, limit: enabled() ? setting('CLAUDE_CALLS_PER_DAY') : 0 } : null
}
