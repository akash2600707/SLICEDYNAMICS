import { createClient } from '@/lib/supabase/server'
import { isAdmin } from '@/lib/portal'
import { z } from 'zod'
export async function GET(){
  const {data:{user}}=await createClient().auth.getUser()
  if(!user||!isAdmin(user)) return new Response(null,{status:403})
  const {MOONRAKER_URL,MOONRAKER_KEY,CF_ACCESS_CLIENT_ID,CF_ACCESS_CLIENT_SECRET}=process.env
  if(!MOONRAKER_URL?.startsWith('https://')||!MOONRAKER_KEY) return new Response(null,{status:503})
  try{
    const headers=new Headers({'X-Api-Key':MOONRAKER_KEY})
    if(CF_ACCESS_CLIENT_ID&&CF_ACCESS_CLIENT_SECRET){
      headers.set('CF-Access-Client-Id',CF_ACCESS_CLIENT_ID)
      headers.set('CF-Access-Client-Secret',CF_ACCESS_CLIENT_SECRET)
    }
    const response=await fetch(new URL('/printer/objects/query?extruder=temperature&heater_bed=temperature&print_stats=state&display_status=progress',MOONRAKER_URL),{headers,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)})
    const data=(await response.json()).result.status
    const temp=z.object({temperature:z.number()})
    return Response.json(z.object({extruder:temp,heater_bed:temp,print_stats:z.object({state:z.string()}),display_status:z.object({progress:z.number()})}).parse(data),{headers:{'Cache-Control':'no-store'}})
  }catch{return new Response(null,{status:502})}
}
