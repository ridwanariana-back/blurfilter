import { NextResponse } from "next/server"
import { del } from "@vercel/blob"
import { getSql } from "@/lib/db"

export const dynamic = "force-dynamic"

type DocumentRow = {
  id: string
  original_blob_url: string
  blurred_blob_url: string
}

async function getDocument(id: string): Promise<DocumentRow | null> {
  const sql = getSql()
  const rows = await sql`
    SELECT id, original_blob_url, blurred_blob_url
    FROM documents
    WHERE id = ${id}
    LIMIT 1
  `
  if (rows.length === 0) return null
  return rows[0] as DocumentRow
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const doc = await getDocument(id)
  if (!doc) {
    return NextResponse.json({ error: "Dokumen tidak ditemukan." }, { status: 404 })
  }

  const token = process.env.BLOB_READ_WRITE_TOKEN
  try {
    await del([doc.original_blob_url, doc.blurred_blob_url], { token })
  } catch {
    // Lanjut hapus baris DB walau salah satu objek Blob sudah tidak ada.
  }

  const sql = getSql()
  await sql`DELETE FROM documents WHERE id = ${id}`
  return NextResponse.json({ ok: true })
}
