// utils/notifications.ts

export async function ensureNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  
  if (Notification.permission === 'default') {
    try {
      await Notification.requestPermission();
    } catch (e) {
      console.warn('Error pidiendo permiso de notificaciones', e);
    }
  }
}

export function showBrowserNotification({ title, body, icon }: { title: string; body: string; icon?: string }) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    new Notification(title, {
      body,
      icon: icon || '/img/logo-circular.svg', // Usa la foto del usuario, o tu logo por defecto
      silent: true, // El sonido lo maneja sound.ts
    });
  } catch (e) {
    console.warn('Error mostrando notificación', e);
  }
}