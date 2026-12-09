import { NextResponse } from "next/server"
import { get } from "@vercel/blob"
import { getSql } from "@/lib/db"
import { renderPreviews } from "@/lib/blur"

export const dynamic = "force-dynamic"
export const maxDuration = 60

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const sql = getSql()
  const rows = await sql`
    SELECT id, blurred_blob_url
    FROM documents
    WHERE id = ${id}
    LIMIT 1
  `
  if (rows.length === 0) {
    return NextResponse.json({ error: "Dokumen tidak ditemukan." }, { status: 404 })
  }
  const blurredUrl = String((rows[0] as { blurred_blob_url: string }).blurred_blob_url)
  // Blob privat: ambil lewat SDK dengan token server.
  const result = await get(blurredUrl, {
    access: "private",
    token: process.env.BLOB_READ_WRITE_TOKEN,
  })
  if (!result || result.statusCode !== 200 || !result.stream) {
    return NextResponse.json({ error: "File tidak dapat diambil." }, { status: 502 })
  }
  const buffer = Buffer.from(await new Response(result.stream).arrayBuffer())
  const previews = await renderPreviews(buffer)
  return NextResponse.json({ previews })
}
