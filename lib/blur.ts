// Deteksi & blur angka Jumlah Nilai Ekspor di PDF PEB.
// SERVER ONLY — jangan pernah di-import dari client component.
//
// Prinsip keamanan: tiap halaman di-render jadi gambar, angka di-blur
// (mosaik) DI ATAS gambar, lalu halaman disusun ulang menjadi PDF gambar.
// Teks di bawah blur TIDAK bisa diekstrak lagi dari PDF hasil.
//
// CATATAN: fungsi ini tidak pernah me-log isi/angka dokumen.
import { existsSync } from "node:fs"
import { join } from "node:path"
import { PDFDocument } from "pdf-lib"
import { createCanvas, type Canvas } from "@napi-rs/canvas"
import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.js"

export type BlurSpot = {
  page: number // 1-based
  x: number // pt, dari kiri
  y: number // pt, dari bawah (koordinat PDF)
  w: number // pt
  h: number // pt
}

const RENDER_SCALE = 4 // 288 dpi — teks kecil PEB tetap tajam setelah jadi gambar
const PREVIEW_SCALE = 0.5 // relatif terhadap canvas render (hasil ~skala 1 dari pt)
const PAD_PT = 2
const NUMBER_RE = /\d{1,3}(?:,\d{3})*\.\d{2}/g
const LABEL = "Jumlah Nilai Ekspor"

type TextItem = {
  str: string
  x: number
  y: number
  height: number
  width: number
}

type Line = {
  y: number
  items: TextItem[]
  text: string
}

/** Canvas factory untuk pdfjs-dist di Node (pakai @napi-rs/canvas). */
class NodeCanvasFactory {
  create(width: number, height: number) {
    const canvas = createCanvas(width, height)
    const context = canvas.getContext("2d")
    return { canvas, context }
  }
  reset(canvasAndContext: { canvas: unknown; context: unknown }, width: number, height: number) {
    const c = canvasAndContext.canvas as { width: number; height: number }
    c.width = width
    c.height = height
  }
  destroy(canvasAndContext: { canvas: unknown; context: unknown }) {
    const c = canvasAndContext.canvas as { width: number; height: number }
    c.width = 0
    c.height = 0
  }
}

/**
 * Lokasi data font standar pdfjs (Foxit/Liberation) — WAJIB agar teks
 * ter-render saat disableFontFace: true. Tanpa ini, pdfjs melewatkan semua
 * glyph (halaman hasil jadi kosong, hanya garis/kotak).
 * Dipakai salinan yang ikut terinstal bersama paket pdfjs-dist
 * (node_modules/pdfjs-dist/standard_fonts) — font TIDAK di-vendor ke repo
 * karena berupa file biner. Di Vercel, direktori ini ikut ter-trace lewat
 * outputFileTracingIncludes di next.config.ts.
 */
function standardFontDataUrl(): string | undefined {
  const candidates = [
    join(process.cwd(), "node_modules", "pdfjs-dist", "standard_fonts") + "/",
  ]
  for (const dir of candidates) {
    if (existsSync(join(dir, "FoxitSans.pfb")) || existsSync(join(dir, "LiberationSans-Regular.ttf"))) {
      return dir
    }
  }
  return undefined
}

async function loadPdf(data: Uint8Array) {
  return pdfjsLib.getDocument({
    data,
    // CATATAN — penyimpangan dari opsi awal yang direncanakan: useSystemFonts
    // HARUS false di Node. Dengan true, worker pdfjs melewatkan data font
    // standar dan mengandalkan FontFace browser (tidak ada di Node), sehingga
    // semua glyph gagal di-render dan halaman hasil jadi kosong (hanya
    // garis/kotak). Dengan false + standardFontDataUrl di bawah, teks
    // ter-render dari data font Foxit/Liberation paket pdfjs-dist.
    useSystemFonts: false,
    disableFontFace: true,
    standardFontDataUrl: standardFontDataUrl(),
    // PENTING: canvasFactory harus diberikan ke getDocument — page.render()
    // memakai factory milik transport dan mengabaikan canvasFactory di
    // parameter render(). Tanpa ini pdfjs memakai NodeCanvasFactory bawaan
    // yang me-require paket "canvas" (tidak terinstal).
    canvasFactory: new NodeCanvasFactory(),
  }).promise
}

