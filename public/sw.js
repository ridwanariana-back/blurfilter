// Service worker minimal untuk PWA BlurFilter.
// Sengaja TIDAK men-cache halaman/API: aplikasi ini butuh server
// (login, proses blur, Blob) — service worker hanya memenuhi syarat
// install (Chrome/Android/Edge) dan tidak menyimpan data dokumen.
self.addEventListener("install", (event) => {
  self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim())
})
