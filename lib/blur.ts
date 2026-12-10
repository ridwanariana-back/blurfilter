// Deteksi & blur angka nilai di PDF PEB.
// SERVER ONLY — jangan pernah di-import dari client component.
//
// Prinsip keamanan & kualitas (vektor dipertahankan):
//  1. Deteksi posisi angka dengan pdf.js.
//  2. Render HANYA kotak angka itu, buat tambalan (patch) mosaik.
//  3. Hapus teks angka dari PDF asli dengan redaksi MuPDF — teks di bawah
//     blur TIDAK bisa diekstrak lagi dari PDF hasil.
//  4. Tempel patch mosaik di atas area yang sudah diredaksi dengan pdf-lib.
// Hasilnya: seluruh isi lain tetap vektor (tajam seperti PDF asli di zoom
// berapa pun), hanya kotak angkanya yang berupa gambar blur.
//
// Bidang yang di-blur:
//  - 38. Jumlah Nilai Ekspor — nilainya diambil dari baris label, lalu
//    SEMUA kemunculan nilai yang sama di semua halaman ikut di-blur
//    (termasuk kolom 54. Nilai Ekspor pada tabel barang). Perbandingan
//    nilai TIDAK sensitif format: "251,496.00" di kolom 38 sama dengan
//    "251,496" di kolom 54 (tabel sering tanpa desimal).
//  - 39. Biaya Pengangkutan — hanya angka di baris label itu.
//  - 40. Asuransi (LN/DN) — hanya angka di baris label itu.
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

const PATCH_SCALE = 4 // 288 dpi untuk tambalan mosaik (kotak angka saja)
const PREVIEW_SCALE = 2 // pratinjau dari PDF hasil (vektor) — cukup tajam di admin
const PAD_PT = 2
// Angka dalam berbagai format PEB: "251,496.00", "251,496" (kolom 54 tabel
// barang sering TANPA desimal), "476.93", "100,800.0000".
// Bentuk regex-nya sengaja dua alternatif:
//  - angka dengan desimal 2 digit TEPAT ("\.\d{2}") TANPA lookahead di
//    belakangnya, dan
//  - angka bulat (dengan koma ribuan) yang TIDAK boleh diikuti digit,
//    koma, atau titik.
// Alasannya: item teks pdf.js sering menempel tanpa spasi, jadi
// "251,496.00" + "41." (kolom sebelah) menjadi "251,496.0041." di teks
// baris. Kalau desimalnya rakus (\.\d+) atau ada lookahead (?![\d,]),
// regex menelan "0041" / menolak "251,496.00" sehingga nilainya salah
// atau hilang. Dengan dua alternatif ini, "251,496.0041." cocok sebagai
// "251,496.00" (benar) dan "40028090" (kode tarif) tidak cocok sama sekali.
const NUMBER_RE =
  /(?<![\d,])(?:\d{1,3}(?:,\d{3})*\.\d{2}|\d{1,3}(?:,\d{3})*(?![\d,.]))/g
const LABEL = "Jumlah Nilai Ekspor"
// Label tambahan: angkanya di-blur hanya di baris label itu (bukan semua
// kemunculan di dokumen, supaya tidak kena bidang lain yang kebetulan
// nilainya sama).
const EXTRA_LABELS = ["Biaya Pengangkutan", "Asuransi"]

/**
 * Samakan format angka untuk perbandingan nilai: buang pemisah ribuan,
 * lalu buang nol desimal yang tidak berarti. "251,496.00", "251,496" dan
 * "251496.00" semuanya menjadi "251496".
 */
function normalizeNumber(s: string): string {
  const clean = s.replace(/,/g, "")
  const [intPart, fracPart = ""] = clean.split(".")
  const intNorm = intPart.replace(/^0+(?=\d)/, "") || "0"
  const fracNorm = fracPart.replace(/0+$/, "")
  return fracNorm ? `${intNorm}.${fracNorm}` : intNorm
}

