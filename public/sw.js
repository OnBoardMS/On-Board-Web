// public/sw.js

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(clients.claim());
});

self.addEventListener('message', function(event) {
  if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
    const { title, body, icon } = event.data;
    
    const options = {
      body: body,
      icon: icon || '/img/logo-circular.svg', 
      badge: '/img/logo-circular.svg',        
      silent: false, 
      vibrate: [200, 100, 200],
      requireInteraction: true, // 👈 Hace que la notificación NO desaparezca hasta que la cierres
      data: { url: '/panel/chat' }
    };
    
    event.waitUntil(
      self.registration.showNotification(title, options)
    );
  }
});