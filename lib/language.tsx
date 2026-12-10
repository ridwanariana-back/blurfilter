// Pilihan bahasa (Indonesia default, Inggris) — client only.
// Bahasa disimpan di localStorage ("blurfilter-lang") supaya pilihan
// bertahan saat pindah halaman / login ulang.
"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { STRINGS, formatString, type Lang, type StringKey } from "./i18n"

const STORAGE_KEY = "blurfilter-lang"

type LanguageValue = {
  lang: Lang
  setLang: (lang: Lang) => void
  /** Ambil teks; vars mengisi placeholder {nama}. */
  t: (key: StringKey, vars?: Record<string, string | number>) => string
}

const LanguageContext = createContext<LanguageValue>({
  lang: "id",
  setLang: () => {},
  t: (key) => STRINGS.id[key],
})

function readStoredLang(): Lang {
  if (typeof window === "undefined") return "id"
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "id"
  } catch {
    return "id"
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("id")

  // Baca pilihan tersimpan setelah mount (hindari beda render server/client).
  useEffect(() => {
    setLangState(readStoredLang())
  }, [])

  const setLang = useCallback((next: Lang) => {
    setLangState(next)
    try {
      window.localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // localStorage tidak tersedia — bahasa tetap jalan untuk sesi ini.
    }
  }, [])

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const value = useMemo<LanguageValue>(
    () => ({
      lang,
      setLang,
      t: (key, vars) => formatString(STRINGS[lang][key], vars),
    }),
    [lang, setLang],
  )

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage(): LanguageValue {
  return useContext(LanguageContext)
}

/** Tombol alih bahasa ID / EN. */
export function LanguageToggle() {
  const { lang, setLang, t } = useLanguage()
  const base =
    "rounded-md px-2.5 py-1.5 text-xs font-semibold transition"
  return (
    <div
      role="group"
      aria-label={t("language")}
      className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white p-1"
    >
      <button
        type="button"
        onClick={() => setLang("id")}
        aria-pressed={lang === "id"}
        className={`${base} ${
          lang === "id"
            ? "bg-slate-900 text-white"
            : "text-slate-600 hover:bg-slate-100"
        }`}
      >
        ID
      </button>
      <button
        type="button"
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
        className={`${base} ${
          lang === "en"
            ? "bg-slate-900 text-white"
            : "text-slate-600 hover:bg-slate-100"
        }`}
      >
        EN
      </button>
    </div>
  )
}
