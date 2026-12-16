// components/DevErrorLogger.tsx
"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/utils/supabase/client";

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
        level,
        message,
        stack: stack || null,
        pathname: typeof window !== "undefined" ? window.location.pathname : null,
        user_id: userIdRef.current,
        user_agent: typeof navigator !== "undefined" ? navigator.userAgent : null,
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