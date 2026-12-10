import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // @napi-rs/canvas membawa binari native (.node) dan pdfjs-dist me-require
  // paket "canvas" secara opsional — keduanya tidak bisa di-bundle webpack,
  // jadi dimuat dari node_modules saat runtime.
  serverExternalPackages: ["@napi-rs/canvas", "pdfjs-dist", "mupdf"],
  // Sertakan data font standar pdfjs (node_modules/pdfjs-dist/standard_fonts)
  // dan file worker pdfjs (pdf.worker.js, dipakai fake worker saat
  // getDocument di Node — tanpa ini loadDocument gagal dengan
  // "Setting up fake worker failed") dalam trace file server, supaya
  // lib/blur.ts bisa membacanya saat runtime (mis. di Vercel).
  outputFileTracingIncludes: {
    "/*": [
      "./node_modules/pdfjs-dist/standard_fonts/**/*",
      "./node_modules/pdfjs-dist/legacy/build/pdf.worker.js",
      "./node_modules/mupdf/dist/mupdf-wasm.wasm",
      "./node_modules/mupdf/dist/mupdf.js",
    ],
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
