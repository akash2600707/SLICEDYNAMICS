'use client'
import { useState,useEffect } from 'react'
import { useSession,Waiting } from '../session'
import Editor from './editor'

function PrivateStudio(){
  const {user,error}=useSession('cad')
  return user?<Editor/>:<Waiting error={error}/>
}
export default function Studio(){
  const [privateMode,choose]=useState<boolean>()
  useEffect(()=>{
    const p=new URLSearchParams(location.search)
    choose(p.has('account')||p.has('payment')||p.has('version'))
  },[])
  if(privateMode===undefined)return <p>Loading studio…</p>
  return privateMode?<PrivateStudio/>:<Editor guest/>
}
