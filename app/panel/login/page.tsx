"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import Image from "next/image";
import Link from "next/link";
import { AlertTriangle, ArrowLeft, ArrowRight, Loader2, Lock, Mail } from "lucide-react";
import { usePanelT } from "@/hooks/usePanelT";
import { translations } from "@/data/translations";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const supabase = createClient();
  const { t, language } = usePanelT();
  const L = t.login;
  const hero = translations[language].hero;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
    setError(L.badCredentials);
    setLoading(false);
    } else {
      // Registrar el login en auditoría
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
    <div className="min-h-screen w-full bg-panel-bg lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">

      {/* Marca (solo computadora) */}
      <aside className="hidden lg:flex relative flex-col bg-panel-surface border-r border-panel-line px-12 xl:px-16 pt-12 pb-28 overflow-hidden">
        <div className="my-auto w-full max-w-[600px]">
          <Link href="/" className="relative mb-4 block w-48 xl:w-56 aspect-[16/7] rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60">
            <Image src="/img/logo-principal.svg" alt="On Board Logo" fill className="object-contain object-left" priority />
          </Link>
          <p className="font-display text-[56px] xl:text-[76px] 2xl:text-[84px] font-bold leading-[1.02] tracking-[-0.035em] text-brand-cream">
            {hero.title1}<span className="block text-blue-400">{hero.title2}</span>
          </p>
          <p className="mt-6 max-w-[34ch] text-[18px] xl:text-[20px] leading-relaxed text-panel-muted">
            {hero.subtitle}
          </p>
        </div>

      </aside>

      {/* Formulario */}
      <main className="min-h-screen lg:min-h-0 flex flex-col items-center justify-center px-5 py-12 sm:px-8">
        <div className="w-full max-w-[400px]">

          <div className="flex flex-col items-center mb-8">
            <Link href="/" className="lg:hidden mb-6 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60">
              <div className="relative w-52 h-20 sm:w-60 sm:h-24">
                <Image src="/img/logo-principal.svg" alt="On Board Logo" fill className="object-contain" priority />
              </div>
            </Link>
            <h1 className="font-display text-[24px] sm:text-[28px] font-bold tracking-[-0.025em] text-brand-cream text-center">{L.title}</h1>
          </div>

          <form onSubmit={handleLogin} className="panel-card p-6 sm:p-7 space-y-5">

            {error && (
              <div role="alert" className="flex items-start gap-2.5 rounded-xl bg-state-danger/15 px-3.5 py-3 text-sm text-state-danger">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="login-email" className="panel-label">{L.email}</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@onboardteam.com"
                  className="panel-input py-3.5 pl-11"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="panel-label">{L.password}</label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="panel-input py-3.5 pl-11"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="panel-btn-primary w-full mt-2 py-3.5"
            >
              {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> {L.signingIn}</> : <>{L.signIn} <ArrowRight className="h-4 w-4" /></>}
            </button>
          </form>

          <div className="text-center mt-6">
            {/* Botón con recarga completa para mostrar el Preloader */}
            <button
              onClick={() => window.location.href = "/"}
              className="inline-flex items-center gap-1.5 rounded-lg px-1 text-[13px] text-panel-muted hover:text-brand-cream transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> {L.backHome}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
