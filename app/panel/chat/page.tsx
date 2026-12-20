"use client";

import { useEffect, useState, useMemo, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
// ChatScreen es un export con nombre: se importa con llaves
import { ChatScreen } from "@/components/chat/ChatScreen";
import { usePanelT } from "@/hooks/usePanelT";
import { useVisualViewport } from "@/hooks/useVisualViewport";
import { useChat } from "@/components/chat/ChatContext";

// Al tocar una notificación de mensaje se llega a /panel/chat?c=<conversación>: se abre esa conversación
function OpenFromNotification() {
  const params = useSearchParams();
  const router = useRouter();
  const { setActiveId } = useChat();
  const conversationId = params.get("c");

  useEffect(() => {
    if (!conversationId) return;
    setActiveId(conversationId);
    router.replace("/panel/chat");
  }, [conversationId, setActiveId, router]);

  return null;
}

export default function ChatPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const { t } = usePanelT();
  useVisualViewport();

  // Mientras se está en el chat, la página completa no se desliza (ver html.chat-lock en globals.css)
  useEffect(() => {
    document.documentElement.classList.add("chat-lock");
    return () => document.documentElement.classList.remove("chat-lock");
  }, []);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) router.push("/panel/login");
      else setUserId(data.user.id);
      setLoading(false);
    });
  }, [router, supabase]);

  if (loading) return <div className="p-8 text-sm text-panel-muted">{t.messenger.loadingChat}</div>;
  if (!userId) return null;

  return (
    // Celular: el chat ocupa exactamente el área visible (sobre el teclado), como una app.
    // Computadora: igual que antes, dentro del panel.
    <div data-chat-root className="chat-viewport fixed inset-x-0 top-[var(--vv-top,0px)] z-30 h-[var(--vv-height,100dvh)] overflow-hidden overscroll-none md:overflow-visible md:static md:z-auto md:h-full md:p-6">
      <Suspense fallback={null}>
        <OpenFromNotification />
      </Suspense>
      <ChatScreen currentUserId={userId} />
    </div>
  );
}