// Gambar ikon PWA BlurFilter — digambar saat request, bukan file biner.
// Alasan: push ke repo GitHub lewat connector hanya menerima file UTF-8,
// jadi ikon PNG tidak bisa di-commit sebagai file. Route /icons/[name]
// memanggil fungsi ini dan mengembalikan PNG.
// SERVER ONLY.
import { createCanvas } from "@napi-rs/canvas"

const DARK = "#0f172a"
const MID = "#475569"
const LIGHT = "#94a3b8"
const WHITE = "#ffffff"
const MOSAIC = [
  "#64748b", "#94a3b8", "#334155", "#64748b", "#94a3b8",
  "#94a3b8", "#334155", "#64748b", "#94a3b8", "#334155",
]

function roundRect(
  ctx: ReturnType<ReturnType<typeof createCanvas>["getContext"]>,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

function drawDocument(
  ctx: ReturnType<ReturnType<typeof createCanvas>["getContext"]>,
  x0: number,
  y0: number,
  w: number,
  h: number,
) {
  // Lembar dokumen.
  ctx.fillStyle = DARK
  roundRect(ctx, x0, y0, w, h, w * 0.13)
  ctx.fill()
  // Lipatan pojok kanan atas.
  ctx.fillStyle = MID
  ctx.beginPath()
  ctx.moveTo(x0 + w * 0.77, y0)
  ctx.lineTo(x0 + w, y0 + h * 0.19)
  ctx.lineTo(x0 + w * 0.77, y0 + h * 0.19)
  ctx.closePath()
  ctx.fill()
  // Baris judul.
  ctx.fillStyle = WHITE
  roundRect(ctx, x0 + w * 0.18, y0 + h * 0.17, w * 0.46, h * 0.08, 4)
  ctx.fill()
  // Dua baris teks.
  ctx.fillStyle = LIGHT
  roundRect(ctx, x0 + w * 0.18, y0 + h * 0.36, w * 0.64, h * 0.08, 4)
  ctx.fill()
  // Baris angka yang di-blur: mosaik 5x2.
  const mx = x0 + w * 0.18
  const my = y0 + h * 0.51
  const cw = w * 0.128
  const ch = h * 0.095
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 5; c++) {
      ctx.fillStyle = MOSAIC[r * 5 + c]
      ctx.fillRect(mx + c * cw, my + r * ch, cw - 1, ch - 1)
    }
  }
  // Baris bawah.
  ctx.fillStyle = LIGHT
  roundRect(ctx, x0 + w * 0.18, y0 + h * 0.79, w * 0.37, h * 0.08, 4)
  ctx.fill()
}

export type IconSpec = { size: number; maskable: boolean }

export const ICONS: Record<string, IconSpec> = {
  "icon-192.png": { size: 192, maskable: false },
  "icon-512.png": { size: 512, maskable: false },
  "icon-maskable-512.png": { size: 512, maskable: true },
  "apple-touch-icon.png": { size: 180, maskable: true },
}

export function renderIcon(name: string): Buffer | null {
  const spec = ICONS[name]
  if (!spec) return null
  const { size } = spec
  const canvas = createCanvas(size, size)
  const ctx = canvas.getContext("2d")
  if (spec.maskable) {
    // Latar penuh (zona aman maskable / apple touch).
    ctx.fillStyle = DARK
    ctx.fillRect(0, 0, size, size)
    const m = size * 0.2
    drawDocument(ctx, m, m, size - 2 * m, size - 2 * m)
  } else {
    const m = size * 0.08
    drawDocument(ctx, m, m, size - 2 * m, size - 2 * m)
  }
  return canvas.toBuffer("image/png")
}
