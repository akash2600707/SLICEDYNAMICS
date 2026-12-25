import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'

const proposal=z.object({
  shape:z.enum(['spacer','block','cylinder']),
  sizes:z.array(z.number().min(.4).max(1000)).length(3),
  material:z.enum(['PLA','ABS','PETG','TPU','NYLON']),
  rationale:z.string().max(500),
})
export async function POST(req:Request){
  if(!req.headers.get('content-type')?.startsWith('application/json')) return new Response(null,{status:400})
  const {data:{user}}=await createClient().auth.getUser()
  if(!user) return new Response(null,{status:401})
  const {WORKERS_AI_TOKEN,WORKERS_AI_ACCOUNT}=process.env
  if(!WORKERS_AI_TOKEN||!WORKERS_AI_ACCOUNT) return new Response(null,{status:503})
  const input=z.object({prompt:z.string().trim().min(3).max(300)}).safeParse(await req.json().catch(()=>null))
  if(!input.success) return new Response(null,{status:400})
  try {
    const result=await fetch('https://api.cloudflare.com/client/v4/accounts/'+WORKERS_AI_ACCOUNT+'/ai/run/@cf/meta/llama-3.1-8b-instruct-fast',{
      method:'POST',headers:{Authorization:'Bearer '+WORKERS_AI_TOKEN,'Content-Type':'application/json'},redirect:'error',
      signal:AbortSignal.timeout(15000),body:JSON.stringify({max_tokens:250,messages:[
        {role:'system',content:'Suggest an FDM draft. Return ONLY valid JSON with keys shape (block, spacer or cylinder), sizes (three positive numbers in mm: width or diameter, depth or bore or 1 for cylinder, height), material (PLA, PETG, ABS, TPU or NYLON), rationale (explain choice and assumptions briefly, no engineering guarantees).'},
        {role:'user',content:input.data.prompt},
      ]}),
    })
    const json=(await result.json()).result.response
    return Response.json(proposal.parse(JSON.parse(json)),{headers:{'Cache-Control':'no-store'}})
  }catch{return new Response(null,{status:502})}
}
