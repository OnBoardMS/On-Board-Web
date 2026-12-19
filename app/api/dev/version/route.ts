// app/api/dev/version/route.ts
import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { requireRole } from "@/utils/supabase/api-auth";

export async function GET() {
  // 🔒 Solo desarrolladores (antes era público)
  const auth = await requireRole(["developer"]);
  if (!auth.ok) return auth.response;

  try {
    const pkgPath = path.join(process.cwd(), "package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    return NextResponse.json({
      next: pkg.dependencies?.next || "unknown",
      react: pkg.dependencies?.react || "unknown",
      supabase: pkg.dependencies?.["@supabase/supabase-js"] || "unknown",
      node: process.version,
    });
  } catch {
    return NextResponse.json({ error: "No se pudo leer package.json" }, { status: 500 });
  }
}