import { redirect } from "next/navigation"
import { cookies } from "next/headers"
import LoginForm from "@/components/LoginForm"
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session"

export const dynamic = "force-dynamic"

export default async function HomePage() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  const session = token ? await verifySessionToken(token) : null
  if (session) redirect("/admin")

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">
        <div className="mb-6 text-center">
          <p className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
            PT. Sritrang Lingga Indonesia
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">BlurFilter</h1>
          <p className="mt-2 text-sm text-slate-600">
            Tool internal untuk mem-blur angka Jumlah Nilai Ekspor pada dokumen
            PEB (PDF).
          </p>
        </div>
        <LoginForm />
        <p className="mt-6 text-center text-xs text-slate-400">
          Akses terbatas untuk internal perusahaan. Dokumen yang diunggah
          bersifat rahasia.
        </p>
      </div>
    </main>
  )
}
