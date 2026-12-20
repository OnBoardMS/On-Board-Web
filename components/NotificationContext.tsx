// components/NotificationContext.tsx
"use client";
import { createContext, useContext, useEffect, useState, useMemo, useCallback } from "react";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "./SessionProvider";
import { useResyncOnResume } from "@/hooks/useResyncOnResume";

type Notification = {
  id: string; title: string; message: string; link: string | null;
  is_read: boolean; created_at: string;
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

  useEffect(() => {
    if (!user) return;
    fetchNotifications();

    let subscribedOnce = false;
    const channel = supabase
      .channel("notifications-changes")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.id}` }, (payload) => {
        setNotifications((prev) => [payload.new as Notification, ...prev].slice(0, 20));
      })
      .subscribe((status: string) => {
        // Si la conexión se cae y se recupera, ponerse al día con lo que llegó mientras tanto
        if (status !== "SUBSCRIBED") return;
        if (subscribedOnce) fetchNotifications();
        subscribedOnce = true;
      });

    return () => { supabase.removeChannel(channel); };
  }, [user, supabase, fetchNotifications]);

  // Al volver a la página (o recuperar internet), recargar los avisos que llegaron con la página congelada
  useResyncOnResume(fetchNotifications, !!user);

  const markAsRead = useCallback(async (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    await supabase.from("notifications").update({ is_read: true }).eq("id", id);
  }, [supabase]);

  const markAllAsRead = useCallback(async () => {
    const unreadIds = notifications.filter(n => !n.is_read).map(n => n.id);
    if (unreadIds.length === 0) return;
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    await supabase.from("notifications").update({ is_read: true }).in("id", unreadIds);
  }, [notifications, supabase]);

  const unreadCount = notifications.filter(n => !n.is_read).length;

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