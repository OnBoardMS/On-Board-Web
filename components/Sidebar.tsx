"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Briefcase, Users, FolderOpen, MessageSquare, LogOut } from "lucide-react";
import { createClient } from "@/utils/supabase/client";

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = createClient();
  const [unreadCount, setUnreadCount] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hasInitialized = useRef(false);

  useEffect(() => {
    if (hasInitialized.current) return;
    hasInitialized.current = true;

    let channel: any = null;

    const initChat = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        hasInitialized.current = false;
        return;
      }

      // Desbloquear audio
      audioRef.current = new Audio('/sounds/notification.mp3');
      const unlock = () => {
        if (audioRef.current) {
          audioRef.current.play().then(() => {
            audioRef.current!.pause();
            audioRef.current!.currentTime = 0;
          }).catch(() => {});
        }
        document.removeEventListener("click", unlock);
      };
      document.addEventListener("click", unlock);

      // 🚨 LA MAGIA: Nombre único para evitar que Supabase reutilice el canal
      const channelName = `global_chat_${user.id}_${Date.now()}`;
      channel = supabase.channel(channelName);
      
      // Primero el evento, luego el subscribe
      channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async (payload: any) => {
        if (payload.new.sender_id !== user.id) {
          
          const { count } = await supabase
            .from("messages")
            .select("*", { count: 'exact', head: true })
            .eq("is_read", false)
            .neq("sender_id", user.id);
          setUnreadCount(count || 0);

          if (audioRef.current) audioRef.current.play().catch(() => {});

          window.dispatchEvent(new CustomEvent('new_message_received', { detail: payload.new }));

          if (document.hidden && Notification.permission === "granted" && "serviceWorker" in navigator) {
            const { data: sender } = await supabase
              .from("profiles")
              .select("first_name, last_name, avatar_url")
              .eq("id", payload.new.sender_id)
              .single();

            const senderName = sender ? `${sender.first_name} ${sender.last_name}` : "Alguien";
            let senderAvatar = sender?.avatar_url;
            if (senderAvatar) {
              const sep = senderAvatar.includes('?') ? '&' : '?';
              senderAvatar = `${senderAvatar}${sep}t=${Date.now()}`;
            } else {
              senderAvatar = "/img/logo-circular.svg";
            }

            navigator.serviceWorker.ready.then((reg) => {
              reg.showNotification(`On Board - ${senderName}`, {
                body: payload.new.content,
                icon: window.location.origin + senderAvatar,
                badge: window.location.origin + "/img/logo-circular.svg",
                requireInteraction: true,
                silent: false
              });
            });
          }
        }
      });

      channel.subscribe();
    };

    initChat();

    const interval = setInterval(async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { count } = await supabase
          .from("messages")
          .select("*", { count: 'exact', head: true })
          .eq("is_read", false)
          .neq("sender_id", user.id);
        setUnreadCount(count || 0);
      }
    }, 10000);

    return () => {
      if (channel) supabase.removeChannel(channel);
      hasInitialized.current = false;
      clearInterval(interval);
    };
  }, [supabase]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/panel/login");
  };

  const MENU_ITEMS = [
    { name: "Dashboard", href: "/panel/dashboard", icon: LayoutDashboard },
    { name: "Proyectos", href: "/panel/projects", icon: Briefcase },
    { name: "Usuarios", href: "/panel/users", icon: Users },
    { name: "Biblioteca", href: "/panel/library", icon: FolderOpen },
    { name: "Chat Interno", href: "/panel/chat", icon: MessageSquare, badge: unreadCount },
  ];

  return (
    <aside className="w-64 bg-[#19212f] border-r border-white/5 flex flex-col h-full">
      <div className="h-20 flex items-center px-6 border-b border-white/5">
        <Link href="/panel/dashboard">
          <div className="relative w-32 h-10">
            <Image src="/img/logo-secundario.svg" alt="On Board Logo" fill className="object-contain object-left" />
          </div>
        </Link>
      </div>

      <nav className="flex-1 py-6 px-4 space-y-2">
        {MENU_ITEMS.map((item) => {
          const isActive = pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link key={item.name} href={item.href} className={`flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-300 ${isActive ? "bg-blue-600 text-white shadow-lg" : "text-gray-400 hover:bg-white/5 hover:text-brand-cream"}`}>
              <div className="flex items-center gap-3">
                <Icon className="h-5 w-5" />
                <span className="font-medium text-sm">{item.name}</span>
              </div>
              {item.badge !== undefined && item.badge > 0 && (
                <span className={`flex h-5 min-w-[20px] px-1.5 items-center justify-center rounded-full text-[0.65rem] font-bold text-white ${isActive ? 'bg-white/20' : 'bg-blue-600'}`}>
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-white/5">
        <button onClick={handleLogout} className="flex items-center gap-3 w-full px-4 py-3 text-red-400 hover:bg-red-500/10 hover:text-red-300 rounded-xl transition-all duration-300">
          <LogOut className="h-5 w-5" />
          <span className="font-medium text-sm">Cerrar Sesión</span>
        </button>
      </div>
    </aside>
  );
}