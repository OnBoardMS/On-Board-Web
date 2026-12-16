"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Lock, Mail } from "lucide-react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
    setError("Credenciales incorrectas. Por favor, verifica tu email y contraseña.");
    setLoading(false);
    } else {
      // 👇 Registrar el login en auditoría
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("first_name, last_name, role")
          .eq("id", user.id)
          .single();
        await supabase.from("audit_logs").insert({
          user_id: user.id,
          user_name: prof ? `${prof.first_name} ${prof.last_name || ""}`.trim() : user.email,
          user_role: prof?.role,
          action: "login",
          description: "Inició sesión",
        });
      }
      router.push("/panel/dashboard");
      router.refresh();
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#070a12] relative overflow-hidden">
      
      <div className="absolute top-1/4 left-1/4 h-[300px] w-[300px] rounded-full bg-blue-600/10 blur-[100px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 h-[300px] w-[300px] rounded-full bg-[#425474]/20 blur-[100px] pointer-events-none" />

      <div className="w-full max-w-md p-8 relative z-10">
        
        <div className="flex flex-col items-center mb-10">
          {/* Aquí mantenemos el Link interno porque es navegación dentro de la app */}
          <Link href="/">
            <div className="relative w-56 h-20 sm:w-64 sm:h-24 mb-4">
              <Image src="/img/logo-principal.svg" alt="On Board Logo" fill className="object-contain" priority />
            </div>
          </Link>
          <p className="text-gray-400 text-sm mt-2">Acceso al Panel Interno</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-5 bg-[#19212f]/50 p-8 rounded-3xl border border-white/5 backdrop-blur-xl shadow-2xl">
          
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm p-3 rounded-xl text-center">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[0.7rem] font-medium uppercase tracking-wider text-gray-400 mb-2">
              Correo Electrónico
            </label>
            <div className="relative">
              <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@onboardteam.com"
                className="w-full bg-[#070a12] border border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-sm text-brand-cream placeholder:text-gray-600 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-[0.7rem] font-medium uppercase tracking-wider text-gray-400 mb-2">
              Contraseña
            </label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-[#070a12] border border-white/10 rounded-xl py-3.5 pl-11 pr-4 text-sm text-brand-cream placeholder:text-gray-600 focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-4 text-sm font-semibold text-white transition-all duration-300 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Ingresando..." : "Ingresar al Panel"}
            {!loading && <ArrowRight className="h-4 w-4" />}
          </button>
        </form>
        
        <div className="text-center mt-8">
          {/* 👇 CAMBIO AQUÍ: Botón con recarga completa para mostrar el Preloader 👇 */}
          <button 
            onClick={() => window.location.href = "/"} 
            className="text-xs text-gray-500 hover:text-brand-cream transition-colors"
          >
            ← Volver a la página principal
          </button>
        </div>

      </div>
    </div>
  );
}