function groupLines(items: TextItem[]): Line[] {
  // Urutkan dari atas ke bawah (y PDF besar = atas), lalu kiri ke kanan.
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x)
  const lines: Line[] = []
  for (const item of sorted) {
    const line = lines.find((l) => Math.abs(l.y - item.y) <= 2)
    if (line) {
      line.items.push(item)
    } else {
      lines.push({ y: item.y, items: [item], text: "" })
    }
  }
  for (const line of lines) {
    line.items.sort((a, b) => a.x - b.x)
    line.text = line.items.map((i) => i.str).join("")
  }
  return lines
}

/** Cari rentang item yang mencakup substring [start, end) pada teks baris. */
function spotForRange(line: Line, start: number, end: number, page: number): BlurSpot {
  let offset = 0
  let xMin = Infinity
  let xMax = -Infinity
  let yBase = line.y
  let height = 0
  for (const item of line.items) {
    const itemStart = offset
    const itemEnd = offset + item.str.length
    if (itemEnd > start && itemStart < end) {
      xMin = Math.min(xMin, item.x)
      xMax = Math.max(xMax, item.x + item.width)
      yBase = item.y
      height = Math.max(height, item.height)
    }
    offset = itemEnd
  }
  if (!isFinite(xMin)) {
    // Fallback: pakai seluruh baris.
    xMin = Math.min(...line.items.map((i) => i.x))
    xMax = Math.max(...line.items.map((i) => i.x + i.width))
    height = Math.max(...line.items.map((i) => i.height))
  }
  return {
    page,
    x: xMin - PAD_PT,
    y: yBase - PAD_PT,
    w: xMax - xMin + PAD_PT * 2,
    h: height + PAD_PT * 2,
  }
}

/** Mosaik (pixelate) satu region persegi pada canvas. */
function pixelate(
  canvas: Canvas,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const ctx = canvas.getContext("2d")
  const sx = Math.max(1, Math.floor(x))
  const sy = Math.max(1, Math.floor(y))
  const sw = Math.max(1, Math.floor(w))
  const sh = Math.max(1, Math.floor(h))
  const smallW = Math.max(1, Math.floor(sw / 12))
  const smallH = Math.max(1, Math.floor(sh / 12))
  const small = createCanvas(smallW, smallH)
  const sctx = small.getContext("2d")
  sctx.imageSmoothingEnabled = true
  sctx.drawImage(canvas as never, sx, sy, sw, sh, 0, 0, smallW, smallH)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(small as never, 0, 0, smallW, smallH, sx, sy, sw, sh)
  ctx.imageSmoothingEnabled = true
}

