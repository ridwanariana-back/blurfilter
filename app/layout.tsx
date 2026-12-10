import type { Metadata } from "next"
import "./globals.css"
import { LanguageProvider } from "@/lib/language"

export const metadata: Metadata = {
  title: "BlurFilter — PT. Sritrang Lingga Indonesia",
  description:
    "Tool internal untuk mem-blur angka Jumlah Nilai Ekspor pada dokumen PEB (PDF).",
  robots: { index: false, follow: false },
  icons: { icon: "/favicon.svg" },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-slate-100 text-slate-900 antialiased">
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  )
}
