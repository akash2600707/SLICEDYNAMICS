import { prisma } from '@/lib/prisma'
import { setting, enabled } from '@/lib/studio'
import { formatCurrency } from '@/lib/utils'

export default async function StudioUsage() {
  const [stats] = await prisma.$queryRaw<{ calls: number; failed: number; tokens: number; amount: number }[]>`
    SELECT count(*)::int AS calls, count(*) FILTER(WHERE state='failed')::int AS failed,
    coalesce(sum(tokens),0)::float8 AS tokens,
    (SELECT coalesce(sum(amount),0)::float8 FROM slice_private.sales WHERE state='paid') AS amount
    FROM slice_private.usage WHERE created>=date_trunc('day',now())`.catch(() => [])
  return (
    <section className="bg-white border p-6 rounded-2xl my-6">
      <h2 className="font-semibold text-xl">Design studio</h2>
      {stats ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
          {Object.entries({
            'Claude calls today': enabled()
              ? stats.calls + ' / ' + setting('CLAUDE_CALLS_PER_DAY')
              : 'Offline',
            'Failed calls today': stats.failed,
            'Reported tokens today': stats.tokens,
            'Credits & exports · all time': formatCurrency(stats.amount / 100),
          }).map(([label, value]) => (
            <div key={label}>
              <p className="text-muted-foreground text-sm">{label}</p>
              <strong className="text-xl">{value}</strong>
            </div>
          ))}
        </div>
      ) : (
        <p>Studio metrics unavailable. Check the private database migration.</p>
      )}
    </section>
  )
}
