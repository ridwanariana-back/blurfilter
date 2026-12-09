import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import { SESSION_COOKIE, verifySessionToken } from "./lib/session"

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl

  // Endpoint publik: login & logout tidak butuh sesi.
  if (pathname === "/api/login" || pathname === "/api/logout") {
    return NextResponse.next()
  }

  const token = req.cookies.get(SESSION_COOKIE)?.value
  const session = token ? await verifySessionToken(token) : null

  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Tidak terautentikasi" }, { status: 401 })
    }
    // /admin/* -> kembali ke gerbang login.
    return NextResponse.redirect(new URL("/", req.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/admin/:path*", "/api/:path*"],
}
