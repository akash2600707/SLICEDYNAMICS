import { z } from 'zod'
const amount = z.number().finite().min(0).max(10000000)
export const workshop = z.object({
  mode: z.enum(['Available','Maintenance','Offline']),
  rate: amount, setup: amount, margin: z.number().min(0).max(95),
  stock: z.array(z.object({ material:z.enum(['PLA','ABS','PETG','NYLON','TPU']), color:z.string().trim().min(1).max(60), grams:amount, kg:amount })).max(200),
})
export type Shop = z.infer<typeof workshop>
export function sliced(text:string) {
  const weight = text.match(/;\s*(?:total )?filament used \[g\]\s*[:=]\s*([\d.]+)/i)
  const elapsed = text.match(/;\s*(?:estimated printing time(?: \(normal mode\))?|model printing time|total estimated time)\s*[:=]\s*([^;\n]+)/i)
  const seconds = Number(text.match(/;TIME:(\d+)/)?.[1] || 0)
  const tokens = elapsed?.[1].matchAll(/(\d+)\s*([dhms])/gi)
  let duration = 0
  if (tokens) for (const [,n,u] of Array.from(tokens)) duration += Number(n)*({d:86400,h:3600,m:60,s:1}[u.toLowerCase()] || 0)
  return { grams:Number(weight?.[1] || 0), minutes:Math.ceil((duration || seconds)/60) }
}
export function batchCost(shop:Shop, index:number, grams:number, minutes:number) {
  const spool = shop.stock[index]
  if (!spool || !spool.kg || !shop.rate || !(grams>0 && minutes>0)) return null
  return Math.ceil((spool.kg*grams/1000 + shop.rate*minutes/60 + shop.setup)/(1-shop.margin/100))
}
