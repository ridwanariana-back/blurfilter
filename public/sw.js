// Service worker minimal untuk PWA BlurFilter.
// Sengaja TIDAK men-cache apa pun: aplikasi ini butuh server (login,
// proses blur, Blob) dan dokumen bersifat rahasia — semua request
// diteruskan langsung ke jaringan (network-only).
// CATATAN: handler "fetch" di bawah WAJIB ada — tanpa itu Chrome tidak
// menganggap aplikasi ini bisa di-install (tombol Install tidak muncul
// di address bar maupun di menu titik tiga).
self.addEventListener("install", (event) => {
  self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener("fetch", (event) => {
  event.respondWith(fetch(event.request))
})
