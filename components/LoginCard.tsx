// Gerbang login (client) — teks memakai kamus bahasa yang aktif.
"use client"

import LoginForm from "./LoginForm"
import { LanguageToggle, useLanguage } from "@/lib/language"

export default function LoginCard() {
  const { t } = useLanguage()

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">
        <div className="mb-6 flex justify-end">
          <LanguageToggle />
        </div>
        <div className="mb-6 text-center">
          <p className="text-sm font-semibold tracking-wide text-slate-500 uppercase">
            {t("brand")}
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">
            {t("appName")}
          </h1>
          <p className="mt-2 text-sm text-slate-600">{t("loginSubtitle")}</p>
        </div>
        <LoginForm />
        <p className="mt-6 text-center text-xs text-slate-400">
          {t("loginFooter")}
        </p>
      </div>
    </main>
  )
}
