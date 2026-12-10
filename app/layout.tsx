import type { Metadata } from "next"
import "./globals.css"
import { LanguageProvider } from "@/lib/language"
import RegisterServiceWorker from "@/components/RegisterServiceWorker"

export const metadata: Metadata = {
  title: "BlurFilter — PT. Sritrang Lingga Indonesia",
  description:
    "Tool internal untuk mem-blur angka Jumlah Nilai Ekspor pada dokumen PEB (PDF).",
  robots: { index: false, follow: false },
  icons: {
    icon: "/favicon.svg",
    apple: "/icons/apple-touch-icon.png",
  },
  // PWA: bisa di-install di Windows, Android, dan iOS (Add to Home Screen).
  manifest: "/manifest.webmanifest",
  themeColor: "#0f172a",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "BlurFilter",
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-slate-100 text-slate-900 antialiased">
        <LanguageProvider>
          <RegisterServiceWorker />
          {children}
        </LanguageProvider>
      </body>
    </html>
  )
}
