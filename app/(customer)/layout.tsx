import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { isAdmin } from '@/lib/portal'

export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  const { data: { user } } = await createClient().auth.getUser()
  if (!user) redirect('/login')
  if (isAdmin(user)) redirect('/admin')
  return children
}
