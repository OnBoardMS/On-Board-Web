// app/panel/dashboard/page.tsx
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import PanelSplash from "@/components/PanelSplash";

// La primera vez que se abre el Dashboard (al iniciar sesión) se espera a tener todo antes de mostrarlo.
// Las siguientes visitas dentro de la misma sesión muestran el panel y el indicador de carga de siempre.
let dashboardLoadedOnce = false;
import Link from "next/link";
import { AlertTriangle, ArrowRight, Briefcase, CalendarDays, Clock, DollarSign, Flame, Loader2, MapPin, MessageSquare, Users } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import PanelNavbar from "@/components/PanelNavbar";
import { useSession } from "@/components/SessionProvider";
import { useChat } from "@/components/chat/ChatContext";
import { useRealtimeRefetch } from "@/hooks/useRealtimeRefetch";
import { usePanelT } from "@/hooks/usePanelT";
import { listJobs, sortJobs, type Job } from "@/utils/jobs";
import { computePaymentTotals, listPayments, type Payment } from "@/utils/payments";
import { assigneeLabel } from "@/utils/visits";
import { NASHVILLE_TZ, formatDateMDY, formatShortMD, formatTime12h, todayNashville } from "@/utils/formatDate";

type Visit = {
  id: string; titulo: string; fecha: string; hora: string | null; lugar: string | null;
  client?: { nombre: string } | null;
  assigned_ids?: string[] | null;
};

type Member = { id: string; first_name: string; last_name: string; color: string | null; role: string };

const money = (n: number) => `$${n.toLocaleString()}`;
const initials = (p: { first_name?: string; last_name?: string }) =>
  `${p.first_name?.[0] ?? ""}${p.last_name?.[0] ?? ""}`.toUpperCase();

