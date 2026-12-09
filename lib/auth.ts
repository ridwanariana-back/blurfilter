// Auth server-side: verifikasi login username + password.
// Hanya dipakai di route handler server (bukan middleware / client).
import bcrypt from "bcryptjs"
import { getSql } from "./db"

export async function verifyLogin(
  username: string,
  password: string,
): Promise<{ id: string; username: string } | null> {
  const sql = getSql()
  const rows = await sql`
    SELECT id, username, password_hash
    FROM users
    WHERE username = ${username}
    LIMIT 1
  `
  if (rows.length === 0) return null
  const row = rows[0] as { id: string; username: string; password_hash: string }
  const ok = await bcrypt.compare(password, row.password_hash)
  if (!ok) return null
  return { id: row.id, username: row.username }
}
