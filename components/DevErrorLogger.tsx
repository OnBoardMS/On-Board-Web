// components/DevErrorLogger.tsx
"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/utils/supabase/client";

// Mismos límites que la BD (sql/t7_paso7_limites_logs.sql): se recorta aquí para no perder el error.
const cut = (value: string | null | undefined, max: number) => (value == null ? null : value.slice(0, max));

export default function DevErrorLogger() {
  const supabase = createClient();
  const userIdRef = useRef<string | null>(null);
  const lastSentRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      userIdRef.current = data.user?.id || null;
    });

    const send = async (level: string, message: string, stack?: string) => {
      const key = `${level}:${message}`;
      const now = Date.now();
      const last = lastSentRef.current.get(key) || 0;
      if (now - last < 5000) return;
      lastSentRef.current.set(key, now);

      await supabase.from("dev_logs").insert({
        level: cut(level, 30),
        message: cut(message, 2000),
        stack: cut(stack || null, 10000),
        pathname: cut(typeof window !== "undefined" ? window.location.pathname : null, 500),
        user_id: userIdRef.current,
        user_agent: cut(typeof navigator !== "undefined" ? navigator.userAgent : null, 500),
      });
    };

    const onError = (event: ErrorEvent) => {
      send("error", event.message, event.error?.stack);
    };
    const onReject = (event: PromiseRejectionEvent) => {
      send("unhandledrejection", String(event.reason), event.reason?.stack);
    };

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onReject);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onReject);
    };
  }, [supabase]);

  return null;
}