function numbersEqual(a: string, b: string): boolean {
  return normalizeNumber(a) === normalizeNumber(b)
}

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

/**
 * Cari angka pertama setelah sebuah label di satu baris.
 * Pencarian label memakai teks tanpa spasi (item teks pdf.js kadang
 * terpecah "Biaya" / "Pengangkutan" tanpa spasi di antaranya), lalu angka
 * yang ditemukan dicari lagi di teks asli baris itu untuk posisi spot-nya.
 * Mengembalikan { value, start, end } dalam indeks teks asli, atau null.
 */
function findNumberAfterLabel(
  line: Line,
  label: string,
): { value: string; start: number; end: number } | null {
  const normText = line.text.replace(/\s/g, "")
  const normLabel = label.replace(/\s/g, "")
  const labelIdx = normText.indexOf(normLabel)
  if (labelIdx === -1) return null
  const after = normText.slice(labelIdx + normLabel.length)
  const m = after.match(NUMBER_RE)
  if (!m) return null
  const value = m[0]
  const start = line.text.indexOf(value)
  if (start === -1) return null
  return { value, start, end: start + value.length }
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
  // Spot dari label tambahan (Biaya Pengangkutan, Asuransi) — sudah
  // terikat ke baris labelnya masing-masing.
  const extraSpots: BlurSpot[] = []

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

    for (const line of lines) {
      if (!target) {
        const found = findNumberAfterLabel(line, LABEL)
        if (found) target = found.value
      }
      for (const extraLabel of EXTRA_LABELS) {
        const found = findNumberAfterLabel(line, extraLabel)
        if (found) {
          extraSpots.push(spotForRange(line, found.start, found.end, p))
        }
      }
    }
  }

  if (!target) {
    throw new Error("Nilai ekspor tidak ditemukan di dokumen ini")
  }

  // --- Tahap 2: tiap kemunculan nilai target di semua halaman jadi satu spot,
  // ditambah spot label tambahan. Duplikat (kotak yang sama) dibuang.
  // Perbandingan memakai NILAI numerik (bukan teks persis), karena kolom 54
  // sering menulis nilai tanpa desimal ("251,496") sementara kolom 38
  // menulisnya dengan desimal ("251,496.00"). ---
  const spots: BlurSpot[] = []
  const seen = new Set<string>()
  function addSpot(spot: BlurSpot) {
    const key = `${spot.page}|${spot.x.toFixed(1)}|${spot.y.toFixed(1)}|${spot.w.toFixed(1)}|${spot.h.toFixed(1)}`
    if (seen.has(key)) return
    seen.add(key)
    spots.push(spot)
  }
  for (const { page, lines } of pagesText) {
    for (const line of lines) {
      for (const m of line.text.matchAll(NUMBER_RE)) {
        if (m.index === undefined) continue
        if (numbersEqual(m[0], target)) {
          addSpot(spotForRange(line, m.index, m.index + m[0].length, page))
        }
      }
    }
  }
  for (const spot of extraSpots) addSpot(spot)

  if (spots.length === 0) {
    throw new Error("Nilai ekspor tidak ditemukan di dokumen ini")
  }

  // --- Tahap 3: buat tambalan mosaik untuk tiap spot (render kotak saja). ---
  const factory = new NodeCanvasFactory()
  const patches: { spot: BlurSpot; jpeg: Buffer }[] = []

  for (const { page: pageNum, heightPt } of pagesText) {
    const pageSpots = spots.filter((s) => s.page === pageNum)
    if (pageSpots.length === 0) continue
    const page = await pdf.getPage(pageNum)
    const viewport = page.getViewport({ scale: PATCH_SCALE })
    const { canvas, context } = factory.create(viewport.width, viewport.height)
    await page.render({
      canvasContext: context as never,
      viewport,
    }).promise

    for (const spot of pageSpots) {
      // Koordinat PDF (y dari bawah) -> koordinat canvas (y dari atas).
      const cx = spot.x * PATCH_SCALE
      const cy = (heightPt - (spot.y + spot.h)) * PATCH_SCALE
      const cw = Math.max(1, Math.floor(spot.w * PATCH_SCALE))
      const ch = Math.max(1, Math.floor(spot.h * PATCH_SCALE))
      pixelate(canvas, cx, cy, cw, ch)
      // Potong hanya kotak yang sudah dimosaik.
      const patchCanvas = createCanvas(cw, ch)
      const pctx = patchCanvas.getContext("2d")
      pctx.drawImage(canvas as never, cx, cy, cw, ch, 0, 0, cw, ch)
      patches.push({ spot, jpeg: patchCanvas.toBuffer("image/jpeg", 0.95) })
    }
    factory.destroy({ canvas, context } as never)
  }

  // --- Tahap 4: redaksi MuPDF — hapus teks angka dari PDF asli (vektor utuh). ---
  const redacted = await redactWithMuPDF(pdfBuffer, spots, pagesText)

  // --- Tahap 5: tempel tambalan mosaik di atas area yang diredaksi. ---
  const outPdf = await PDFDocument.load(redacted)
  for (const { spot, jpeg } of patches) {
    const img = await outPdf.embedJpg(jpeg)
    const outPage = outPdf.getPage(spot.page - 1)
    outPage.drawImage(img, { x: spot.x, y: spot.y, width: spot.w, height: spot.h })
  }
  const blurredPdf = Buffer.from(await outPdf.save())

  // --- Tahap 6: pratinjau dari PDF hasil (render vektor, bukan raster penuh). ---
  const previews = await renderPreviews(blurredPdf, PREVIEW_SCALE)
  return { blurredPdf, spots, previews, pageCount }
}

