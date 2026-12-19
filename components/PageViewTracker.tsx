// components/PageViewTracker.tsx
"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

export default function PageViewTracker() {
  const pathname = usePathname();
  const supabase = createClient();
  const userIdRef = useRef<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      userIdRef.current = data.user?.id || null;
    });
  }, [supabase]);

  useEffect(() => {
    if (!pathname) return;
    const key = `pv:${pathname}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");

    supabase.from("page_views").insert({
      // Mismo límite que la BD (sql/t7_paso7_limites_logs.sql)
      pathname: pathname.slice(0, 500),
      user_id: userIdRef.current,
    }).then(() => {});
  }, [pathname, supabase]);

  return null;
}