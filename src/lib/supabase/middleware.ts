import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function updateSession(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isStudioRoute = pathname === '/studio' || pathname.startsWith('/studio/');
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
  const isLoginRoute = pathname === '/login';

  // Helper to build a redirect while preserving any refreshed auth cookies
  const redirectTo = (targetPath: string) => {
    const redirectUrl = request.nextUrl.clone();
    const [pathOnly, queryString] = targetPath.split('?');
    redirectUrl.pathname = pathOnly;
    redirectUrl.search = queryString ? `?${queryString}` : '';
    const response = NextResponse.redirect(redirectUrl);
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      response.cookies.set(cookie.name, cookie.value, cookie);
    });
    return response;
  };

  if (isStudioRoute || isAdminRoute) {
    if (!user) {
      return redirectTo('/login');
    }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role, is_suspended')
      .eq('id', user.id)
      .maybeSingle();

    if (profile?.is_suspended) {
      await supabase.auth.signOut();
      return redirectTo('/login?error=suspended');
    }

    if (isAdminRoute && profile?.role !== 'admin') {
      return redirectTo('/studio');
    }
  }

  if (
    isLoginRoute &&
    user &&
    request.nextUrl.searchParams.get('error') !== 'suspended'
  ) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('is_suspended')
      .eq('id', user.id)
      .maybeSingle();

    if (profile?.is_suspended) {
      await supabase.auth.signOut();
      return redirectTo('/login?error=suspended');
    }

    return redirectTo('/studio');
  }

  return supabaseResponse;
}
