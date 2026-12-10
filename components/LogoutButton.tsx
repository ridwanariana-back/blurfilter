"use client"

import { useRouter } from "next/navigation"
import { useLanguage } from "@/lib/language"

export default function LogoutButton() {
  const router = useRouter()
  const { t } = useLanguage()

  async function handleLogout() {
    try {
      await fetch("/api/logout", { method: "POST" })
    } finally {
      router.push("/")
      router.refresh()
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
    >
      {t("logout")}
    </button>
  )
}
