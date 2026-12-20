// app/api/app-version/route.ts
// Versión publicada del sitio: el panel la consulta al volver a la app para saber si debe recargarse.
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(
    { version: process.env.NEXT_PUBLIC_BUILD_ID || "dev" },
    { headers: { "Cache-Control": "no-store" } }
  );
}