export default function DashboardPage() {
  const supabase = useMemo(() => createClient(), []);
  const { profile, loading: sessionLoading } = useSession();
  const { t, locale } = usePanelT();
  const d = t.dashboard;
  const { onlineUsers, totalUnread } = useChat();

  const role = profile?.role;
  const isDesigner = role === "designer" || role === "filmmaker";
  // Mismo criterio que el menú lateral para Agenda y Pagos
  const isAdminOrAbove = role === "developer" || role === "admin" || role === "supervisor";

  const [jobs, setJobs] = useState<Job[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [team, setTeam] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);

  const today = todayNashville();
  // Último día del mes actual (Nashville): la agenda del Dashboard va de hoy a fin de mes
  const monthEnd = useMemo(() => {
    const [y, m] = today.split("-").map(Number);
    return `${today.slice(0, 7)}-${String(new Date(y, m, 0).getDate()).padStart(2, "0")}`;
  }, [today]);

  const fetchJobs = useCallback(async () => {
    const data = await listJobs(supabase, isDesigner && profile?.id ? profile.id : undefined);
    if (data) setJobs(data);
  }, [supabase, isDesigner, profile?.id]);

  const fetchPayments = useCallback(async () => {
    if (!isAdminOrAbove) return;
    const data = await listPayments(supabase);
    if (data) setPayments(data);
  }, [supabase, isAdminOrAbove]);

  const fetchVisits = useCallback(async () => {
    if (!isAdminOrAbove) return;
    const { data } = await supabase
      .from("visits")
      .select("*, client:clients(nombre)")
      .gte("fecha", today)
      .lte("fecha", monthEnd)
      .order("fecha", { ascending: true })
      .order("hora", { ascending: true });
    if (data) setVisits(data as Visit[]);
  }, [supabase, isAdminOrAbove, today, monthEnd]);

  const fetchTeam = useCallback(async () => {
    const { data } = await supabase
      .from("profiles")
      .select("id, first_name, last_name, color, role")
      .neq("role", "pending")
      .order("first_name");
    if (data) setTeam(data as Member[]);
  }, [supabase]);

  useEffect(() => {
    if (sessionLoading || !profile) return;
    let active = true;
    Promise.all([fetchJobs(), fetchPayments(), fetchVisits(), fetchTeam()]).finally(() => {
      if (active) { setLoading(false); dashboardLoadedOnce = true; }
    });
    return () => { active = false; };
  }, [sessionLoading, profile, fetchJobs, fetchPayments, fetchVisits, fetchTeam]);

  useRealtimeRefetch("dashboard-jobs", [{ table: "jobs" }], () => fetchJobs());
  useRealtimeRefetch("dashboard-payments", [{ table: "payments" }], () => fetchPayments());
  useRealtimeRefetch("dashboard-visits", [{ table: "visits" }], () => fetchVisits());

  // Fecha de hoy arriba del saludo. Se pone ya en el navegador: la página se arma de antemano en el servidor
  // (el día en que se publicó) y, si se calculara al dibujar, no coincidiría con la de hoy (error de React #425/#422).
  const [todayLabel, setTodayLabel] = useState("");
  useEffect(() => {
    const weekday = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: NASHVILLE_TZ }).format(new Date());
    setTodayLabel(`${weekday.charAt(0).toUpperCase()}${weekday.slice(1)}, ${formatDateMDY(today)}`);
  }, [locale, today]);

  // --- Datos derivados ---
  const activeJobs = jobs.filter(j => j.estado !== "Entregado");
  const lateJobs = activeJobs.filter(j => j.due_date && j.due_date < today);
  const inReview = activeJobs.filter(j => j.estado === "En revisión");
  const urgent = sortJobs(activeJobs).slice(0, 5);

  const totals = computePaymentTotals(payments, today);
  const upcomingCharges = payments.filter(p => p.estado !== "Pagado").slice(0, 4);

  const onlineFirst = [...team].sort((a, b) => Number(!!onlineUsers[b.id]) - Number(!!onlineUsers[a.id]));
  const onlineCount = team.filter(m => onlineUsers[m.id]).length;
  const teamFirstNames = useMemo(() => Object.fromEntries(team.map(m => [m.id, m.first_name])), [team]);


  const stats = [
    { label: isDesigner ? d.myActiveProjects : d.activeProjects, value: activeJobs.length, icon: Briefcase, href: "/panel/projects", tone: "text-blue-400" },
    { label: d.overdue, value: lateJobs.length, icon: AlertTriangle, href: "/panel/projects", tone: lateJobs.length ? "text-state-danger" : "text-panel-dim" },
    { label: d.inReview, value: inReview.length, icon: Clock, href: "/panel/projects", tone: inReview.length ? "text-state-warn" : "text-panel-dim" },
    { label: d.unreadMessages, value: totalUnread, icon: MessageSquare, href: "/panel/chat", tone: totalUnread ? "text-blue-400" : "text-panel-dim" },
  ];

  return (
    <>
      <PanelSplash show={loading && !dashboardLoadedOnce && (sessionLoading || !!profile)} />
      <PanelNavbar title="Resumen General" />

      <div className="px-4 pt-8 pb-24 md:px-10 md:py-10 max-w-[1280px] mx-auto w-full">
        {/* Saludo */}
        <div className="mb-8">
          <p className="text-[13px] font-medium text-panel-muted tabular-nums">{todayLabel || "\u00a0"}</p>
          <h2 className="mt-1 font-display text-[28px] sm:text-[32px] font-bold tracking-[-0.025em] text-brand-cream">
            {d.greeting}{profile?.first_name ? `, ${profile.first_name}` : ""}
          </h2>
        </div>

        {loading ? (
          <div className="flex justify-center py-24"><Loader2 className="h-6 w-6 text-blue-400 animate-spin" /></div>
        ) : (
          <>
            {/* Cifras */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
              {stats.map(s => (
                <Link key={s.label} href={s.href}
                  className="group bg-panel-surface rounded-2xl p-4 sm:p-5 shadow-card transition-[box-shadow,transform] duration-200 ease-out hover:shadow-card-hover hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-medium text-panel-muted">{s.label}</span>
                    <s.icon className={`h-4 w-4 ${s.tone}`} />
                  </div>
                  <p className="mt-3 font-display text-[34px] leading-none font-bold tracking-[-0.03em] text-brand-cream tabular-nums">{s.value}</p>
                </Link>
              ))}
            </div>

            <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-5">
              {/* Proyectos urgentes */}
              <section className="lg:col-span-2 bg-panel-surface rounded-2xl shadow-card">
                <header className="flex items-center justify-between px-5 sm:px-6 pt-5 pb-4 border-b border-panel-line">
                  <h3 className="flex items-center gap-2 font-display text-[17px] font-bold tracking-[-0.01em] text-brand-cream">
                    <Briefcase className="h-4 w-4 text-blue-400" />
                    {isDesigner ? d.myUrgentProjects : d.urgentProjects}
                  </h3>
                  <Link href="/panel/projects" className="inline-flex items-center gap-1 text-[13px] font-medium text-blue-400 hover:text-blue-300">
                    {d.viewBoard} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </header>
                {urgent.length === 0 ? (
                  <p className="px-6 py-12 text-center text-sm text-panel-dim">{d.noPendingProjects}</p>
                ) : (
                  <ul className="divide-y divide-panel-line">
                    {urgent.map(job => {
                      const late = !!job.due_date && job.due_date < today;
                      return (
                        <li key={job.id}>
                          <Link href={`/panel/projects/${job.id}`}
                            className="flex items-center gap-4 px-5 sm:px-6 py-3.5 transition-colors hover:bg-white/[0.03] focus-visible:outline-none focus-visible:bg-white/[0.04]">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <p className="truncate font-semibold text-[14.5px] text-brand-cream">{job.titulo}</p>
                                {job.prioridad === "Alta" && <Flame className="h-3.5 w-3.5 shrink-0 text-state-warn" aria-label={d.highPriority} />}
                              </div>
                              <p className="mt-0.5 truncate text-[13px]">
                                <span className="text-blue-400">{job.client?.nombre || t.common.noClient}</span>
                                <span className="text-panel-dim"> · {t.jobStages[job.estado] ?? job.estado}{!isDesigner && job.assigned ? ` · ${job.assigned.first_name}` : ""}</span>
                              </p>
                            </div>
                            {job.due_date ? (
                              <span className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold tabular-nums ${late ? "bg-state-danger/15 text-state-danger" : "bg-white/[0.05] text-panel-muted"}`}>
                                {late && <AlertTriangle className="h-3 w-3" />}{formatShortMD(job.due_date)}
                              </span>
                            ) : (
                              <span className="shrink-0 text-[12px] text-panel-dim">{t.common.noDate}</span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              {/* Columna derecha */}
              <div className="flex flex-col gap-4 md:gap-5">
                {isAdminOrAbove && (
                  <section className="bg-panel-surface rounded-2xl shadow-card p-5 sm:p-6">
                    <header className="flex items-center justify-between">
                      <h3 className="flex items-center gap-2 font-display text-[17px] font-bold tracking-[-0.01em] text-brand-cream">
                        <CalendarDays className="h-4 w-4 text-blue-400" /> {d.monthSchedule}
                      </h3>
                      <Link href="/panel/calendar" className="text-[13px] font-medium text-blue-400 hover:text-blue-300">{d.open}</Link>
                    </header>
                    {visits.length === 0 ? (
                      <p className="mt-4 text-sm text-panel-dim">{d.nothingMonth}</p>
                    ) : (
                      <ul className="mt-4 space-y-3 max-h-[440px] overflow-y-auto overscroll-contain -mr-2 pr-2">
                        {visits.map(v => (
                          <li key={v.id} className="flex gap-3">
                            <span className="w-[68px] shrink-0 pt-0.5 tabular-nums">
                              <span className={`block text-[12.5px] font-semibold ${v.fecha === today ? "text-blue-400" : "text-brand-cream/85"}`}>{v.fecha === today ? t.calendar.today : formatShortMD(v.fecha)}</span>
                              <span className="block text-[12px] text-blue-400">{v.hora ? formatTime12h(v.hora) : t.common.allDay}</span>
                            </span>
                            <div className="min-w-0">
                              <p className="text-[14px] font-semibold leading-snug text-brand-cream [overflow-wrap:anywhere]">{v.titulo}</p>
                              <p className="mt-0.5 text-[12.5px] text-panel-dim [overflow-wrap:anywhere]">
                                {[v.client?.nombre, assigneeLabel(v.assigned_ids, teamFirstNames)].filter(Boolean).join(" · ")}
                              </p>
                              {v.lugar && <p className="mt-0.5 flex items-start gap-1 text-[12px] text-panel-dim [overflow-wrap:anywhere]"><MapPin className="h-3 w-3 shrink-0 mt-[3px]" />{v.lugar}</p>}
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                )}

                <section className="bg-panel-surface rounded-2xl shadow-card p-5 sm:p-6">
                  <header className="flex items-center justify-between">
                    <h3 className="flex items-center gap-2 font-display text-[17px] font-bold tracking-[-0.01em] text-brand-cream">
                      <Users className="h-4 w-4 text-blue-400" /> {d.team}
                    </h3>
                    <span className="text-[12.5px] font-medium text-state-ok tabular-nums">{d.onlineCount(onlineCount)}</span>
                  </header>
                  <ul className="mt-4 space-y-2.5">
                    {onlineFirst.slice(0, 8).map(m => {
                      const online = !!onlineUsers[m.id];
                      return (
                        <li key={m.id} className={`flex items-center gap-3 ${online ? "" : "opacity-55"}`}>
                          <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-full text-[10.5px] font-display font-bold text-white"
                            style={{ backgroundColor: m.color || "#346595" }}>
                            {initials(m)}
                            {online && <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-state-ok ring-2 ring-panel-surface" />}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-[14px] text-brand-cream">
                            {m.first_name} {m.last_name}{m.id === profile?.id && <span className="text-panel-dim"> {d.you}</span>}
                          </span>
                          <span className={`text-[12px] ${online ? "text-state-ok" : "text-panel-dim"}`}>{online ? d.online : d.offline}</span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              </div>

              {/* Pagos del mes */}
              {isAdminOrAbove && (
                <section className="lg:col-span-3 bg-panel-surface rounded-2xl shadow-card p-5 sm:p-6">
                  <header className="flex items-center justify-between">
                    <h3 className="flex items-center gap-2 font-display text-[17px] font-bold tracking-[-0.01em] text-brand-cream">
                      <DollarSign className="h-4 w-4 text-blue-400" /> {d.payments}
                    </h3>
                    <Link href="/panel/payments" className="inline-flex items-center gap-1 text-[13px] font-medium text-blue-400 hover:text-blue-300">
                      {d.viewPayments} <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </header>
                  <div className="mt-5 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-6">
                    <dl className="grid grid-cols-3 gap-3 self-start">
                      <div className="rounded-xl bg-panel-bg/60 ring-1 ring-panel-line p-3.5">
                        <dt className="text-[12px] text-panel-muted">{d.collectedThisMonth}</dt>
                        <dd className="mt-1.5 font-display text-[20px] sm:text-[22px] font-bold text-state-ok tabular-nums">{money(totals.totalCobradoMes)}</dd>
                      </div>
                      <div className="rounded-xl bg-panel-bg/60 ring-1 ring-panel-line p-3.5">
                        <dt className="text-[12px] text-panel-muted">{d.outstanding}</dt>
                        <dd className="mt-1.5 font-display text-[20px] sm:text-[22px] font-bold text-brand-cream tabular-nums">{money(totals.totalPorCobrar)}</dd>
                      </div>
                      <div className="rounded-xl bg-panel-bg/60 ring-1 ring-panel-line p-3.5">
                        <dt className="text-[12px] text-panel-muted">{d.overdueAmount}</dt>
                        <dd className={`mt-1.5 font-display text-[20px] sm:text-[22px] font-bold tabular-nums ${totals.totalVencido ? "text-state-danger" : "text-brand-cream"}`}>{money(totals.totalVencido)}</dd>
                      </div>
                    </dl>
                    <div>
                      <p className="text-[12.5px] font-medium text-panel-muted mb-2">{d.upcomingCharges}</p>
                      {upcomingCharges.length === 0 ? (
                        <p className="text-sm text-panel-dim">{d.noPendingCharges}</p>
                      ) : (
                        <ul className="divide-y divide-panel-line">
                          {upcomingCharges.map(p => {
                            const late = p.vence < today;
                            return (
                              <li key={p.id} className="flex items-center gap-3 py-2.5">
                                <span className="min-w-0 flex-1 truncate text-[14px] text-brand-cream">{p.client?.nombre || t.common.noClient}</span>
                                <span className={`text-[12.5px] tabular-nums ${late ? "text-state-danger font-semibold" : "text-panel-muted"}`}>
                                  {late ? d.wasDue : d.due} {formatShortMD(p.vence)}
                                </span>
                                <span className="w-20 text-right font-semibold text-[14px] text-brand-cream tabular-nums">{money(p.monto)}</span>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                </section>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
