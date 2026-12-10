import { redirect } from "next/navigation"
import { cookies } from "next/headers"
import LoginCard from "@/components/LoginCard"
import { SESSION_COOKIE, verifySessionToken } from "@/lib/session"

export const dynamic = "force-dynamic"

export default async function HomePage() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  const session = token ? await verifySessionToken(token) : null
  if (session) redirect("/admin")

  return <LoginCard />
}
