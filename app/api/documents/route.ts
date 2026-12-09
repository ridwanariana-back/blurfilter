import { NextResponse } from "next/server"
import { randomUUID } from "node:crypto"
import { put } from "@vercel/blob"
import { getSql } from "@/lib/db"
import { detectAndBlur } from "@/lib/blur"

export const dynamic = "force-dynamic"
export const maxDuration = 60

const MAX_BYTES = 20 * 1024 * 1024

function sanitizeName(name: string): string {
  const base = name.split(/[\\/]/).pop() || "dokumen.pdf"
  return base.replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 100) || "dokumen.pdf"
}

function publicDocument(row: {
  id: string
  original_name: string
  size_bytes: number | string
  blur_spots: number | string
  created_at: string
}) {
  return {
    id: row.id,
    original_name: row.original_name,
    size_bytes: Number(row.size_bytes),
    blur_spots: Number(row.blur_spots),
    created_at: String(row.created_at),
  }
}

export async function GET() {
  const sql = getSql()
  const rows = await sql`
    SELECT id, original_name, size_bytes, blur_spots, created_at
    FROM documents
    ORDER BY created_at DESC
  `
  return NextResponse.json({
    documents: rows.map((r) =>
      publicDocument(r as {
        id: string
        original_name: string
        size_bytes: number
        blur_spots: number
        created_at: string
      }),
    ),
  })
}

export async function POST(req: Request) {
  let form: FormData
  try {
    form = await req.formData()
  } catch {
    return NextResponse.json({ error: "File tidak ditemukan." }, { status: 400 })
  }
  const file = form.get("file")
  if (!file || typeof file === "string") {
    return NextResponse.json({ error: "File tidak ditemukan." }, { status: 400 })
  }
  if (!file.name.toLowerCase().endsWith(".pdf")) {
    return NextResponse.json({ error: "Hanya file PDF yang diterima." }, { status: 400 })
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Ukuran file maksimal 20 MB." }, { status: 400 })
  }

  const buffer = Buffer.from(await file.arrayBuffer())
  if (buffer.length < 5 || buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
    return NextResponse.json({ error: "File bukan PDF yang valid." }, { status: 400 })
  }

  // Deteksi & blur. Gagal (mis. nilai tidak ditemukan) -> 422, TIDAK menyimpan apa pun.
  let result
  try {
    result = await detectAndBlur(buffer)
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal memproses dokumen."
    return NextResponse.json({ error: message }, { status: 422 })
  }
  if (result.spots.length === 0) {
    return NextResponse.json(
      { error: "Nilai ekspor tidak ditemukan di dokumen ini" },
      { status: 422 },
    )
  }

  const token = process.env.BLOB_READ_WRITE_TOKEN
  const cleanName = sanitizeName(file.name)
  const uuid = randomUUID()
  const originalPathname = `originals/${uuid}-${cleanName}`
  const blurredPathname = `blurred/${uuid}-blurred.pdf`

  // Blob store dibuat dengan akses "private": file TIDAK bisa diakses
  // lewat URL mentah tanpa token — unduhan selalu diproksi lewat API server.
  const originalBlob = await put(originalPathname, buffer, {
    access: "private",
    token,
  })
  const blurredBlob = await put(blurredPathname, result.blurredPdf, {
    access: "private",
    token,
    contentType: "application/pdf",
  })

  const sql = getSql()
  const rows = await sql`
    INSERT INTO documents
      (original_name, original_blob_pathname, original_blob_url,
       blurred_blob_pathname, blurred_blob_url, size_bytes, blur_spots)
    VALUES
      (${file.name}, ${originalBlob.pathname}, ${originalBlob.url},
       ${blurredBlob.pathname}, ${blurredBlob.url},
       ${buffer.length}, ${result.spots.length})
    RETURNING id, original_name, size_bytes, blur_spots, created_at
  `
  const row = rows[0] as {
    id: string
    original_name: string
    size_bytes: number
    blur_spots: number
    created_at: string
  }

  return NextResponse.json({
    ok: true,
    document: publicDocument(row),
    spots: result.spots.length,
    previews: result.previews,
  })
}
