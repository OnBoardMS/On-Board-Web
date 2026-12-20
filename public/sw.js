// public/sw.js
// Service worker del panel: recibe las notificaciones push aunque el panel esté cerrado
// y abre el chat al tocarlas. Se registra con alcance /panel/ (ver utils/push.ts).

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Llega un aviso del servidor
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    data = { body: event.data ? event.data.text() : '' };
  }

  const title = data.title || 'On Board';
  const options = {
    body: data.body || '',
    icon: data.icon || '/img/icons/icon-192.png',
    badge: '/img/icons/icon-192.png',
    // Los mensajes de una misma conversación se agrupan en una sola notificación
    tag: data.tag || undefined,
    renotify: !!data.tag,
    data: { url: data.url || '/panel/chat' },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Al tocar la notificación: ir al panel (si ya está abierto, se usa esa ventana)
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || '/panel/chat', self.location.origin).href;

  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin + '/panel')) {
        await client.focus();
        if ('navigate' in client) await client.navigate(url).catch(() => {});
        return;
      }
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