/**
 * Hapus teks di dalam tiap spot dari PDF asli dengan MuPDF (redaction).
 * MuPDF memakai koordinat y dari ATAS, sedangkan spot kita y dari BAWAH,
 * jadi dikonversi dulu. Garis/kotak dan gambar tidak disentuh
 * (image_method=0, line_art_method=0), hanya teks yang dihapus.
 */
async function redactWithMuPDF(
  pdfBuffer: Buffer,
  spots: BlurSpot[],
  pagesText: { page: number; widthPt: number; heightPt: number }[],
): Promise<Buffer> {
  const mupdf = (await import("mupdf")) as typeof import("mupdf")
  const doc = mupdf.Document.openDocument(
    new Uint8Array(pdfBuffer),
    "application/pdf",
  ) as InstanceType<typeof mupdf.PDFDocument>
  try {
    for (const { page: pageNum, heightPt } of pagesText) {
      const pageSpots = spots.filter((s) => s.page === pageNum)
      if (pageSpots.length === 0) continue
      const page = doc.loadPage(pageNum - 1)
      for (const spot of pageSpots) {
        const rect: [number, number, number, number] = [
          spot.x,
          heightPt - (spot.y + spot.h),
          spot.x + spot.w,
          heightPt - spot.y,
        ]
        const annot = page.createAnnotation("Redact")
        annot.setRect(rect)
        annot.update()
      }
      page.applyRedactions(false, 0, 0, 0)
    }
    const out = doc.saveToBuffer("garbage=4")
    return Buffer.from(out.asUint8Array())
  } finally {
    doc.destroy()
  }
}

/** Render tiap halaman PDF menjadi JPEG data URL (untuk pratinjau dokumen lama). */
export async function renderPreviews(pdfBuffer: Buffer, scale = 1): Promise<string[]> {
  const pdf = await loadPdf(new Uint8Array(pdfBuffer))
  const factory = new NodeCanvasFactory()
  const previews: string[] = []
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p)
    const viewport = page.getViewport({ scale })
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
