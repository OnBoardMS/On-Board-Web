// components/PanelNavbar.tsx
"use client";

import PreviewImage from "@/components/PreviewImage";
import { useEffect, useState, useRef } from "react";
import { createClient } from "@/utils/supabase/client";
import { forgetPushDevice } from "@/utils/push";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { User, LogOut, Settings, ChevronDown, Menu, Bell, Globe, Check } from "lucide-react";
import { useSession } from "./SessionProvider";
import { useNotifications } from "./NotificationContext";
import { useLanguage } from "./LanguageContext";
import { formatTimeNashville } from "@/utils/formatDate";
import { usePanelT } from "@/hooks/usePanelT";
import type { PanelDictionary } from "@/data/panelTranslations";

// Título de la barra según la ruta (así cada página no tiene que traducirlo)
const TITLE_BY_PATH: [prefix: string, key: keyof PanelDictionary["titles"]][] = [
  ["/panel/dashboard", "dashboard"], ["/panel/projects/", "projectDetail"], ["/panel/projects", "projects"],
  ["/panel/library", "library"], ["/panel/portfolio", "portfolio"], ["/panel/users", "users"],
  ["/panel/clients", "clients"], ["/panel/calendar", "calendar"], ["/panel/payments", "payments"],
  ["/panel/permissions", "permissions"], ["/panel/audit", "audit"], ["/panel/dev", "dev"], ["/panel/profile", "profile"],
];

