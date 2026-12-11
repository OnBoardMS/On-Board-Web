"use client";

import { useEffect, useState, useRef } from "react";
import { createClient } from "@/utils/supabase/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { User, LogOut, Settings, ChevronDown, Menu } from "lucide-react";

export default function PanelNavbar({ title }: { title: string }) {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    let currentUserId: string | null = null;

    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUser(user);
        currentUserId = user.id;
        const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
        if (data) setProfile(data);
        
        await supabase.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", user.id);
      }
    };
    fetchUser();

    const interval = setInterval(async () => {
      if (currentUserId) {
        await supabase.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", currentUserId);
      }
    }, 10000);

    const handleBeforeUnload = () => {
      if (currentUserId) {
        fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/profiles?id=eq.${currentUserId}`, {
          method: 'PATCH',
          headers: {
            'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            'Authorization': `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!}`,
            'Content-Type': 'application/json',
            'Prefer': 'return=minimal'
          },
          body: JSON.stringify({ last_seen_at: new Date(Date.now() - 100000).toISOString() }),
          keepalive: true 
        });
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      clearInterval(interval);
    };
  }, [supabase]);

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
      
      {/* 👇 LADO IZQUIERDO: Rayitas en móvil + Título */}
      <div className="flex items-center gap-4">
        <button 
          onClick={() => window.dispatchEvent(new Event('toggle-mobile-sidebar'))} 
          className="md:hidden p-2 -ml-2 text-gray-400 hover:text-white hover:bg-white/5 rounded-xl transition-colors"
        >
          <Menu className="h-6 w-6" />
        </button>
        <h1 className="text-xl font-display font-semibold text-brand-cream hidden sm:block">{title}</h1>
      </div>

      {/* 👇 LADO DERECHO: Menú de Perfil */}
      <div className="relative" ref={menuRef}>
        <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="flex items-center gap-3 hover:bg-white/5 py-1.5 px-2 rounded-full transition-colors">
          {profile?.avatar_url ? (
            <img src={profile.avatar_url} alt="Profile" className="h-9 w-9 rounded-full object-cover border border-white/10" />
          ) : (
            <div className="h-9 w-9 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-400 font-bold border border-white/10">
              {profile?.first_name?.[0] || <User className="h-4 w-4" />}
            </div>
          )}
          <span className="hidden sm:block text-sm text-brand-cream font-medium">{profile?.first_name || "Mi Cuenta"}</span>
          <ChevronDown className={`h-4 w-4 text-gray-500 transition-transform ${isMenuOpen ? 'rotate-180' : ''}`} />
        </button>

        {isMenuOpen && (
          <div className="absolute right-0 mt-2 w-56 bg-[#19212f] border border-white/10 rounded-2xl shadow-2xl py-2 animate-in fade-in slide-in-from-top-2 duration-200">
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

    </header>
  );
}