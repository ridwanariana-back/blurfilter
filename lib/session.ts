// Sesi — EDGE-SAFE (hanya jose, tanpa bcrypt/neon).
// Dipakai middleware.ts. Jangan import bcrypt di sini: bcryptjs memakai
// API Node yang tidak ada di Edge Runtime.
import { jwtVerify, SignJWT } from "jose"

export const SESSION_COOKIE = "blurfilter_session"

const MAX_AGE_SECONDS = 7 * 24 * 60 * 60 // 7 hari

function sessionSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET
  if (!secret) {
    throw new Error("AUTH_SECRET belum diisi. Lihat .env.example.")
  }
  return new TextEncoder().encode(secret)
}

export async function createSessionToken(
  userId: string,
  username: string,
): Promise<string> {
  return new SignJWT({ userId, username })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(sessionSecret())
}

export async function verifySessionToken(
  token: string,
): Promise<{ userId: string; username: string } | null> {
  try {
    const { payload } = await jwtVerify(token, sessionSecret())
    return {
      userId: String(payload.userId),
      username: String(payload.username),
    }
  } catch {
    return null
  }
}

export function sessionCookieOptions(): {
  httpOnly: boolean
  secure: boolean
  sameSite: "lax"
  path: string
  maxAge: number
} {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  }
}
