"use client"

import { useCallback, useRef, useState } from "react"

export type DocumentRow = {
  id: string
  original_name: string
  size_bytes: number
  blur_spots: number
  created_at: string
}

type ProcessedDoc = {
  id: string
  original_name: string
  spots: number
  previews: string[]
}

const MAX_BYTES = 20 * 1024 * 1024

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

function formatDate(s: string): string {
  const d = new Date(s)
  if (Number.isNaN(d.getTime())) return s
  return d.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })
}

export default function AdminPanel({
  initialDocuments,
}: {
  initialDocuments: DocumentRow[]
}) {
  const [documents, setDocuments] = useState<DocumentRow[]>(initialDocuments)
  const [file, setFile] = useState<File | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")
  const [processed, setProcessed] = useState<ProcessedDoc | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const refreshList = useCallback(async () => {
    try {
      const res = await fetch("/api/documents")
      if (!res.ok) return
      const data = await res.json()
      setDocuments(data.documents ?? [])
    } catch {
      // Daftar tetap menampilkan data terakhir.
    }
  }, [])

  function pickFile(f: File | undefined | null) {
    setError("")
    setMessage("")
    if (!f) return
    if (!f.name.toLowerCase().endsWith(".pdf")) {
      setError("Hanya file PDF yang diterima.")
      return
    }
    if (f.size > MAX_BYTES) {
      setError("Ukuran file maksimal 20 MB.")
      return
    }
    setFile(f)
    setProcessed(null)
  }

  async function handleProcess() {
    if (!file || processing) return
    setProcessing(true)
    setError("")
    setMessage("")
    setProcessed(null)
    try {
      const form = new FormData()
      form.append("file", file)
      const res = await fetch("/api/documents", { method: "POST", body: form })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || "Gagal memproses dokumen.")
        return
      }
      setProcessed({
        id: data.document.id,
        original_name: data.document.original_name,
        spots: data.spots,
        previews: data.previews ?? [],
      })
      setMessage(
        `Berhasil memproses ${data.document.original_name} — ${data.spots} titik angka di-blur.`,
      )
      setFile(null)
      await refreshList()
    } catch {
      setError("Terjadi kesalahan saat memproses dokumen.")
    } finally {
      setProcessing(false)
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(`Hapus dokumen "${name}" beserta hasil blur-nya?`)) return
    setDeletingId(id)
    try {
      const res = await fetch(`/api/documents/${id}`, { method: "DELETE" })
      if (!res.ok) {
        setError("Gagal menghapus dokumen.")
        return
      }
      setDocuments((docs) => docs.filter((d) => d.id !== id))
      setProcessed((p) => (p && p.id === id ? null : p))
      setMessage(`Dokumen "${name}" berhasil dihapus.`)
    } catch {
      setError("Gagal menghapus dokumen.")
    } finally {
      setDeletingId(null)
    }
  }

  function downloadUrl(id: string) {
    return `/api/documents/${encodeURIComponent(id)}/download?type=blurred`
  }

  return (
    <div className="space-y-8">
      {/* Upload */}
      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Unggah Dokumen PEB</h2>
        <p className="mt-1 text-sm text-slate-600">
          Pilih file PDF PEB (maksimal 20 MB). Angka Jumlah Nilai Ekspor akan
          di-blur secara otomatis, lalu hasilnya bisa diunduh.
        </p>
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") inputRef.current?.click()
          }}
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragOver(false)
            pickFile(e.dataTransfer.files?.[0])
          }}
          className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-10 text-center transition ${
            dragOver
              ? "border-slate-700 bg-slate-50"
              : "border-slate-300 bg-slate-50/50 hover:border-slate-400"
          }`}
        >
          <p className="text-sm font-medium text-slate-700">
            {file ? file.name : "Seret file PDF ke sini, atau klik untuk memilih file"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {file
              ? `${formatBytes(file.size)} — klik untuk mengganti file`
              : "Hanya file .pdf, maksimal 20 MB"}
          </p>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
        </div>
        <button
          type="button"
          onClick={handleProcess}
          disabled={!file || processing}
          className="mt-4 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50"
        >
          {processing ? "Memproses…" : "Proses & Blur"}
        </button>
        {error && (
          <p role="alert" className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        {message && !error && (
          <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {message}
          </p>
        )}
      </section>

      {/* Hasil proses terakhir */}
      {processed && (
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">Hasil Blur</h2>
          <p className="mt-1 text-sm text-slate-600">
            {processed.original_name} — {processed.spots} titik angka berhasil
            di-blur.
          </p>
          {processed.previews.length > 0 && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {processed.previews.map((src, i) => (
                <figure key={i} className="overflow-hidden rounded-lg border border-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt={`Pratinjau halaman ${i + 1}`}
                    className="w-full"
                  />
                  <figcaption className="bg-slate-50 px-3 py-1.5 text-xs text-slate-500">
                    Halaman {i + 1}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <a
              href={downloadUrl(processed.id)}
              download
              className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700"
            >
              Unduh PDF Hasil
            </a>
            <a
              href={`${downloadUrl(processed.id)}&view=inline`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
            >
              Buka di Tab Baru
            </a>
            <button
              type="button"
              onClick={() => handleDelete(processed.id, processed.original_name)}
              disabled={deletingId === processed.id}
              className="rounded-lg border border-red-300 bg-white px-5 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
            >
              Hapus Dokumen Hasil Blur
            </button>
          </div>
        </section>
      )}

      {/* Daftar dokumen */}
      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Daftar Dokumen</h2>
        {documents.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">
            Belum ada dokumen yang diproses.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-200">
            {documents.map((doc) => (
              <li key={doc.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {doc.original_name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatBytes(doc.size_bytes)} · {doc.blur_spots} titik blur ·{" "}
                    {formatDate(doc.created_at)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={downloadUrl(doc.id)}
                    download
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-700"
                  >
                    Unduh
                  </a>
                  <a
                    href={`${downloadUrl(doc.id)}&view=inline`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
                  >
                    Buka di Tab Baru
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDelete(doc.id, doc.original_name)}
                    disabled={deletingId === doc.id}
                    className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                  >
                    Hapus
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
