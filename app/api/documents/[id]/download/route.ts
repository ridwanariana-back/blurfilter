import { NextResponse } from "next/server"
import { get } from "@vercel/blob"
import { getSql } from "@/lib/db"

export const dynamic = "force-dynamic"

type DocumentRow = {
  id: string
  original_name: string
  original_blob_url: string
  blurred_blob_url: string
}

function safeFilename(name: string): string {
  return name.replace(/[^\w.\-]+/g, "_")
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const type = new URL(req.url).searchParams.get("type") || "blurred"
  const view = new URL(req.url).searchParams.get("view") || ""
  const wantOriginal = type === "original"

  const sql = getSql()
  const rows = await sql`
    SELECT id, original_name, original_blob_url, blurred_blob_url
    FROM documents
    WHERE id = ${id}
    LIMIT 1
  `
  if (rows.length === 0) {
    return NextResponse.json({ error: "Dokumen tidak ditemukan." }, { status: 404 })
  }
  const doc = rows[0] as DocumentRow

  const blobUrl = wantOriginal ? doc.original_blob_url : doc.blurred_blob_url
  // Blob privat: ambil lewat SDK dengan token server, lalu stream ke client.
  const result = await get(blobUrl, {
    access: "private",
    token: process.env.BLOB_READ_WRITE_TOKEN,
  })
  if (!result || result.statusCode !== 200 || !result.stream) {
    return NextResponse.json({ error: "File tidak dapat diambil." }, { status: 502 })
  }

  const base = doc.original_name.replace(/\.pdf$/i, "")
  const filename = wantOriginal
    ? safeFilename(doc.original_name)
    : safeFilename(`${base}-blurred.pdf`)

  // JANGAN redirect ke URL Blob — stream dari server.
  // view=inline (untuk "Buka di Tab Baru" di iPhone): tampilkan PDF di
  // penampil browser supaya bisa disimpan lewat Share > Save to Files.
  // Selain itu: attachment (unduh langsung).
  const disposition =
    view === "inline"
      ? `inline; filename="${filename}"`
      : `attachment; filename="${filename}"`
  return new Response(result.stream, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": disposition,
      "Cache-Control": "no-store",
    },
  })
}
