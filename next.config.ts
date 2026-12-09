import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // @napi-rs/canvas membawa binari native (.node) dan pdfjs-dist me-require
  // paket "canvas" secara opsional — keduanya tidak bisa di-bundle webpack,
  // jadi dimuat dari node_modules saat runtime.
  serverExternalPackages: ["@napi-rs/canvas", "pdfjs-dist"],
  // Sertakan data font standar pdfjs (node_modules/pdfjs-dist/standard_fonts)
  // dalam trace file server, supaya lib/blur.ts bisa membacanya saat runtime
  // (mis. di Vercel) — bukan hanya di dev.
  outputFileTracingIncludes: {
    "/*": ["./node_modules/pdfjs-dist/standard_fonts/**/*"],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ]
  },
}

export default nextConfig
