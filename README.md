# BlurFilter — PT. Sritrang Lingga Indonesia

Tool internal untuk mem-blur angka **Jumlah Nilai Ekspor** pada dokumen PEB
(PDF), lalu mengunduh atau menghapus hasil blur-nya.

## Cara kerja (keamanan)

Isi PDF **tetap vektor** (tajam seperti PDF asli di zoom berapa pun). Hanya
kotak angkanya yang berupa gambar: angka nilai ekspor di-blur dengan
**mosaik (pixelate)**, lalu teks angka itu **dihapus dari PDF dengan redaksi
MuPDF** (`mupdf`, lisensi AGPL-3.0 — kode repo ini sudah public), dan tambalan
mosaik ditempel di atas area yang diredaksi. Teks di bawah blur **tidak bisa
diekstrak lagi** dari PDF hasil (bukan sekadar kotak overlay).

Deteksi: baris yang mengandung label "Jumlah Nilai Ekspor" dibaca, angka di
kanan label diambil sebagai nilai target, lalu setiap kemunculan nilai yang
sama di semua halaman (termasuk kolom Nilai Ekspor pada tabel barang) ikut
di-blur. Dua bidang lain ikut di-blur (hanya di baris labelnya): **39. Biaya
Pengangkutan** dan **40. Asuransi (LN/DN)**. Jika label/nilai tidak ditemukan,
proses gagal dengan 422 dan tidak ada file yang disimpan.

## Fitur

- **Multi-dokumen**: pilih/seret beberapa file PDF sekaligus — masing-masing
  diproses berurutan, hasilnya muncul satu per satu dengan pratinjau dan
  tombol unduh sendiri. File yang gagal tidak menghentikan file lain.
- **Dua bahasa**: Indonesia (default) dan Inggris. Tombol ID/EN ada di
  gerbang login dan di header admin; pilihan tersimpan di localStorage.
  Kamus ada di `lib/i18n.ts`, penyedia bahasa di `lib/language.tsx`.
- **Favicon**: logo dokumen dengan baris angka yang di-blur (mosaik) di
  `public/favicon.svg` — tampil di tab browser.

## Setup

```bash
npm install
cp .env.example .env.local   # lalu isi nilainya
npm run dev                  # http://localhost:3000
```

### Variabel environment

| Variabel | Keterangan |
| --- | --- |
| `DATABASE_URL` | Connection string Neon Postgres (tabel `users` & `documents` sudah dibuat) |
| `BLOB_STORE_ID` | ID Vercel Blob store privat (mis. `store_...`) — auth pakai OIDC otomatis di Vercel |
| `BLOB_READ_WRITE_TOKEN` | Opsional, alternatif dari `BLOB_STORE_ID` (token statis store) |
| `AUTH_SECRET` | Secret untuk menandatangani cookie sesi JWT (HS256) |

## Skema database (sudah ada di Neon — jangan buat migrasi yang mengubahnya)

- `users(id UUID, username unique, password_hash, created_at)` — password
  disimpan sebagai hash bcrypt. Buat user admin dengan hash bcrypt dari
  password yang dipilih (jangan simpan password plaintext di mana pun).
- `documents(id UUID, original_name, original_blob_pathname, original_blob_url, blurred_blob_pathname, blurred_blob_url, size_bytes BIGINT, blur_spots INT, created_at)`

## Perintah

```bash
npm run dev        # mode pengembangan
npm run build      # build produksi (next build)
npm start          # jalankan hasil build
npm run lint       # eslint
npm run test:blur  # uji deteksi & blur: npx tsx scripts/test-blur.ts <pdf> <output>
```

## Catatan keamanan

- **Repo ini public.** Jangan pernah menaruh secret (connection string,
  token, password) di file, commit, atau laporan. Isi secret hanya lewat
  environment variable (`.env.local` / dashboard Vercel). File `.env*` dan
  `*.pdf` sudah ada di `.gitignore`.
- Aplikasi ini sengaja `noindex, nofollow` (robots.txt + header
  `X-Robots-Tag`) — tool internal, bukan untuk mesin pencari.
- URL Vercel Blob tidak pernah dikirim ke client. Unduhan selalu diproksi
  lewat API server (`/api/documents/[id]/download`) sebagai attachment.
- Semua halaman `/admin` dan `/api/*` (kecuali `/api/login` dan
  `/api/logout`) membutuhkan cookie sesi yang valid.
- Dokumen PEB bersifat rahasia. Jangan menyalin PDF contoh ke repo, jangan
  mengunggahnya ke layanan lain, dan jangan mencetak angka dokumen ke log.
