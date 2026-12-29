import { formatCurrency } from '@/lib/utils'
import type { usage } from '@/lib/usage'
export default function StudioUsage({stats}:{stats:Awaited<ReturnType<typeof usage>>}) {
  return (
    <section className="bg-white border p-6 rounded-2xl my-6">
      <h2 className="font-semibold text-xl">Design studio</h2>
      {stats ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-4">
          {Object.entries({
            'Claude calls today': stats.limit
              ? stats.calls + ' / ' + stats.limit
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
