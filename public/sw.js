// public/sw.js
// Service worker del panel: recibe las notificaciones push aunque el panel esté cerrado
// y abre la sección correspondiente al tocarlas. Se registra con alcance /panel/ (ver utils/push.ts).

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

const PANEL = () => self.location.origin + '/panel';

// Chrome, Edge, Opera y Samsung Internet permiten no mostrar la notificación cuando el panel
// está a la vista. Safari (iPhone/Mac) y Firefox exigen mostrarla siempre: si no, quitan el permiso.
const canStaySilent = () => 'userAgentData' in self.navigator;

async function panelIsVisible() {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  return windows.some((c) => c.url.startsWith(PANEL()) && c.visibilityState === 'visible');
}

// Llega un aviso del servidor
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { body: event.data ? event.data.text() : '' };
  }

  event.waitUntil((async () => {
    // Mensajes del chat: con el panel a la vista, el propio panel ya avisa (globo, sonido): no se duplica.
    // Los demás avisos (agenda, proyectos, etc.) se muestran siempre, aunque el panel esté abierto.
    const isChatMessage = typeof data.tag === 'string' && data.tag.startsWith('chat-');
    if (isChatMessage && canStaySilent() && (await panelIsVisible())) return;

    await self.registration.showNotification(data.title || 'On Board', {
      body: data.body || '',
      icon: data.icon || '/img/icons/icon-192.png',
      badge: '/img/icons/icon-192.png',
      // Los mensajes de una misma conversación se agrupan en una sola notificación
      tag: data.tag || undefined,
      renotify: !!data.tag,
      data: { url: data.url || '/panel/dashboard' },
    });
  })());
});

// Al tocar la notificación: abrir la sección (si el panel ya está abierto, se usa esa ventana sin recargar)
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const path = (event.notification.data && event.notification.data.url) || '/panel/dashboard';
  const url = new URL(path, self.location.origin).href;

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const panel = windows.find((c) => c.url.startsWith(PANEL()));
    if (panel) {
      await panel.focus().catch(() => {});
      panel.postMessage({ type: 'OPEN_URL', url: path });
      return;
    }
    await self.clients.openWindow(url);
  })());
});

// Si el navegador renueva el buzón por su cuenta, avisar al panel para que lo vuelva a guardar
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    windows.forEach((client) => client.postMessage({ type: 'PUSH_SUBSCRIPTION_CHANGED' }));
  })());
});
