import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { verifyLogin } from "@/lib/auth"
import { createSessionToken, SESSION_COOKIE, sessionCookieOptions } from "@/lib/session"

export const dynamic = "force-dynamic"

export async function POST(req: Request) {
  let body: { username?: unknown; password?: unknown }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: "Username atau password salah" }, { status: 401 })
  }
  const username = typeof body.username === "string" ? body.username : ""
  const password = typeof body.password === "string" ? body.password : ""
  if (!username || !password) {
    return NextResponse.json({ error: "Username atau password salah" }, { status: 401 })
  }

  const user = await verifyLogin(username, password)
  if (!user) {
    return NextResponse.json({ error: "Username atau password salah" }, { status: 401 })
  }

  const token = await createSessionToken(user.id, user.username)
  const jar = await cookies()
  jar.set(SESSION_COOKIE, token, sessionCookieOptions())
  return NextResponse.json({ ok: true })
}
