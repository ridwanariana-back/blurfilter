// Script uji deteksi & blur (tanpa DB / tanpa Blob).
// Pemakaian: npx tsx scripts/test-blur.ts <pdf-input> <pdf-output>
// Output PDF ditulis ke path yang diberikan (pakai /tmp, BUKAN repo).
// TIDAK mencetak isi/angka dokumen — hanya jumlah halaman, jumlah spot,
// dan ukuran output.
import { readFileSync, writeFileSync } from "node:fs"
import { detectAndBlur } from "../lib/blur"

async function main() {
  const [input, output] = process.argv.slice(2)
  if (!input || !output) {
    console.error("Pemakaian: npx tsx scripts/test-blur.ts <pdf-input> <pdf-output>")
    process.exit(1)
  }
  const buffer = readFileSync(input)
  const result = await detectAndBlur(buffer)
  writeFileSync(output, result.blurredPdf)
  console.log(`Halaman: ${result.pageCount}`)
  console.log(`Spot blur: ${result.spots.length}`)
  console.log(`Pratinjau: ${result.previews.length} gambar`)
  console.log(`Ukuran input: ${buffer.length} byte`)
  console.log(`Ukuran output: ${result.blurredPdf.length} byte`)
  console.log(`Output ditulis ke: ${output}`)
}

main().catch((err) => {
  console.error("GAGAL:", err instanceof Error ? err.message : err)
  process.exit(1)
})
