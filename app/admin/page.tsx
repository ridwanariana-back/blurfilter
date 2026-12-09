import { redirect } from "next/navigation"
import { cookies } from "next/headers"
import AdminPanel, { type DocumentRow } from "@/components/AdminPanel"
import LogoutButton from "@/components/LogoutButton"
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session"
import { getSql } from "@/lib/db"

export const dynamic = "force-dynamic"

async function listDocuments(): Promise<DocumentRow[]> {
  try {
    const sql = getSql()
    const rows = await sql`
      SELECT id, original_name, size_bytes, blur_spots, created_at
      FROM documents
      ORDER BY created_at DESC
    `
    return rows.map((r) => ({
      id: String(r.id),
      original_name: String(r.original_name),
      size_bytes: Number(r.size_bytes),
      blur_spots: Number(r.blur_spots),
      created_at: String(r.created_at),
    }))
  } catch {
    return []
  }
}

export default async function AdminPage() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  const session = token ? await verifySessionToken(token) : null
  if (!session) redirect("/")

  const documents = await listDocuments()

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
            PT. Sritrang Lingga Indonesia
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">BlurFilter</h1>
          <p className="mt-1 text-sm text-slate-600">
            Blur angka Jumlah Nilai Ekspor pada dokumen PEB (PDF).
          </p>
        </div>
        <LogoutButton />
      </header>
      <AdminPanel initialDocuments={documents} />
    </main>
  )
}
