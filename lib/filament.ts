import { z } from 'zod'
export const filamentMaterials = ['PLA','PETG','ABS','TPU','Other / unsure'] as const
const trimmed = (min:number,max:number) => z.string().trim().min(min).max(max)
export const enquirySchema = z.object({
  requestId:z.string().uuid(),
  name:trimmed(2,100),
  organisation:trimmed(2,150),
  email:z.string().trim().toLowerCase().email().max(254),
  city:trimmed(2,100),
  material:z.enum(filamentMaterials),
  monthlyKg:z.coerce.number().finite().min(0.5).max(10000),
  colours:trimmed(1,180),
  targetPrice:z.number().finite().min(50).max(50000).nullable(),
  timeframe:z.enum(['Exploring options','Within 30 days','1–3 months','Ongoing requirement']),
  notes:z.string().trim().max(800),
  consent:z.literal(true),
  website:z.string().max(0).optional()
}).strict()
export type Enquiry = z.infer<typeof enquirySchema>
