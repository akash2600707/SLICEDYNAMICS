'use server'

import { createClient } from '@/lib/supabase/server'
import { AuthConfigError } from '@/lib/supabase/config'
import { authFailure, transportCode } from '@/lib/supabase/diagnostics'
import { z } from 'zod'

const credentials = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(1024),
  name: z.string().trim().min(1).max(120).optional(),
})

export async function authenticate(input: z.input<typeof credentials>) {
  const parsed = credentials.safeParse(input)
  if (!parsed.success) return { error: 'Check your email, password and name.' }

  const { email, password, name } = parsed.data
  let failure = ''
  try {
    const supabase = createClient(async (input, init) => {
      try {
        const response = await fetch(input, {
          ...init, cache: 'no-store', redirect: 'error',
          signal: init?.signal ?? AbortSignal.timeout(12000),
        })
        if (response.status >= 500) failure = 'UPSTREAM_' + response.status
        return response
      } catch (cause) {
        failure = transportCode(cause)
        throw new Error('Authentication request failed')
      }
    })
    const { data, error } = name === undefined
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { data: { name } } })

    if (error) {
      if (failure) return authFailure(failure)
      if (/api key/i.test(error.message)) return authFailure('KEY_REJECTED')
      if (!error.status || error.status >= 500) return authFailure('PROVIDER')
      return { error: error.message }
    }
    return { confirm: !data.session }
  } catch (cause) {
    return authFailure(cause instanceof AuthConfigError ? cause.message : failure || 'SERVER')
  }
}