export default function PanelNavbar({ title }: { title: string }) {
  const { t } = usePanelT();
  const pathname = usePathname();
  const titleKey = TITLE_BY_PATH.find(([prefix]) => pathname?.startsWith(prefix))?.[1];
  const shownTitle = titleKey ? t.titles[titleKey] : title;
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
    // Este dispositivo deja de recibir notificaciones push de esta cuenta
    await forgetPushDevice(supabase);
    await supabase.auth.signOut();
    router.push("/panel/login");
  };

  return (
    <header className="h-16 flex items-center justify-between px-4 md:px-10 border-b border-panel-line bg-panel-bg/85 backdrop-blur-md sticky top-0 z-50">
      
      <div className="flex items-center gap-3 min-w-0">
        <button onClick={() => window.dispatchEvent(new Event('toggle-mobile-sidebar'))} aria-label={t.navbar.openMenu} className="md:hidden h-10 w-10 -ml-1 grid place-items-center text-panel-muted hover:text-brand-cream hover:bg-white/[0.05] rounded-[10px] transition-colors">
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="text-[15px] sm:text-[17px] font-display font-semibold tracking-[-0.01em] text-brand-cream truncate">{shownTitle}</h1>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        
        <button 
          onClick={() => setLanguage(language === 'es' ? 'en' : 'es')}
          className="h-10 px-3 flex items-center gap-1.5 rounded-[10px] text-panel-muted ring-1 ring-panel-line2 hover:text-brand-cream hover:bg-white/[0.04] transition-colors"
          title={t.navbar.changeLanguage}
          aria-label={t.navbar.changeLanguage}
        >
          <Globe className="h-[18px] w-[18px]" strokeWidth={1.8} />
          <span className="hidden sm:inline text-xs font-semibold uppercase">{language}</span>
        </button>

        <div className="relative" ref={notifRef}>
          <button 
            onClick={() => setIsNotifOpen(!isNotifOpen)} 
            aria-label={t.navbar.notifications}
            aria-expanded={isNotifOpen}
            className={`relative h-10 w-10 grid place-items-center rounded-[10px] ring-1 ring-panel-line2 transition-colors ${isNotifOpen ? 'bg-panel-raised text-brand-cream' : 'text-panel-muted hover:text-brand-cream hover:bg-white/[0.04]'}`}
          >
            <Bell className="h-[18px] w-[18px]" strokeWidth={1.8} />
            {unreadCount > 0 && (
              <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-state-danger ring-2 ring-panel-bg" />
            )}
          </button>

          {isNotifOpen && (
            <div className="fixed sm:absolute top-[72px] sm:top-auto sm:mt-2 left-4 right-4 sm:left-auto sm:right-0 sm:w-96 bg-panel-raised rounded-2xl shadow-pop overflow-hidden animate-pop-in origin-top-right z-[100]">
              <div className="flex items-center justify-between px-5 py-4 border-b border-panel-line">
                <h3 className="text-sm font-display font-semibold text-brand-cream">{t.navbar.notifications}</h3>
                {unreadCount > 0 && (
                  <button onClick={markAllAsRead} className="text-xs font-medium text-blue-400 hover:text-brand-cream flex items-center gap-1 transition-colors">
                    <Check className="h-3.5 w-3.5" /> {t.navbar.markAllRead}
                  </button>
                )}
              </div>
              <div className="max-h-[60vh] sm:max-h-80 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="px-6 py-10 text-center">
                    <Bell className="h-6 w-6 text-panel-dim mx-auto mb-2" strokeWidth={1.6} />
                    <p className="text-sm text-panel-muted">{t.navbar.noNotifications}</p>
                  </div>
                ) : (
                  notifications.map((n) => (
                    <Link 
                      key={n.id} 
                      href={n.link || "#"}
                      onClick={() => markAsRead(n.id)}
                      className={`block px-5 py-3.5 border-b border-panel-line last:border-0 transition-colors hover:bg-white/[0.04] ${!n.is_read ? 'bg-blue-400/[0.06]' : ''}`}
                    >
                      <div className="flex gap-3">
                        <div className={`w-2 h-2 mt-1.5 rounded-full shrink-0 ${!n.is_read ? 'bg-blue-400' : 'bg-transparent'}`}></div>
                        <div className="min-w-0 flex-1">
                          <p className={`text-sm leading-snug ${!n.is_read ? 'text-brand-cream font-semibold' : 'text-panel-muted'}`}>{n.title}</p>
                          <p className="text-[13px] text-panel-muted mt-0.5 line-clamp-2">{n.message}</p>
                          <p className="text-[11px] text-panel-dim mt-1.5 tabular-nums">
                            {formatTimeNashville(n.created_at)} (Nashville)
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

        <div className="relative" ref={menuRef}>
          <button onClick={() => setIsMenuOpen(!isMenuOpen)} aria-expanded={isMenuOpen} className={`flex items-center gap-2.5 h-10 pl-1 pr-1 sm:pr-3 rounded-full transition-colors ${isMenuOpen ? 'bg-panel-raised' : 'hover:bg-white/[0.04]'}`}>
            {profile?.avatar_url ? (
              <PreviewImage src={profile.avatar_url} alt="Profile" className="h-8 w-8 rounded-full object-cover ring-2 ring-panel-line2" />
            ) : (
              <div className="h-8 w-8 rounded-full bg-blue-500 flex items-center justify-center text-white text-xs font-display font-bold ring-2 ring-panel-line2">
                {profile?.first_name?.[0] || <User className="h-4 w-4" />}
              </div>
            )}
            <span className="hidden md:block text-sm text-brand-cream font-medium">{profile?.first_name || t.navbar.myAccount}</span>
            <ChevronDown className={`hidden sm:block h-4 w-4 text-panel-dim transition-transform duration-200 ${isMenuOpen ? 'rotate-180' : ''}`} />
          </button>

          {isMenuOpen && (
            <div className="absolute right-0 mt-2 w-64 bg-panel-raised rounded-2xl shadow-pop p-1.5 animate-pop-in origin-top-right z-[100]">
              <div className="px-3.5 py-3 mb-1 border-b border-panel-line">
                <p className="text-sm font-semibold text-brand-cream truncate">{profile?.first_name} {profile?.last_name}</p>
                <p className="text-xs text-panel-muted truncate mt-0.5">{user?.email}</p>
              </div>
              <Link href="/panel/profile" onClick={() => setIsMenuOpen(false)} className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm text-panel-muted hover:text-brand-cream hover:bg-white/[0.05] transition-colors">
                <Settings className="h-4 w-4" /> {t.navbar.editProfile}
              </Link>
              <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm text-state-danger hover:bg-state-danger/10 transition-colors">
                <LogOut className="h-4 w-4" /> {t.navbar.logout}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
