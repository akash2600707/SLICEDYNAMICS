'use server'

import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'

const credentials = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(1024),
  name: z.string().trim().min(1).max(120).optional(),
})

const unavailable = 'Account service unavailable. Please try again later.'

export async function authenticate(input: z.input<typeof credentials>) {
  const parsed = credentials.safeParse(input)
  if (!parsed.success) return { error: 'Check your email, password and name.' }

  const { email, password, name } = parsed.data
  try {
    const supabase = createClient()
    const { data, error } = name === undefined
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { data: { name } } })

    if (error) {
      if (!error.status || error.status >= 500 || /fetch|network|api key/i.test(error.message)) {
        console.error('Supabase auth unavailable', error.status, error.code)
        return { error: unavailable }
      }
      return { error: error.message }
    }
    return { confirm: !data.session }
  } catch {
    return { error: unavailable }
  }
}