export async function detectAndBlur(pdfBuffer: Buffer): Promise<{
  blurredPdf: Buffer
  spots: BlurSpot[]
  previews: string[]
  pageCount: number
}> {
  const data = new Uint8Array(pdfBuffer)
  const pdf = await loadPdf(data)
  const pageCount = pdf.numPages

  // --- Tahap 1: ekstrak teks semua halaman, cari nilai target. ---
  const pagesText: { page: number; widthPt: number; heightPt: number; lines: Line[] }[] = []
  let target: string | null = null

  for (let p = 1; p <= pageCount; p++) {
    const page = await pdf.getPage(p)
    const viewport = page.getViewport({ scale: 1 })
    const content = await page.getTextContent()
    const items: TextItem[] = content.items
      .filter((it): it is typeof it & { str: string; transform: number[] } => "str" in it)
      .map((it) => {
        const t = it.transform as number[]
        return {
          str: it.str as string,
          x: t[4],
          y: t[5],
          height: Math.abs(t[3]) || (it as { height?: number }).height || 10,
          width: (it as { width?: number }).width || 0,
        }
      })
    const lines = groupLines(items)
    pagesText.push({ page: p, widthPt: viewport.width, heightPt: viewport.height, lines })

    if (!target) {
      for (const line of lines) {
        const labelIdx = line.text.indexOf(LABEL)
        if (labelIdx === -1) continue
        const after = line.text.slice(labelIdx + LABEL.length)
        const m = after.match(NUMBER_RE)
        if (m) {
          target = m[0]
          break
        }
      }
    }
  }

  if (!target) {
    throw new Error("Nilai ekspor tidak ditemukan di dokumen ini")
  }

  // --- Tahap 2: tiap kemunculan nilai target di semua halaman jadi satu spot. ---
  const spots: BlurSpot[] = []
  for (const { page, lines } of pagesText) {
    for (const line of lines) {
      let idx = line.text.indexOf(target)
      while (idx !== -1) {
        spots.push(spotForRange(line, idx, idx + target.length, page))
        idx = line.text.indexOf(target, idx + target.length)
      }
    }
  }

  if (spots.length === 0) {
    throw new Error("Nilai ekspor tidak ditemukan di dokumen ini")
  }

  // --- Tahap 3: render tiap halaman, mosaik spot, susun ulang jadi PDF gambar. ---
  const factory = new NodeCanvasFactory()
  const outPdf = await PDFDocument.create()
  const previews: string[] = []

  for (const { page: pageNum, widthPt, heightPt } of pagesText) {
    const page = await pdf.getPage(pageNum)
    const viewport = page.getViewport({ scale: RENDER_SCALE })
    const { canvas, context } = factory.create(viewport.width, viewport.height)
    await page.render({
      canvasContext: context as never,
      viewport,
    }).promise

    for (const spot of spots.filter((s) => s.page === pageNum)) {
      // Koordinat PDF (y dari bawah) -> koordinat canvas (y dari atas).
      const cx = spot.x * RENDER_SCALE
      const cy = (heightPt - (spot.y + spot.h)) * RENDER_SCALE
      const cw = spot.w * RENDER_SCALE
      const ch = spot.h * RENDER_SCALE
      pixelate(canvas, cx, cy, cw, ch)
    }

    const jpeg = canvas.toBuffer("image/jpeg", 0.95)

    // Pratinjau skala ~0.5 dari canvas render.
    const pw = Math.max(1, Math.floor(viewport.width * PREVIEW_SCALE))
    const ph = Math.max(1, Math.floor(viewport.height * PREVIEW_SCALE))
    const previewCanvas = createCanvas(pw, ph)
    const pctx = previewCanvas.getContext("2d")
    pctx.drawImage(canvas as never, 0, 0, pw, ph)
    previews.push(
      `data:image/jpeg;base64,${previewCanvas.toBuffer("image/jpeg", 0.8).toString("base64")}`,
    )

    const outPage = outPdf.addPage([widthPt, heightPt])
    const img = await outPdf.embedJpg(jpeg)
    outPage.drawImage(img, { x: 0, y: 0, width: widthPt, height: heightPt })
    factory.destroy({ canvas, context } as never)
  }

  const blurredPdf = Buffer.from(await outPdf.save())
  return { blurredPdf, spots, previews, pageCount }
}

/** Render tiap halaman PDF menjadi JPEG data URL (untuk pratinjau dokumen lama). */
export async function renderPreviews(pdfBuffer: Buffer): Promise<string[]> {
  const pdf = await loadPdf(new Uint8Array(pdfBuffer))
  const factory = new NodeCanvasFactory()
  const previews: string[] = []
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p)
    const viewport = page.getViewport({ scale: 1 })
    const { canvas, context } = factory.create(viewport.width, viewport.height)
    await page.render({
      canvasContext: context as never,
      viewport,
    }).promise
    previews.push(
      `data:image/jpeg;base64,${canvas.toBuffer("image/jpeg", 0.8).toString("base64")}`,
    )
    factory.destroy({ canvas, context } as never)
  }
  return previews
}
