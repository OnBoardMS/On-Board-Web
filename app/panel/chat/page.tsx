"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
// ChatScreen es un export con nombre: se importa con llaves
import { ChatScreen } from "@/components/chat/ChatScreen";
import { usePanelT } from "@/hooks/usePanelT";

export default function ChatPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const { t } = usePanelT();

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
    <div className="p-3 sm:p-4 md:p-6 h-full">
      <ChatScreen currentUserId={userId} />
    </div>
  );
}