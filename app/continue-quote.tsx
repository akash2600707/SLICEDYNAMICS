'use client'
import { useEffect, useRef, useState } from 'react'
import type { SelectedModel } from './model-input'

export type Draft = { selection: SelectedModel, material:string, finish:string, color:string, quantity:number, infill:number }

export default function ContinueQuote({draft,className}:{draft:Draft,className:string}) {
  const [notice,setNotice] = useState('')
  const pending = useRef<()=>void>()
  useEffect(()=>()=>pending.current?.(),[])
  function start(){
    pending.current?.()
    const portal = new URL(process.env.NEXT_PUBLIC_PORTAL_ORIGIN || location.origin)
    const tab = window.open('/new-order?studio=1','_blank')
    if (!tab) {
      setNotice('Allow a new tab to transfer your model, or open the portal and select the file again.')
      return
    }
    setNotice('Keep this tab open while you sign in. Your file stays on this device until you choose to attach it.')
    function receive(event:MessageEvent){
      if(event.source!==tab || event.data!=='slice:ready' ||
        (event.origin!==location.origin && event.origin!==portal.origin)) return
      tab?.postMessage({type:'slice:draft',draft},event.origin)
      pending.current?.()
      setNotice('Continue in the client portal. Check the model dimensions before sending.')
    }
    window.addEventListener('message',receive)
    pending.current=()=>window.removeEventListener('message',receive)
  }
  return <>
    <button type="button" className={className} onClick={start}>Continue with this model →</button>
    {notice && <p role="status">{notice} <a className="underline" href="/new-order">Open portal separately</a></p>}
  </>
}
