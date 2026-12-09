import type { Metadata } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "BlurFilter — PT. Sritrang Lingga Indonesia",
  description:
    "Tool internal untuk mem-blur angka Jumlah Nilai Ekspor pada dokumen PEB (PDF).",
  robots: { index: false, follow: false },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-slate-100 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  )
}
