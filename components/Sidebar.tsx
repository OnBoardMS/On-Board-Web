// components/Sidebar.tsx
"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard, Briefcase, FolderOpen, LogOut, ChevronDown, ChevronRight,
  Users, UsersRound, Calendar, DollarSign, ShieldAlert, Image as ImageIcon,
  ShieldCheck, History, Terminal, Code2,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { forgetPushDevice } from "@/utils/push";
import { useMemo, useState, useEffect } from "react";
import { useSession } from "./SessionProvider";
import { usePanelT } from "@/hooks/usePanelT";

export default function Sidebar({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const { profile } = useSession();
  const { t } = usePanelT();
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isDevOpen, setIsDevOpen] = useState(false);

  const role = profile?.role;
  const isDeveloper = role === 'developer';
  const isAdmin = role === 'admin';
  const isSupervisor = role === 'supervisor';
  const isAdminOrAbove = isDeveloper || isAdmin || isSupervisor;
  const canSeeAdminMenu = isAdminOrAbove;

  useEffect(() => {
    const adminRoutes = ['/panel/users', '/panel/clients', '/panel/calendar', '/panel/payments', '/panel/portfolio', '/panel/permissions', '/panel/audit'];
    if (adminRoutes.some(route => pathname.startsWith(route))) setIsAdminOpen(true);
    if (pathname.startsWith('/panel/dev')) setIsDevOpen(true);
  }, [pathname]);

  const handleLogout = async () => {
    // Este dispositivo deja de recibir notificaciones push de esta cuenta
    await forgetPushDevice(supabase);
    await supabase.auth.signOut();
    router.push("/panel/login");
  };

  const MENU_ITEMS = [
    { name: t.nav.dashboard, href: "/panel/dashboard", icon: LayoutDashboard },
    { name: t.nav.projects, href: "/panel/projects", icon: Briefcase },
    { name: t.nav.library, href: "/panel/library", icon: FolderOpen },
  ];

  const ADMIN_ITEMS = [
    { name: t.nav.portfolio, href: "/panel/portfolio", icon: ImageIcon, show: isDeveloper || isAdmin },
    { name: t.nav.users, href: "/panel/users", icon: Users, show: isDeveloper || isAdmin },
    { name: t.nav.clients, href: "/panel/clients", icon: UsersRound, show: isAdminOrAbove },
    { name: t.nav.calendar, href: "/panel/calendar", icon: Calendar, show: isAdminOrAbove },
    { name: t.nav.payments, href: "/panel/payments", icon: DollarSign, show: isAdminOrAbove },
    { name: t.nav.permissions, href: "/panel/permissions", icon: ShieldCheck, show: isAdminOrAbove },
    { name: t.nav.audit, href: "/panel/audit", icon: History, show: isAdminOrAbove },
  ];

  return (
    <aside className="w-64 bg-panel-surface/70 border-r border-panel-line flex flex-col h-full">
      <div className="h-16 flex items-center px-6 border-b border-panel-line">
        <Link href="/panel/dashboard" onClick={onClose} className="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60">
          <div className="relative w-32 h-9">
            <Image src="/img/logo-secundario.svg" alt="On Board Logo" fill className="object-contain object-left" />
          </div>
        </Link>
      </div>

      <nav className="flex-1 py-5 px-3 space-y-1 overflow-y-auto overflow-x-hidden">
        {MENU_ITEMS.map((item) => {
          const isActive = pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link key={item.name} href={item.href} onClick={onClose}
              aria-current={isActive ? "page" : undefined}
              className={`group flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60 ${isActive ? "bg-panel-raised text-brand-cream ring-1 ring-panel-line2" : "text-panel-muted hover:bg-white/[0.04] hover:text-brand-cream"}`}>
              <Icon className={`h-[18px] w-[18px] shrink-0 ${isActive ? "text-blue-400" : "text-panel-dim group-hover:text-panel-muted"}`} strokeWidth={1.8} />
              <span>{item.name}</span>
            </Link>
          );
        })}

        {canSeeAdminMenu && (
          <div className="pt-5">
            <button onClick={() => setIsAdminOpen(!isAdminOpen)}
              aria-expanded={isAdminOpen}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-[10px] text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60 ${['/panel/users','/panel/clients','/panel/calendar','/panel/payments','/panel/portfolio','/panel/permissions','/panel/audit'].some(r => pathname.includes(r)) ? 'text-brand-cream' : 'text-panel-dim hover:text-panel-muted'}`}>
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-3.5 w-3.5" strokeWidth={2} />
                <span>{t.nav.admin}</span>
              </div>
              {isAdminOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>

            <div className={`overflow-hidden -mx-1 px-1 transition-all duration-200 ease-out ${isAdminOpen ? 'max-h-96 opacity-100 mt-0.5 py-0.5' : 'max-h-0 opacity-0'}`}>
              <div className="space-y-1">
                {ADMIN_ITEMS.filter(item => item.show).map((item) => {
                  const isActive = pathname.startsWith(item.href);
                  const Icon = item.icon;
                  return (
                    <Link key={item.name} href={item.href} onClick={onClose}
                      aria-current={isActive ? "page" : undefined}
                      className={`group flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60 ${isActive ? "bg-panel-raised text-brand-cream ring-1 ring-panel-line2" : "text-panel-muted hover:bg-white/[0.04] hover:text-brand-cream"}`}>
                      <Icon className={`h-[18px] w-[18px] shrink-0 ${isActive ? "text-blue-400" : "text-panel-dim group-hover:text-panel-muted"}`} strokeWidth={1.8} />
                      <span>{item.name}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {isDeveloper && (
          <div className="pt-5">
            <button onClick={() => setIsDevOpen(!isDevOpen)}
              aria-expanded={isDevOpen}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-[10px] text-xs font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60 ${pathname.startsWith('/panel/dev') ? 'text-brand-cream' : 'text-panel-dim hover:text-panel-muted'}`}>
              <div className="flex items-center gap-2">
                <Code2 className="h-3.5 w-3.5" strokeWidth={2} />
                <span>{t.nav.developers}</span>
              </div>
              {isDevOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
            </button>

            <div className={`overflow-hidden -mx-1 px-1 transition-all duration-200 ease-out ${isDevOpen ? 'max-h-96 opacity-100 mt-0.5 py-0.5' : 'max-h-0 opacity-0'}`}>
              <div className="space-y-1">
                <Link
                  href="/panel/dev"
                  onClick={onClose}
                  aria-current={pathname.startsWith('/panel/dev') ? "page" : undefined}
                  className={`group flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60 ${
                    pathname.startsWith('/panel/dev')
                      ? "bg-panel-raised text-brand-cream ring-1 ring-panel-line2"
                      : "text-panel-muted hover:bg-white/[0.04] hover:text-brand-cream"
                  }`}
                >
                  <Terminal className={`h-[18px] w-[18px] shrink-0 ${pathname.startsWith('/panel/dev') ? "text-blue-400" : "text-panel-dim group-hover:text-panel-muted"}`} strokeWidth={1.8} />
                  <span>{t.nav.console}</span>
                </Link>
              </div>
            </div>
          </div>
        )}
      </nav>

      <div className="p-3 border-t border-panel-line">
        <button onClick={handleLogout}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-[10px] text-sm font-medium text-panel-muted hover:bg-state-danger/10 hover:text-state-danger transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-state-danger/50">
          <LogOut className="h-[18px] w-[18px]" strokeWidth={1.8} />
          <span>{t.nav.logout}</span>
        </button>
      </div>
    </aside>
  );
}
