import { z } from 'zod'

export const kinds = ['plate', 'spacer', 'cylinder', 'block', 'tray', 'relief'] as const
export const filaments = ['PLA', 'PETG', 'TPU', 'ABS', 'NYLON'] as const
export const blueprint = z
  .object({
    shape: z.enum(kinds),
    width: z.number().min(2).max(1000),
    depth: z.number().min(2).max(1000),
    height: z.number().min(0.8).max(1000),
    hole: z.number().min(0.8).max(997),
    inset: z.number().min(0.8).max(500),
    material: z.enum(filaments),
    pixels: z.array(z.number().int().min(0).max(255)).length(4096).optional(),
  })
  .superRefine((p, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message })
    const min = Math.min(p.width, p.depth)
    if (p.shape === 'plate' && (p.inset - p.hole / 2 < 1 || min - 2 * p.inset - p.hole < 1))
      fail('Leave at least 1 mm between holes and the plate edges.')
    if (p.shape === 'spacer' && p.width - p.hole < 1.6) fail('Allow at least 0.8 mm around the bore.')
    if (p.shape === 'tray' && (2 * p.inset >= min || p.height - p.inset < 0.8))
      fail('Reduce the tray wall or increase the outside dimensions.')
    if (p.shape === 'relief' && (!p.pixels || p.height < 1.6))
      fail('Choose a photo and set the maximum thickness to at least 1.6 mm.')
    if (p.shape !== 'relief' && p.pixels) fail('Only photo reliefs use an image grid.')
  })
export type Blueprint = z.infer<typeof blueprint>
export const initial: Blueprint = {
  shape: 'plate',
  width: 100,
  depth: 60,
  height: 5,
  hole: 5,
  inset: 9,
  material: 'PETG',
}
export function dimensions(p: Blueprint) {
  return [p.width, ['spacer', 'cylinder'].includes(p.shape) ? p.width : p.depth, p.height]
}
export function cm3(p: Blueprint) {
  const [x, y, h] = dimensions(p)
  const r = p.inset
  switch (p.shape) {
    case 'plate':
      return ((x * y - Math.PI * p.hole ** 2) * h) / 1000
    case 'tray':
      return (x * y * h - (x - 2 * r) * (y - 2 * r) * (h - r)) / 1000
    case 'spacer':
    case 'cylinder':
      return (Math.PI * (x * x - (p.shape === 'spacer' ? p.hole ** 2 : 0)) * h) / 4000
    case 'relief':
      return (x * y * (0.8 + ((h - 0.8) * p.pixels!.reduce((a, b) => a + b, 0)) / 4096 / 255)) / 1000
    default:
      return (x * y * h) / 1000
  }
}
export function warnings(p: Blueprint) {
  const [x, y, h] = dimensions(p)
  const result: string[] = []
  if (x > 320 || y > 320 || h > 385)
    result.push('Outside the Neptune 4 Plus build volume in this orientation. Discuss splitting or rotating.')
  if (h > Math.min(x, y) * 3) result.push('Tall, narrow part. Check bed adhesion and orientation.')
  if (p.shape === 'plate' && p.hole < 3) result.push('Small bores may need drilling after printing.')
  if ((p.shape === 'tray' && p.inset < 1.2) || (p.shape === 'spacer' && p.width - p.hole < 2.4) || h < 1.2)
    result.push('Thin section. Review nozzle width and wall count.')
  if (['ABS', 'NYLON'].includes(p.material))
    result.push('Confirm enclosure, drying and material availability with staff.')
  return result
}
