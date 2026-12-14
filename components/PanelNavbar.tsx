// components/PanelNavbar.tsx
"use client";

import { useEffect, useState, useRef } from "react";
import { createClient } from "@/utils/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { User, LogOut, Settings, ChevronDown, Menu, Bell, Globe, Check } from "lucide-react";
import { useSession } from "./SessionProvider";
import { useNotifications } from "./NotificationContext";
import { useLanguage } from "./LanguageContext";

export default function PanelNavbar({ title }: { title: string }) {
  const { user, profile } = useSession();
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const { language, setLanguage } = useLanguage();
  
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    if (!user?.id) return;
    const interval = setInterval(async () => {
      await supabase.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", user.id);
    }, 10000);
    return () => clearInterval(interval);
  }, [user, supabase]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setIsMenuOpen(false);
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) setIsNotifOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = async () => {
    if (user) {
       const pastDate = new Date(Date.now() - 10 * 60000).toISOString();
       await supabase.from("profiles").update({ last_seen_at: pastDate }).eq("id", user.id);
    }
    await supabase.auth.signOut();
    router.push("/panel/login");
  };

  return (
    <header className="h-20 flex items-center justify-between px-4 md:px-8 border-b border-white/5 bg-[#070a12]/80 backdrop-blur-md sticky top-0 z-50">
      
      <div className="flex items-center gap-4">
        <button onClick={() => window.dispatchEvent(new Event('toggle-mobile-sidebar'))} className="md:hidden p-2 -ml-2 text-gray-400 hover:text-white hover:bg-white/5 rounded-xl transition-colors">
          <Menu className="h-6 w-6" />
        </button>
        <h1 className="text-xl font-display font-semibold text-brand-cream hidden sm:block">{title}</h1>
      </div>

      <div className="flex items-center gap-2 sm:gap-4">
        
        <button 
          onClick={() => setLanguage(language === 'es' ? 'en' : 'es')}
          className="p-2 text-gray-400 hover:text-white hover:bg-white/5 rounded-full transition-colors"
          title="Cambiar idioma"
        >
          <Globe className="h-5 w-5" />
        </button>

        <div className="relative" ref={notifRef}>
          <button 
            onClick={() => setIsNotifOpen(!isNotifOpen)} 
            className="relative p-2 text-gray-400 hover:text-white hover:bg-white/5 rounded-full transition-colors"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-2 flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
              </span>
            )}
          </button>

          {isNotifOpen && (
            // 👇 AQUÍ ESTÁ EL TRUCO: fixed en móvil para que ocupe todo el ancho, absolute en PC.
            <div className="fixed sm:absolute top-[80px] sm:top-auto left-4 right-4 sm:left-auto sm:right-0 sm:w-80 bg-[#19212f] border border-white/10 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 z-[100]">
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/5 bg-[#0f1520]">
                <h3 className="text-sm font-semibold text-brand-cream">Notificaciones</h3>
                {unreadCount > 0 && (
                  <button onClick={markAllAsRead} className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1">
                    <Check className="h-3 w-3" /> Marcar leídas
                  </button>
                )}
              </div>
              <div className="max-h-[60vh] sm:max-h-72 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-sm text-gray-500">No tienes notificaciones.</div>
                ) : (
                  notifications.map((n) => (
                    <Link 
                      key={n.id} 
                      href={n.link || "#"}
                      onClick={() => markAsRead(n.id)}
                      className={`block px-4 py-3 border-b border-white/5 transition-colors hover:bg-white/5 ${!n.is_read ? 'bg-blue-500/5' : ''}`}
                    >
                      <div className="flex gap-3">
                        {!n.is_read && <div className="w-2 h-2 mt-1.5 rounded-full bg-blue-500 shrink-0"></div>}
                        <div className="min-w-0 flex-1">
                          <p className={`text-sm ${!n.is_read ? 'text-brand-cream font-medium' : 'text-gray-300'}`}>{n.title}</p>
                          <p className="text-xs text-gray-400 mt-0.5 line-clamp-2">{n.message}</p>
                          <p className="text-[10px] text-gray-500 mt-1">
                            {new Date(n.created_at).toLocaleTimeString('en-US', { 
                              timeZone: 'America/Chicago', 
                              hour: '2-digit', 
                              minute: '2-digit',
                              hour12: true 
                            })} (Nashville)
                          </p>
                        </div>
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="relative ml-1 sm:ml-2" ref={menuRef}>
          <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="flex items-center gap-2 sm:gap-3 hover:bg-white/5 py-1.5 px-2 rounded-full transition-colors">
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt="Profile" className="h-9 w-9 rounded-full object-cover border border-white/10" />
            ) : (
              <div className="h-9 w-9 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-400 font-bold border border-white/10">
                {profile?.first_name?.[0] || <User className="h-4 w-4" />}
              </div>
            )}
            <span className="hidden md:block text-sm text-brand-cream font-medium">{profile?.first_name || "Mi Cuenta"}</span>
            <ChevronDown className={`hidden sm:block h-4 w-4 text-gray-500 transition-transform ${isMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {isMenuOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-[#19212f] border border-white/10 rounded-2xl shadow-2xl py-2 animate-in fade-in slide-in-from-top-2 duration-200 z-[100]">
              <div className="px-4 py-2 border-b border-white/5 mb-2">
                <p className="text-sm font-medium text-brand-cream truncate">{profile?.first_name} {profile?.last_name}</p>
                <p className="text-xs text-gray-500 truncate">{user?.email}</p>
              </div>
              <Link href="/panel/profile" onClick={() => setIsMenuOpen(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-300 hover:text-white hover:bg-white/5 transition-colors">
                <Settings className="h-4 w-4" /> Editar Perfil
              </Link>
              <button onClick={handleLogout} className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-400 hover:bg-red-500/10 transition-colors mt-1">
                <LogOut className="h-4 w-4" /> Cerrar Sesión
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}