// Panel admin BlurFilter — multi-dokumen, dua bahasa (ID/EN).
"use client"

import { useCallback, useRef, useState } from "react"
import LogoutButton from "./LogoutButton"
import { LanguageToggle, useLanguage } from "@/lib/language"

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
const PAGE_SIZE = 10

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(2)} MB`
}

export default function AdminPanel({
  initialDocuments,
}: {
  initialDocuments: DocumentRow[]
}) {
  const { t, lang } = useLanguage()
  const [documents, setDocuments] = useState<DocumentRow[]>(initialDocuments)
  const [files, setFiles] = useState<File[]>([])
  const [dragOver, setDragOver] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [progress, setProgress] = useState("")
  const [message, setMessage] = useState("")
  const [errors, setErrors] = useState<string[]>([])
  const [processed, setProcessed] = useState<ProcessedDoc[]>([])
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [downloadState, setDownloadState] = useState<{
    status: "downloading" | "done" | "error"
    fileName: string
  } | null>(null)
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

  function formatDate(s: string): string {
    const d = new Date(s)
    if (Number.isNaN(d.getTime())) return s
    return d.toLocaleString(lang === "en" ? "en-US" : "id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
    })
  }

  /** Tambah file (dari picker atau drag & drop), validasi tiap file. */
  function pickFiles(list: FileList | File[] | undefined | null) {
    if (!list) return
    const incoming = Array.from(list)
    const bad: string[] = []
    const good: File[] = []
    for (const f of incoming) {
      if (!f.name.toLowerCase().endsWith(".pdf")) {
        bad.push(t("failedFile", { name: f.name, reason: t("onlyPdf") }))
      } else if (f.size > MAX_BYTES) {
        bad.push(t("failedFile", { name: f.name, reason: t("maxSize") }))
      } else {
        good.push(f)
      }
    }
    if (bad.length > 0) setErrors((prev) => [...prev, ...bad])
    if (good.length > 0) {
      setFiles((prev) => {
        const seen = new Set(prev.map((f) => `${f.name}|${f.size}`))
        const fresh = good.filter((f) => !seen.has(`${f.name}|${f.size}`))
        return [...prev, ...fresh]
      })
      setMessage("")
    }
  }

  function removeFile(index: number) {
    setFiles((prev) => prev.filter((_, i) => i !== index))
  }

  /** Proses semua file terpilih, satu per satu (berurutan supaya server
   *  tidak kewalahan). File yang gagal tidak menghentikan file lain. */
  async function handleProcess() {
    if (files.length === 0 || processing) return
    setProcessing(true)
    setErrors([])
    setMessage("")
    const queue = [...files]
    const done: ProcessedDoc[] = []
    const failed: string[] = []
    for (let i = 0; i < queue.length; i++) {
      const file = queue[i]
      setProgress(t("processingProgress", { i: i + 1, n: queue.length }))
      try {
        const form = new FormData()
        form.append("file", file)
        const res = await fetch("/api/documents", { method: "POST", body: form })
        const data = await res.json()
        if (!res.ok) {
          failed.push(
            t("failedFile", {
              name: file.name,
              reason: data.error || t("processFail"),
            }),
          )
          continue
        }
        done.push({
          id: data.document.id,
          original_name: data.document.original_name,
          spots: data.spots,
          previews: data.previews ?? [],
        })
      } catch {
        failed.push(
          t("failedFile", { name: file.name, reason: t("genericFail") }),
        )
      }
    }
    setProcessed((prev) => [...done, ...prev])
    setErrors(failed)
    if (done.length === 1 && failed.length === 0) {
      setMessage(
        t("successOne", { name: done[0].original_name, n: done[0].spots }),
      )
    } else if (done.length > 0) {
      setMessage(t("successMany", { ok: done.length, n: queue.length }))
    }
    setFiles([])
    setProgress("")
    setProcessing(false)
    await refreshList()
  }

  async function handleDelete(id: string, name: string) {
    if (!window.confirm(t("deleteConfirm", { name }))) return
    setDeletingId(id)
    try {
      const res = await fetch(`/api/documents/${id}`, { method: "DELETE" })
      if (!res.ok) {
        setErrors((prev) => [...prev, t("deleteFail")])
        return
      }
      setDocuments((docs) => docs.filter((d) => d.id !== id))
      setProcessed((prev) => prev.filter((p) => p.id !== id))
      setMessage(t("deleteSuccess", { name }))
    } catch {
      setErrors((prev) => [...prev, t("deleteFail")])
    } finally {
      setDeletingId(null)
    }
  }

  function downloadUrl(id: string) {
    return `/api/documents/${encodeURIComponent(id)}/download?type=blurred`
  }

  /** Unduh dengan modal status: "Mengunduh…" lalu "Download berhasil".
   *  File diambil dulu lewat fetch supaya aplikasi tahu unduhannya
   *  benar-benar selesai — kalau pakai link biasa, browser tidak memberi
   *  tahu kapan unduhan selesai/gagal. */
  async function handleDownload(id: string, originalName: string) {
    const fallbackName = originalName.replace(/\.pdf$/i, "") + "-blurred.pdf"
    setDownloadState({ status: "downloading", fileName: fallbackName })
    try {
      const res = await fetch(downloadUrl(id))
      if (!res.ok) {
        setDownloadState({ status: "error", fileName: fallbackName })
        return
      }
      const disposition = res.headers.get("Content-Disposition") || ""
      const match = disposition.match(/filename="([^"]+)"/)
      const fileName = match ? match[1] : fallbackName
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
      setDownloadState({ status: "done", fileName })
    } catch {
      setDownloadState({ status: "error", fileName: fallbackName })
    }
  }

  // Cari + pagination daftar dokumen (10 per halaman).
  const query = searchQuery.trim().toLowerCase()
  const filteredDocuments =
    query === ""
      ? documents
      : documents.filter((d) => d.original_name.toLowerCase().includes(query))
  const totalPages = Math.max(1, Math.ceil(filteredDocuments.length / PAGE_SIZE))
  const safePage = Math.min(currentPage, totalPages)
  const pageDocuments = filteredDocuments.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  )
  // Nomor halaman yang ditampilkan: maksimal 7, dengan jendela di sekitar halaman aktif.
  const pageNumbers: number[] = []
  {
    const start = Math.max(1, Math.min(safePage - 3, totalPages - 6))
    const end = Math.min(totalPages, start + 6)
    for (let p = start; p <= end; p++) pageNumbers.push(p)
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
            {t("brand")}
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            {t("appName")}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t("adminSubtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <LogoutButton />
        </div>
      </header>

      {/* Upload */}
      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">
          {t("uploadTitle")}
        </h2>
        <p className="mt-1 text-sm text-slate-600">{t("uploadDesc")}</p>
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
            pickFiles(e.dataTransfer.files)
          }}
          className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-10 text-center transition ${
            dragOver
              ? "border-slate-700 bg-slate-50"
              : "border-slate-300 bg-slate-50/50 hover:border-slate-400"
          }`}
        >
          <p className="text-sm font-medium text-slate-700">
            {files.length > 0
              ? t("dropPromptFiles", { n: files.length })
              : t("dropPrompt")}
          </p>
          <p className="mt-1 text-xs text-slate-500">{t("dropHint")}</p>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,application/pdf"
            multiple
            className="hidden"
            onChange={(e) => {
              pickFiles(e.target.files)
              e.target.value = ""
            }}
          />
        </div>

        {/* File terpilih */}
        {files.length > 0 && (
          <ul className="mt-4 divide-y divide-slate-200 rounded-lg border border-slate-200">
            {files.map((f, i) => (
              <li key={`${f.name}-${f.size}-${i}`} className="flex items-center justify-between gap-3 px-3 py-2">
                <span className="min-w-0 truncate text-sm text-slate-800">
                  {f.name}{" "}
                  <span className="text-xs text-slate-500">
                    · {formatBytes(f.size)}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => removeFile(i)}
                  className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                >
                  {t("removeFile")}
                </button>
              </li>
            ))}
          </ul>
        )}

        <button
          type="button"
          onClick={handleProcess}
          disabled={files.length === 0 || processing}
          className="mt-4 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50"
        >
          {processing
            ? progress || t("processing")
            : files.length > 1
              ? t("processButtonCount", { n: files.length })
              : t("processButton")}
        </button>
        {errors.length > 0 && (
          <div role="alert" className="mt-4 space-y-1">
            {errors.map((err, i) => (
              <p key={i} className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {err}
              </p>
            ))}
          </div>
        )}
        {message && errors.length === 0 && (
          <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {message}
          </p>
        )}
        {message && errors.length > 0 && (
          <p className="mt-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {message}
          </p>
        )}
      </section>

      {/* Hasil proses terakhir */}
      {processed.map((doc) => (
        <section key={doc.id} className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            {t("resultTitle")}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {t("resultDesc", { name: doc.original_name, n: doc.spots })}
          </p>
          {doc.previews.length > 0 && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {doc.previews.map((src, i) => (
                <figure key={i} className="overflow-hidden rounded-lg border border-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt={t("pageLabel", { n: i + 1 })}
                    className="w-full"
                  />
                  <figcaption className="bg-slate-50 px-3 py-1.5 text-xs text-slate-500">
                    {t("pageLabel", { n: i + 1 })}
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => handleDownload(doc.id, doc.original_name)}
              disabled={downloadState?.status === "downloading"}
              className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50"
            >
              {t("downloadResult")}
            </button>
            <a
              href={`${downloadUrl(doc.id)}&view=inline`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
            >
              {t("openNewTab")}
            </a>
            <button
              type="button"
              onClick={() => handleDelete(doc.id, doc.original_name)}
              disabled={deletingId === doc.id}
              className="rounded-lg border border-red-300 bg-white px-5 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
            >
              {t("deleteResult")}
            </button>
          </div>
        </section>
      ))}

      {/* Daftar dokumen */}
      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">
          {t("documentsTitle")}
        </h2>
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value)
            setCurrentPage(1)
          }}
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchPlaceholder")}
          className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-600 focus:ring-2 focus:ring-slate-200"
        />
        {documents.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">{t("noDocuments")}</p>
        ) : filteredDocuments.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">{t("noSearchResults")}</p>
        ) : (
          <>
            <ul className="mt-2 divide-y divide-slate-200">
              {pageDocuments.map((doc) => (
                <li key={doc.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {doc.original_name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatBytes(doc.size_bytes)} ·{" "}
                      {t("spotsLabel", { n: doc.blur_spots })} ·{" "}
                      {formatDate(doc.created_at)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownload(doc.id, doc.original_name)}
                      disabled={downloadState?.status === "downloading"}
                      className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50"
                    >
                      {t("downloadShort")}
                    </button>
                    <a
                      href={`${downloadUrl(doc.id)}&view=inline`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
                    >
                      {t("openNewTab")}
                    </a>
                    <button
                      type="button"
                      onClick={() => handleDelete(doc.id, doc.original_name)}
                      disabled={deletingId === doc.id}
                      className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:opacity-50"
                    >
                      {t("deleteShort")}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            {totalPages > 1 && (
              <nav
                aria-label={t("pageOf", { page: safePage, total: totalPages })}
                className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:justify-between"
              >
                <button
                  type="button"
                  onClick={() => setCurrentPage(safePage - 1)}
                  disabled={safePage <= 1}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  ← {t("prevPage")}
                </button>
                <div className="flex flex-wrap items-center justify-center gap-1">
                  {pageNumbers.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setCurrentPage(p)}
                      aria-current={p === safePage ? "page" : undefined}
                      className={`min-w-8 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                        p === safePage
                          ? "bg-slate-900 text-white"
                          : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <span className="w-full text-center text-xs text-slate-500 sm:w-auto">
                  {t("pageOf", { page: safePage, total: totalPages })}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentPage(safePage + 1)}
                  disabled={safePage >= totalPages}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  {t("nextPage")} →
                </button>
              </nav>
            )}
          </>
        )}
      </section>

      {/* Modal status unduhan */}
      {downloadState && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            downloadState.status === "done"
              ? t("downloadSuccess")
              : downloadState.status === "error"
                ? t("downloadFailed")
                : t("downloading")
          }
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4"
          onClick={() => {
            if (downloadState.status !== "downloading") setDownloadState(null)
          }}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            {downloadState.status === "downloading" && (
              <>
                <p className="text-lg font-semibold text-slate-900">
                  {t("downloading")}
                </p>
                <p className="mt-2 truncate text-sm text-slate-600">
                  {downloadState.fileName}
                </p>
              </>
            )}
            {downloadState.status === "done" && (
              <>
                <p className="text-3xl">✓</p>
                <p className="mt-2 text-lg font-semibold text-slate-900">
                  {t("downloadSuccess")}
                </p>
                <p className="mt-2 text-sm text-slate-600">
                  {t("downloadSuccessNote", { name: downloadState.fileName })}
                </p>
              </>
            )}
            {downloadState.status === "error" && (
              <>
                <p className="text-3xl">✕</p>
                <p className="mt-2 text-lg font-semibold text-slate-900">
                  {t("downloadFailed")}
                </p>
                <p className="mt-2 truncate text-sm text-slate-600">
                  {downloadState.fileName}
                </p>
              </>
            )}
            {downloadState.status !== "downloading" && (
              <button
                type="button"
                onClick={() => setDownloadState(null)}
                className="mt-5 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700"
              >
                {t("close")}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
