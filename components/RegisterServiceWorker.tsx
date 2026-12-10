// Daftarkan service worker PWA (satu kali, kalau browser mendukung).
"use client"

import { useEffect } from "react"

export default function RegisterServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Tanpa service worker, web tetap jalan normal — hanya tombol
        // "Install" bawaan browser yang tidak muncul.
      })
    }
  }, [])
  return null
}
