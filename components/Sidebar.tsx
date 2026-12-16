// components/Sidebar.tsx
"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard, Briefcase, FolderOpen, LogOut, ChevronDown, ChevronRight,
  Users, UsersRound, Calendar, DollarSign, ShieldAlert, Image as ImageIcon,
  ShieldCheck, History, Terminal,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { useMemo, useState, useEffect } from "react";
import { useSession } from "./SessionProvider";

export default function Sidebar({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const { profile } = useSession();
  const [isAdminOpen, setIsAdminOpen] = useState(false);

  const role = profile?.role;
  const isDeveloper = role === 'developer';
  const isAdmin = role === 'admin';
  const isSupervisor = role === 'supervisor';
  const isAdminOrAbove = isDeveloper || isAdmin || isSupervisor;
  const canSeeAdminMenu = isAdminOrAbove;

  useEffect(() => {
    const adminRoutes = ['/panel/users', '/panel/clients', '/panel/calendar', '/panel/payments', '/panel/portfolio', '/panel/permissions', '/panel/audit'];
    if (adminRoutes.some(route => pathname.startsWith(route))) setIsAdminOpen(true);
  }, [pathname]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/panel/login");
  };

  const MENU_ITEMS = [
    { name: "Dashboard", href: "/panel/dashboard", icon: LayoutDashboard },
    { name: "Proyectos", href: "/panel/projects", icon: Briefcase },
    { name: "Biblioteca", href: "/panel/library", icon: FolderOpen },
  ];

  const ADMIN_ITEMS = [
    { name: "Portafolio", href: "/panel/portfolio", icon: ImageIcon, show: isDeveloper || isAdmin },
    { name: "Usuarios", href: "/panel/users", icon: Users, show: isDeveloper || isAdmin },
    { name: "Clientes", href: "/panel/clients", icon: UsersRound, show: isAdminOrAbove },
    { name: "Agenda", href: "/panel/calendar", icon: Calendar, show: isAdminOrAbove },
    { name: "Pagos", href: "/panel/payments", icon: DollarSign, show: isAdminOrAbove },
    { name: "Permisos", href: "/panel/permissions", icon: ShieldCheck, show: isAdminOrAbove },
    { name: "Auditoría", href: "/panel/audit", icon: History, show: isAdminOrAbove },
  ];

  return (
    <aside className="w-64 bg-[#19212f] border-r border-white/5 flex flex-col h-full">
      <div className="h-20 flex items-center px-6 border-b border-white/5">
        <Link href="/panel/dashboard" onClick={onClose}>
          <div className="relative w-32 h-10">
            <Image src="/img/logo-secundario.svg" alt="On Board Logo" fill className="object-contain object-left" />
          </div>
        </Link>
      </div>

      <nav className="flex-1 py-6 px-4 space-y-2 overflow-y-auto overflow-x-hidden">
        {MENU_ITEMS.map((item) => {
          const isActive = pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link key={item.name} href={item.href} onClick={onClose}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 ${isActive ? "bg-blue-600 text-white shadow-lg" : "text-gray-400 hover:bg-white/5 hover:text-brand-cream"}`}>
              <Icon className="h-5 w-5" />
              <span className="font-medium text-sm">{item.name}</span>
            </Link>
          );
        })}

        {canSeeAdminMenu && (
          <div className="pt-2">
            <button onClick={() => setIsAdminOpen(!isAdminOpen)}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-300 text-gray-400 hover:bg-white/5 hover:text-brand-cream ${['/panel/users','/panel/clients','/panel/calendar','/panel/payments','/panel/portfolio','/panel/permissions','/panel/audit'].some(r => pathname.includes(r)) ? 'text-brand-cream bg-white/5' : ''}`}>
              <div className="flex items-center gap-3">
                <ShieldAlert className="h-5 w-5" />
                <span className="font-medium text-sm">Administración</span>
              </div>
              {isAdminOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>

            <div className={`overflow-hidden transition-all duration-300 ${isAdminOpen ? 'max-h-96 opacity-100 mt-1' : 'max-h-0 opacity-0'}`}>
              <div className="pl-4 space-y-1 py-1 border-l border-white/10 ml-6">
                {ADMIN_ITEMS.filter(item => item.show).map((item) => {
                  const isActive = pathname.startsWith(item.href);
                  const Icon = item.icon;
                  return (
                    <Link key={item.name} href={item.href} onClick={onClose}
                      className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-300 ${isActive ? "bg-blue-500/20 text-blue-400 font-semibold" : "text-gray-400 hover:bg-white/5 hover:text-brand-cream"}`}>
                      <Icon className="h-4 w-4" />
                      <span className="text-sm">{item.name}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {isDeveloper && (
          <div className="pt-2">
            <Link
              href="/panel/dev"
              onClick={onClose}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 ${
                pathname.startsWith('/panel/dev')
                  ? "bg-blue-600 text-white shadow-lg"
                  : "text-gray-400 hover:bg-white/5 hover:text-brand-cream"
              }`}
            >
              <Terminal className="h-5 w-5" />
              <span className="font-medium text-sm">Consola Dev</span>
            </Link>
          </div>
        )}
      </nav>

      <div className="p-4 border-t border-white/5">
        <button onClick={handleLogout}
          className="flex items-center gap-3 w-full px-4 py-3 text-red-400 hover:bg-red-500/10 hover:text-red-300 rounded-xl transition-all duration-300">
          <LogOut className="h-5 w-5" />
          <span className="font-medium text-sm">Cerrar Sesión</span>
        </button>
      </div>
    </aside>
  );
}