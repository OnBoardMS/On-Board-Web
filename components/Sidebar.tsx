"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Briefcase,
  FolderOpen,
  LogOut,
  ChevronDown,
  ChevronRight,
  Users,
  UsersRound,
  ClipboardList,
  Calendar,
  DollarSign,
  ShieldAlert
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { useMemo, useState, useEffect } from "react";
import { useSession } from "./SessionProvider";

export default function Sidebar({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const { profile } = useSession();
  
  // Estado para el menú desplegable de Administración
  const [isAdminOpen, setIsAdminOpen] = useState(false);

  // Verificamos si el usuario es administrador
  const isAdmin = profile?.role === 'admin';

  // Auto-abrir el menú de administración si estamos en una de sus rutas
  useEffect(() => {
    const adminRoutes = ['/panel/users', '/panel/clients', '/panel/jobs', '/panel/agenda', '/panel/payments'];
    if (adminRoutes.some(route => pathname.startsWith(route))) {
      setIsAdminOpen(true);
    }
  }, [pathname]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/panel/login");
  };

  // Menú principal (sin Usuarios, ya que se moverá a Administración)
  const MENU_ITEMS = [
    { name: "Dashboard", href: "/panel/dashboard", icon: LayoutDashboard },
    { name: "Proyectos", href: "/panel/projects", icon: Briefcase },
    { name: "Biblioteca", href: "/panel/library", icon: FolderOpen },
  ];

  // Sub-menú de Administración (basado en tu referencia HTML)
  const ADMIN_ITEMS = [
    { name: "Usuarios", href: "/panel/users", icon: Users },
    { name: "Clientes", href: "/panel/clients", icon: UsersRound },
    { name: "Trabajos", href: "/panel/jobs", icon: ClipboardList },
    { name: "Agenda", href: "/panel/agenda", icon: Calendar },
    { name: "Pagos", href: "/panel/payments", icon: DollarSign },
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
        {/* Renderizamos los items principales */}
        {MENU_ITEMS.map((item) => {
          const isActive = pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link 
              key={item.name} 
              href={item.href} 
              onClick={onClose}
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 ${
                isActive 
                  ? "bg-blue-600 text-white shadow-lg" 
                  : "text-gray-400 hover:bg-white/5 hover:text-brand-cream"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="font-medium text-sm">{item.name}</span>
            </Link>
          );
        })}

        {/* 👇 SECCIÓN DE ADMINISTRACIÓN (Solo para admins) */}
        {isAdmin && (
          <div className="pt-2">
            <button
              onClick={() => setIsAdminOpen(!isAdminOpen)}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-300 text-gray-400 hover:bg-white/5 hover:text-brand-cream ${
                pathname.includes('/panel/users') || pathname.includes('/panel/clients') || pathname.includes('/panel/jobs') || pathname.includes('/panel/agenda') || pathname.includes('/panel/payments') ? 'text-brand-cream bg-white/5' : ''
              }`}
            >
              <div className="flex items-center gap-3">
                <ShieldAlert className="h-5 w-5" />
                <span className="font-medium text-sm">Administración</span>
              </div>
              {isAdminOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>

            {/* Lista desplegable */}
            <div className={`overflow-hidden transition-all duration-300 ${isAdminOpen ? 'max-h-96 opacity-100 mt-1' : 'max-h-0 opacity-0'}`}>
              <div className="pl-4 space-y-1 py-1 border-l border-white/10 ml-6">
                {ADMIN_ITEMS.map((item) => {
                  const isActive = pathname.startsWith(item.href);
                  const Icon = item.icon;
                  return (
                    <Link 
                      key={item.name} 
                      href={item.href} 
                      onClick={onClose}
                      className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all duration-300 ${
                        isActive 
                          ? "bg-blue-500/20 text-blue-400 font-semibold" 
                          : "text-gray-400 hover:bg-white/5 hover:text-brand-cream"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span className="text-sm">{item.name}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </nav>

      <div className="p-4 border-t border-white/5">
        <button 
          onClick={handleLogout} 
          className="flex items-center gap-3 w-full px-4 py-3 text-red-400 hover:bg-red-500/10 hover:text-red-300 rounded-xl transition-all duration-300"
        >
          <LogOut className="h-5 w-5" />
          <span className="font-medium text-sm">Cerrar Sesión</span>
        </button>
      </div>
    </aside>
  );
}