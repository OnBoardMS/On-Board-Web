// components/NotificationContext.tsx
"use client";
import { createContext, useContext, useEffect, useState, useMemo, useCallback } from "react";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "./SessionProvider";

type Notification = {
  id: string;
  title: string;
  message: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
};

type NotificationContextType = {
  notifications: Notification[];
  unreadCount: number;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
};

const NotificationContext = createContext<NotificationContextType | null>(null);

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { user } = useSession();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const supabase = useMemo(() => createClient(), []);

  const fetchNotifications = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20);
    
    if (data) setNotifications(data);
  }, [user, supabase]);

  // ==========================================
  // RELOJ INTERNO: Revisa la agenda cada 5 minutos
  // ==========================================
  useEffect(() => {
    if (!user?.id) return;

    const checkAgenda = async () => {
      // 🛡️ ESCUDO: Si hay otra pestaña revisando, no hacemos nada en esta.
      const now = Date.now();
      const lastCheck = Number(localStorage.getItem('lastAgendaCheck') || 0);
      
      // Si se revisó hace menos de 2 minutos, saltamos.
      if (now - lastCheck < 120000) return;
      localStorage.setItem('lastAgendaCheck', now.toString());

      // 1. Hora de Nashville
      const nashvilleTime = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Chicago" }));
      const todayStr = nashvilleTime.toISOString().split('T')[0];
      const hours = nashvilleTime.getHours();
      
      // 2. Traemos las visitas de hoy
      const { data: visits } = await supabase
        .from('visits')
        .select('*, client:clients(nombre)')
        .eq('fecha', todayStr);

      if (!visits) return;

      for (const visit of visits) {
        // --- AVISO DE LAS 9:00 AM ---
        if (hours >= 9 && visit.notified_9am === false) {
          const msg = `Hoy hay visita: ${visit.titulo} a las ${visit.hora ? visit.hora.slice(0,5) : 'Todo el día'} con ${visit.client?.nombre || 'Sin cliente'}.`;
          
          if (visit.assigned_to) {
            await supabase.from('notifications').insert({
              user_id: visit.assigned_to, title: "Visita para hoy", message: msg, link: "/panel/calendar"
            });
          }
          
          const { data: admins } = await supabase.from('profiles').select('id').in('role', ['admin', 'community', 'supervisor']);
          if (admins) {
            await supabase.from('notifications').insert(
              admins.map(a => ({ user_id: a.id, title: "Visita para hoy", message: msg, link: "/panel/calendar" }))
            );
          }

          // Marcamos como enviado INMEDIATAMENTE
          await supabase.from('visits').update({ notified_9am: true }).eq('id', visit.id);
        }

        // --- AVISO 30 MINUTOS ANTES ---
        if (visit.hora && visit.notified_soon === false) {
          const [vHour, vMin] = visit.hora.split(':').map(Number);
          const visitTime = new Date(nashvilleTime);
          visitTime.setHours(vHour, vMin, 0, 0);
          
          const diffMins = (visitTime.getTime() - nashvilleTime.getTime()) / 60000;

          if (diffMins > 0 && diffMins <= 30) {
            const msg = `¡Preparate! En ${Math.round(diffMins)} min tienes: ${visit.titulo} con ${visit.client?.nombre || 'Sin cliente'}.`;
            
            if (visit.assigned_to) {
              await supabase.from('notifications').insert({
                user_id: visit.assigned_to, title: "Visita inminente", message: msg, link: "/panel/calendar"
              });
            }
            
            await supabase.from('visits').update({ notified_soon: true }).eq('id', visit.id);
          }
        }
      }
    };

    // Ejecutamos al entrar y luego cada 5 minutos
    checkAgenda();
    const interval = setInterval(checkAgenda, 300000); // 5 minutos = 300000ms
    
    return () => clearInterval(interval);
  }, [user?.id, supabase]); // 👈 Dependencia en user.id, no en el objeto user completo

  // ==========================================
  // TIEMPO REAL: Escuchar notificaciones nuevas
  // ==========================================
  useEffect(() => {
    if (!user) return;
    fetchNotifications();

    const channel = supabase
      .channel("notifications-changes")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` },
        (payload) => {
          setNotifications((prev) => [payload.new as Notification, ...prev].slice(0, 20));
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user, supabase, fetchNotifications]);

  const markAsRead = async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    await supabase.from("notifications").update({ is_read: true }).eq("id", id);
  };

  const markAllAsRead = async () => {
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length === 0) return;
    
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await supabase.from("notifications").update({ is_read: true }).in("id", unreadIds);
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <NotificationContext.Provider value={{ notifications, unreadCount, markAsRead, markAllAsRead }}>
      {children}
    </NotificationContext.Provider>
  );
}

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) throw new Error("useNotifications debe usarse dentro de NotificationProvider");
  return context;
};