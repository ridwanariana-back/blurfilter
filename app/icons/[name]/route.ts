import { NextResponse } from "next/server"
import { renderIcon } from "@/lib/icon"

export const dynamic = "force-dynamic"

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params
  const png = renderIcon(name)
  if (!png) {
    return new NextResponse("Not found", { status: 404 })
  }
  return new NextResponse(new Uint8Array(png), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  })
}
