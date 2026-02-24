import { createServerClient } from '@supabase/ssr'
import { createClient } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet: Array<{ name: string; value: string; options?: any }>) {
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value))
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Protéger les pages qui requièrent une session (RLS bloque l'accès anonyme)
  const protectedPaths = ["/", "/dashboard", "/admin", "/settings", "/staff", "/department", "/report", "/onboarding"]
  const isProtected = protectedPaths.some((p) =>
    p === "/" ? request.nextUrl.pathname === "/" : request.nextUrl.pathname.startsWith(p)
  )

  if (isProtected && !user) {
    const url = request.nextUrl.clone()
    url.pathname = "/login"
    return NextResponse.redirect(url)
  }

  // Compte ou golf désactivé : redirection vers page dédiée (sauf pour /login et /compte-suspendu)
  const path = request.nextUrl.pathname
  if (user && path !== "/login" && path !== "/compte-suspendu" && !path.startsWith("/api/") && !path.startsWith("/legal/")) {
    const adminForSuspend = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )
    const { data: profile } = await adminForSuspend
      .from("profiles")
      .select("role, golf_id, is_active")
      .eq("id", user.id)
      .single()

    if (profile && profile.is_active === false) {
      const url = request.nextUrl.clone()
      url.pathname = "/compte-suspendu"
      return NextResponse.redirect(url)
    }

    if (profile?.role === "manager" && profile.golf_id) {
      const { data: golf } = await adminForSuspend
        .from("golfs")
        .select("is_active")
        .eq("id", profile.golf_id)
        .single()
      if (golf && golf.is_active === false) {
        const url = request.nextUrl.clone()
        url.pathname = "/compte-suspendu"
        return NextResponse.redirect(url)
      }
    }
  }

  // Super-admin : uniquement /admin, jamais le reste de l'app
  const adminOnlyPaths = ["/", "/dashboard", "/settings", "/staff", "/department", "/report", "/onboarding"]
  const isAdminOnlyPath = adminOnlyPaths.some((p) =>
    p === "/" ? request.nextUrl.pathname === "/" : request.nextUrl.pathname.startsWith(p)
  )
  if (user && isAdminOnlyPath) {
    const adminForProfile = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )
    const { data: profile } = await adminForProfile
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single()
    if (profile?.role === "super-admin") {
      const url = request.nextUrl.clone()
      url.pathname = "/admin"
      url.search = ""
      return NextResponse.redirect(url)
    }
  }

  // Manager sur /admin* (sauf /admin/configuration et /admin/settings) -> /
  const isManagerAllowedAdminPath =
    path === "/admin/configuration" || path.startsWith("/admin/configuration/") ||
    path === "/admin/settings" || path.startsWith("/admin/settings/")
  const isAdminManagerBlocked = path.startsWith("/admin") && !isManagerAllowedAdminPath
  if (user && isAdminManagerBlocked) {
    const admin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )
    const { data: profile } = await admin
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single()
    if (!profile || profile.role !== "super-admin") {
      const url = request.nextUrl.clone()
      url.pathname = "/"
      return NextResponse.redirect(url)
    }
  }

  // Rediriger les utilisateurs connectés depuis /login selon leur rôle
  if (request.nextUrl.pathname === "/login") {
    if (user) {
      const adminForLogin = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!,
        { auth: { autoRefreshToken: false, persistSession: false } }
      )
      const { data: profile } = await adminForLogin
        .from("profiles")
        .select("role, golf_id")
        .eq("id", user.id)
        .single()

      const role = profile?.role ?? "manager"
      const url = request.nextUrl.clone()
      if (role === "super-admin") {
        url.pathname = "/admin"
      } else if (role === "manager" && profile?.golf_id) {
        const { data: clubs } = await adminForLogin.from("clubs").select("id, onboarding_completed").eq("golf_id", profile.golf_id).limit(1)
        const club = clubs?.[0]
        const needsOnboarding = !club?.onboarding_completed
        url.pathname = needsOnboarding ? "/onboarding" : "/"
      } else {
        url.pathname = "/"
      }
      return NextResponse.redirect(url)
    }
  }

  // Manager sur /onboarding mais onboarding déjà terminé → dashboard
  if (user && path === "/onboarding") {
    const adminForOnboarding = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )
    const { data: profile } = await adminForOnboarding
      .from("profiles")
      .select("role, golf_id")
      .eq("id", user.id)
      .single()
    if (profile?.role === "manager" && profile.golf_id) {
      const { data: clubs } = await adminForOnboarding.from("clubs").select("onboarding_completed").eq("golf_id", profile.golf_id).limit(1)
      const club = clubs?.[0]
      if (club?.onboarding_completed) {
        const url = request.nextUrl.clone()
        url.pathname = "/"
        return NextResponse.redirect(url)
      }
    }
  }

  // Manager dont l'onboarding n'est pas terminé → onboarding
  if (user && path !== "/onboarding" && path !== "/login" && path !== "/api" && !path.startsWith("/api/") && !path.startsWith("/incident/") && !path.startsWith("/report/")) {
    const adminForOnboarding = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )
    const { data: profile } = await adminForOnboarding
      .from("profiles")
      .select("role, golf_id")
      .eq("id", user.id)
      .single()
    if (profile?.role === "manager" && profile.golf_id) {
      const { data: clubs } = await adminForOnboarding.from("clubs").select("id, onboarding_completed").eq("golf_id", profile.golf_id).limit(1)
      const club = clubs?.[0]
      if (club && !club.onboarding_completed) {
        const url = request.nextUrl.clone()
        url.pathname = "/onboarding"
        return NextResponse.redirect(url)
      }
    }
  }

  // /history supprimé → rediriger vers l'accueil (évite confusion / 404)
  if (request.nextUrl.pathname === "/history") {
    const url = request.nextUrl.clone()
    url.pathname = "/"
    url.search = ""
    return NextResponse.redirect(url)
  }

  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}

