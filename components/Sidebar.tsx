// components/Sidebar.tsx
"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Briefcase,
  Users,
  FolderOpen,
  LogOut,
} from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { useMemo } from "react";

// 👇 Recibimos onClose como prop opcional
export default function Sidebar({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push("/panel/login");
  };

  const MENU_ITEMS = [
    { name: "Dashboard", href: "/panel/dashboard", icon: LayoutDashboard },
    { name: "Proyectos", href: "/panel/projects", icon: Briefcase },
    { name: "Usuarios", href: "/panel/users", icon: Users },
    { name: "Biblioteca", href: "/panel/library", icon: FolderOpen },
  ];

  return (
    <aside className="w-64 bg-[#19212f] border-r border-white/5 flex flex-col h-full">
      <div className="h-20 flex items-center px-6 border-b border-white/5">
        <Link href="/panel/dashboard" onClick={onClose}> {/* 👈 Cerramos al hacer clic */}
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
            <Link 
              key={item.name} 
              href={item.href} 
              onClick={onClose} // 👈 Cerramos al hacer clic en una opción
              className={`flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-300 ${
                isActive 
                  ? "bg-blue-600 text-white shadow-lg" 
                  : "text-gray-400 hover:bg-white/5 hover:text-brand-cream"
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon className="h-5 w-5" />
                <span className="font-medium text-sm">{item.name}</span>
              </div>
            </Link>
          );
        })}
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