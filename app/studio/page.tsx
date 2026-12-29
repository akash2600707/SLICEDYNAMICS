import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { isAdmin } from '@/lib/portal'
import Editor from './editor'

export default async function Studio() {
  const {
    data: { user },
  } = await createClient().auth.getUser()
  if (!user) redirect('/login?next=cad')
  if (isAdmin(user)) redirect('/admin')
  return <Editor />
}
