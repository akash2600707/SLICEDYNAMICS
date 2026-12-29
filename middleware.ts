import { destination } from './lib/destination'
import { isAdmin } from '@/lib/portal'
import { authConfig } from '@/lib/supabase/config'
import { createServerClient, type SetAllCookies } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (pathname === '/' || pathname === '/filament' || pathname === '/login' || pathname === '/register') {
    if (request.method === 'POST' || !request.cookies.getAll().some(c => c.name.startsWith('sb-'))) {
      return NextResponse.next()
    }
  }
  const { url, key } = authConfig()
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    url, key,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet: Parameters<SetAllCookies>[0]) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()



  // Protected customer routes
  if (pathname.startsWith('/dashboard') || pathname.startsWith('/orders') || pathname.startsWith('/new-order')) {
    if (!user) {
      const login = new URL('/login', request.url)
      if (pathname === '/new-order') login.searchParams.set('next', request.nextUrl.searchParams.get('studio') === '1' ? 'studio' : 'order')
      if (pathname === '/dashboard' && request.nextUrl.searchParams.get('join') === '1') login.searchParams.set('next', 'partners')
      return NextResponse.redirect(login)
    }
  }

  // Protected admin routes
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    if (!user) {
      return NextResponse.redirect(new URL('/login?portal=admin', request.url))
    }
    // Role check happens in the page itself via server component
  }

  // Redirect logged-in users away from auth pages
  if ((pathname === '/login' || pathname === '/register') && user) {
    return NextResponse.redirect(new URL(isAdmin(user) || request.nextUrl.searchParams.get('portal') === 'admin' ? '/admin' : destination(request.nextUrl.searchParams.get('next')), request.url))
  }

  return supabaseResponse
}

export const config = {
  matcher: ['/((?!cad/|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
