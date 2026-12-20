import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// ---- Modo mantenimiento (leído de system_settings, con caché de 10 s) ----
type Maintenance = { on: boolean; message: string }
const MAINTENANCE_TTL_MS = 10_000
let maintenanceCache: { value: Maintenance; at: number } | null = null

async function getMaintenance(): Promise<Maintenance> {
  const now = Date.now()
  if (maintenanceCache && now - maintenanceCache.at < MAINTENANCE_TTL_MS) {
    return maintenanceCache.value
  }
  try {
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/system_settings?id=eq.1&select=maintenance_mode,maintenance_message`,
      {
        headers: { apikey: key, Authorization: `Bearer ${key}` },
        cache: 'no-store',
        signal: AbortSignal.timeout(2500),
      }
    )
    if (!res.ok) throw new Error(String(res.status))
    const rows = await res.json()
    maintenanceCache = {
      value: { on: !!rows?.[0]?.maintenance_mode, message: rows?.[0]?.maintenance_message ?? '' },
      at: now,
    }
  } catch {
    // Si Supabase no responde, el sitio sigue funcionando con el último valor conocido
    maintenanceCache = { value: maintenanceCache?.value ?? { on: false, message: '' }, at: now }
  }
  return maintenanceCache.value
}

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // IMPORTANTE: No ejecutes código entre createServerClient y supabase.auth.getUser()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const path = request.nextUrl.pathname

  // Proteger la ruta del panel
  if (!user && path.startsWith('/panel') && path !== '/panel/login') {
    const url = request.nextUrl.clone()
    url.pathname = '/panel/login'
    return NextResponse.redirect(url)
  }

  // ---- Mantenimiento: se bloquea en el servidor, antes de cargar la página ----
  const isFile = /\.[a-z0-9]+$/i.test(path) // sw.js, manifest, etc.
  // /api/push/message lo llama Supabase (no un usuario) y se protege con su propia clave secreta
  const exempt = isFile || path === '/maintenance' || path === '/panel/login' || path === '/api/push/message'

  if (!exempt) {
    const maintenance = await getMaintenance()
    if (maintenance.on) {
      let isDeveloper = false
      if (user) {
        const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).single()
        isDeveloper = profile?.role === 'developer'
      }

      if (!isDeveloper) {
        if (path.startsWith('/api')) {
          return NextResponse.json(
            { error: 'Mantenimiento en curso' },
            { status: 503, headers: { 'Retry-After': '300' } }
          )
        }
        const headers = new Headers(request.headers)
        headers.set('x-maintenance-message', encodeURIComponent(maintenance.message))
        const response = NextResponse.rewrite(new URL('/maintenance', request.url), {
          request: { headers },
          status: 503,
        })
        response.headers.set('Retry-After', '300')
        supabaseResponse.cookies.getAll().forEach((c) => response.cookies.set(c))
        return response
      }
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    /*
     * Coincidir con todas las rutas de solicitud excepto las que comienzan con:
     * - _next/static (archivos estáticos)
     * - _next/image (archivos de optimización de imágenes)
     * - favicon.ico (archivo favicon)
     * - imágenes públicas
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}