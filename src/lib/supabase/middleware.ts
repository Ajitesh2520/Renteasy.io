import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/** Paths anyone can open without logging in. */
const PUBLIC_PATHS = [
  "/",
  "/login",
  "/auth",
  "/d/",
  "/api/keep-alive",
  "/api/claim", // Tenant's "I've paid" upload; checks the dues token itself.
  // Installable-app files: must load without a login or the app can't install or go offline.
  "/offline",
  "/sw.js",
  "/manifest.webmanifest",
];

function isPublic(pathname: string) {
  return PUBLIC_PATHS.some((p) =>
    p === "/" ? pathname === "/" : pathname.startsWith(p),
  );
}

/** Refreshes the Supabase session cookie and guards owner-only pages. */
export async function updateSession(request: NextRequest) {
  // Demo mode keeps its data in the browser and needs no Supabase session.
  if (
    request.nextUrl.pathname === "/demo" ||
    request.nextUrl.pathname.startsWith("/demo/")
  ) {
    return NextResponse.next({ request });
  }

  // Supabase not set up yet (no keys in .env.local): only public pages and the demo work.
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  ) {
    if (isPublic(request.nextUrl.pathname))
      return NextResponse.next({ request });
    return NextResponse.redirect(new URL("/demo", request.url));
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // Do not put code between createServerClient and getUser(): it refreshes the session.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  if (!user && !isPublic(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (user && pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}
