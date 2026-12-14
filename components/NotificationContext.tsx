// components/NotificationContext.tsx
"use client";
import { createContext, useContext, useEffect, useState, useMemo, useCallback, useRef } from "react";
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
  
  // Evita ejecuciones simultáneas del motor de agenda
  const isProcessingRef = useRef(false);

  // ==========================================
  // 1. CAMPANITA: Cargar y escuchar notificaciones
  // ==========================================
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

  // ==========================================
  // 2. MOTOR DE AGENDA (Ultra Optimizado)
  // ==========================================
  const processAgenda = useCallback(async () => {
    if (!user?.id || isProcessingRef.current) return;
    isProcessingRef.current = true;

    try {
      // Hora de Nashville (America/Chicago)
      const nashvilleTime = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Chicago" }));
      const todayStr = nashvilleTime.toISOString().split('T')[0];
      const currentHour = nashvilleTime.getHours();

      // 🚀 OPTIMIZACIÓN: Solo traemos las visitas que necesitan notificación
      const { data: visits, error } = await supabase
        .from('visits')
        .select('*, client:clients(nombre)')
        .eq('fecha', todayStr)
        .or('notified_9am.eq.false,notified_soon.eq.false');

      if (error || !visits || visits.length === 0) return;

      // Si hay visitas pendientes, traemos a los admins UNA SOLA VEZ
      const { data: admins } = await supabase
        .from('profiles')
        .select('id')
        .in('role', ['admin', 'community', 'supervisor']);
      
      const adminIds = admins?.map(a => a.id) || [];

      for (const visit of visits) {
        
        // --- AVISO 9:00 AM ---
        if (currentHour >= 9 && visit.notified_9am === false) {
          // Candado Atómico en BD (solo actualiza si sigue en false)
          const { data: updated } = await supabase
            .from('visits').update({ notified_9am: true }).eq('id', visit.id).eq('notified_9am', false).select();

          if (updated && updated.length > 0) {
            const msg = `Hoy hay visita: ${visit.titulo} a las ${visit.hora ? visit.hora.slice(0,5) : 'Todo el día'} con ${visit.client?.nombre || 'Sin cliente'}.`;
            
            // Set para evitar duplicados (si el diseñador también es admin)
            const notifyIds = new Set<string>(adminIds);
            if (visit.assigned_to) notifyIds.add(visit.assigned_to);

            if (notifyIds.size > 0) {
              await supabase.from('notifications').insert(
                Array.from(notifyIds).map(uid => ({
                  user_id: uid, title: "Visita para hoy", message: msg, link: "/panel/calendar"
                }))
              );
            }
          }
        }

        // --- AVISO 30 MINUTOS ANTES ---
        if (visit.hora && visit.notified_soon === false) {
          const [vHour, vMin] = visit.hora.split(':').map(Number);
          const visitTime = new Date(nashvilleTime);
          visitTime.setHours(vHour, vMin, 0, 0);
          
          const diffMins = (visitTime.getTime() - nashvilleTime.getTime()) / 60000;

          if (diffMins > 0 && diffMins <= 30) {
            const { data: updated } = await supabase
              .from('visits').update({ notified_soon: true }).eq('id', visit.id).eq('notified_soon', false).select();

            if (updated && updated.length > 0) {
              const msg = `¡Preparate! En ${Math.round(diffMins)} min tienes: ${visit.titulo} con ${visit.client?.nombre || 'Sin cliente'}.`;
              
              const notifyIds = new Set<string>();
              if (visit.assigned_to) notifyIds.add(visit.assigned_to);
              else adminIds.forEach(id => notifyIds.add(id));

              if (notifyIds.size > 0) {
                await supabase.from('notifications').insert(
                  Array.from(notifyIds).map(uid => ({
                    user_id: uid, title: "Visita inminente", message: msg, link: "/panel/calendar"
                  }))
                );
              }
            }
          }
        }
      }
    } catch (err) {
      console.error("Error procesando agenda:", err);
    } finally {
      // Siempre liberamos el candado, incluso si hay error de red
      isProcessingRef.current = false;
    }
  }, [user?.id, supabase]);

  // Ejecutar el motor al entrar y cada 5 minutos
  useEffect(() => {
    if (!user?.id) return;
    
    processAgenda(); // Ejecución inicial inmediata
    const interval = setInterval(processAgenda, 300000); // 5 minutos (300,000 ms)
    
    return () => clearInterval(interval);
  }, [user?.id, processAgenda]);

  // ==========================================
  // 3. ACCIONES DE LA CAMPANITA
  // ==========================================
  const markAsRead = useCallback(async (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    await supabase.from("notifications").update({ is_read: true }).eq("id", id);
  }, [supabase]);

  const markAllAsRead = useCallback(async () => {
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length === 0) return;
    
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await supabase.from("notifications").update({ is_read: true }).in("id", unreadIds);
  }, [notifications, supabase]);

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