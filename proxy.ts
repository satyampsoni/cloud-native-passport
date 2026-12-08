import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, isDemoMode, hasSupabase } from "@/lib/env";

const LOCAL_SESSION_COOKIE = "passport_local_session";

/**
 * Optimistic redirect to the login page for admin pages, and Supabase session refresh.
 * Real authorisation (signed session / admin allow-list + RLS) happens in server code.
 */
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const needsLogin = path.startsWith("/admin") && path !== "/admin/login";
  const toLogin = () => {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    return NextResponse.redirect(url);
  };

  if (isDemoMode) {
    return needsLogin && !request.cookies.has(LOCAL_SESSION_COOKIE) ? toLogin() : NextResponse.next();
  }
  if (!hasSupabase) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet, headers) => {
        for (const { name, value } of toSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of toSet) response.cookies.set(name, value, options);
        for (const [k, v] of Object.entries(headers ?? {})) response.headers.set(k, v);
      },
    },
  });
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims && needsLogin) return toLogin();
  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*", "/api/photos/:path*"],
};
