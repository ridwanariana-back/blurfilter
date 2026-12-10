// Kamus bahasa BlurFilter — Indonesia (default) & Inggris.
// Semua teks antarmuka (gerbang login + panel admin) diambil dari sini.

export type Lang = "id" | "en"

export const STRINGS = {
  id: {
    brand: "PT. Sritrang Lingga Indonesia",
    appName: "BlurFilter",
    loginSubtitle:
      "Tool internal untuk mem-blur angka nilai pada dokumen PEB (PDF).",
    loginFooter:
      "Akses terbatas untuk internal perusahaan. Dokumen yang diunggah bersifat rahasia.",
    username: "Username",
    password: "Password",
    loginButton: "Masuk",
    loginChecking: "Memeriksa…",
    loginErrorWrong: "Username atau password salah",
    loginErrorGeneric: "Terjadi kesalahan. Coba lagi.",
    logout: "Keluar",
    adminSubtitle: "Blur angka nilai pada dokumen PEB (PDF).",
    uploadTitle: "Unggah Dokumen PEB",
    uploadDesc:
      "Pilih file PDF PEB (maksimal 20 MB per file). Angka Jumlah Nilai Ekspor, Biaya Pengangkutan, dan Asuransi (LN/DN) akan di-blur secara otomatis, lalu hasilnya bisa diunduh.",
    dropPrompt: "Seret file PDF ke sini, atau klik untuk memilih file",
    dropPromptFiles: "{n} file dipilih — klik untuk menambah file",
    dropHint: "Hanya file .pdf, maksimal 20 MB per file",
    removeFile: "Hapus",
    downloading: "Mengunduh…",
    downloadSuccess: "Download berhasil",
    downloadSuccessNote:
      "File {name} sudah tersimpan di folder Downloads.",
    downloadFailed: "Download gagal. Periksa koneksi lalu coba lagi.",
    close: "Tutup",
    processButton: "Proses & Blur",
    processButtonCount: "Proses & Blur ({n} file)",
    processing: "Memproses…",
    processingProgress: "Memproses {i} dari {n}…",
    resultTitle: "Hasil Blur",
    resultDesc: "{name} — {n} titik angka berhasil di-blur.",
    downloadResult: "Unduh PDF Hasil",
    openNewTab: "Buka di Tab Baru",
    deleteResult: "Hapus Dokumen Hasil Blur",
    documentsTitle: "Daftar Dokumen",
    noDocuments: "Belum ada dokumen yang diproses.",
    downloadShort: "Unduh",
    deleteShort: "Hapus",
    deleteConfirm: 'Hapus dokumen "{name}" beserta hasil blur-nya?',
    deleteSuccess: 'Dokumen "{name}" berhasil dihapus.',
    deleteFail: "Gagal menghapus dokumen.",
    spotsLabel: "{n} titik blur",
    pageLabel: "Halaman {n}",
    onlyPdf: "Hanya file PDF yang diterima.",
    maxSize: "Ukuran file maksimal 20 MB.",
    processFail: "Gagal memproses dokumen.",
    genericFail: "Terjadi kesalahan saat memproses dokumen.",
    successOne: "Berhasil memproses {name} — {n} titik angka di-blur.",
    successMany: "Berhasil memproses {ok} dari {n} file.",
    failedFile: "{name}: {reason}",
    language: "Bahasa",
  },
  en: {
    brand: "PT. Sritrang Lingga Indonesia",
    appName: "BlurFilter",
    loginSubtitle:
      "Internal tool to blur value figures on PEB export documents (PDF).",
    loginFooter:
      "Access is limited to company staff. Uploaded documents are confidential.",
    username: "Username",
    password: "Password",
    loginButton: "Sign in",
    loginChecking: "Checking…",
    loginErrorWrong: "Wrong username or password",
    loginErrorGeneric: "Something went wrong. Please try again.",
    logout: "Log out",
    adminSubtitle: "Blur value figures on PEB documents (PDF).",
    uploadTitle: "Upload PEB Documents",
    uploadDesc:
      "Choose PEB PDF files (max 20 MB per file). The Total Export Value, Freight Cost, and Insurance (LN/DN) figures will be blurred automatically, then the results can be downloaded.",
    dropPrompt: "Drag PDF files here, or click to choose files",
    dropPromptFiles: "{n} files selected — click to add more",
    dropHint: "Only .pdf files, max 20 MB per file",
    removeFile: "Remove",
    downloading: "Downloading…",
    downloadSuccess: "Download successful",
    downloadSuccessNote:
      "The file {name} has been saved to your Downloads folder.",
    downloadFailed: "Download failed. Check your connection and try again.",
    close: "Close",
    processButton: "Process & Blur",
    processButtonCount: "Process & Blur ({n} files)",
    processing: "Processing…",
    processingProgress: "Processing {i} of {n}…",
    resultTitle: "Blur Result",
    resultDesc: "{name} — {n} figures blurred.",
    downloadResult: "Download Blurred PDF",
    openNewTab: "Open in New Tab",
    deleteResult: "Delete Blurred Document",
    documentsTitle: "Documents",
    noDocuments: "No documents processed yet.",
    downloadShort: "Download",
    deleteShort: "Delete",
    deleteConfirm: 'Delete "{name}" together with its blurred result?',
    deleteSuccess: 'Document "{name}" deleted.',
    deleteFail: "Failed to delete the document.",
    spotsLabel: "{n} blur spots",
    pageLabel: "Page {n}",
    onlyPdf: "Only PDF files are accepted.",
    maxSize: "Maximum file size is 20 MB.",
    processFail: "Failed to process the document.",
    genericFail: "Something went wrong while processing the document.",
    successOne: "Processed {name} — {n} figures blurred.",
    successMany: "Processed {ok} of {n} files.",
    failedFile: "{name}: {reason}",
    language: "Language",
  },
} as const

export type StringKey = keyof (typeof STRINGS)["id"]

/** Ganti placeholder {nama} di teks dengan nilai yang diberikan. */
export function formatString(
  template: string,
  vars?: Record<string, string | number>,
): string {
  if (!vars) return template
  return template.replace(/\{(\w+)\}/g, (_, k) =>
    vars[k] !== undefined ? String(vars[k]) : `{${k}}`,
  )
}
