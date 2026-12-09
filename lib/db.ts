// Koneksi Neon Postgres — RAW SQL, tanpa ORM.
// Pola sama seperti proyek invites: @neondatabase/serverless (HTTP driver),
// koneksi di-cache, URL dibaca dari process.env.DATABASE_URL.
import { neon, type NeonQueryFunction } from "@neondatabase/serverless"

let cached: NeonQueryFunction<false, false> | null = null

export function getSql(): NeonQueryFunction<false, false> {
  const url = process.env.DATABASE_URL
  if (!url) {
    throw new Error(
      "DATABASE_URL belum diisi. Lihat .env.example untuk daftar env yang dibutuhkan.",
    )
  }
  if (!cached) cached = neon(url)
  return cached
}
