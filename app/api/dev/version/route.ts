// app/api/dev/version/route.ts
import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET() {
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