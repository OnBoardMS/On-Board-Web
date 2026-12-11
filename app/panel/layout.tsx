"use client";
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ChatProviderWrapper } from '@/components/chat/ChatProviderWrapper';
import { ChatFAB } from '@/components/chat/ChatFAB';
import { NotificationHost } from '@/components/chat/NotificationHost';
import Sidebar from '@/components/Sidebar';

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  // Escuchar el evento para abrir/cerrar el menú
  useEffect(() => {
    const handleToggle = () => setIsMobileOpen(prev => !prev);
    window.addEventListener('toggle-mobile-sidebar', handleToggle);
    return () => window.removeEventListener('toggle-mobile-sidebar', handleToggle);
  }, []);

  // Cerrar el menú automáticamente si cambia de página
  useEffect(() => {
    setIsMobileOpen(false);
  }, [pathname]);

  if (pathname === '/panel/login') {
    return <>{children}</>;
  }

  return (
    <ChatProviderWrapper>
      <div className="flex h-screen bg-[#070a12] overflow-hidden relative">
        
        {/* Sidebar de escritorio (Siempre visible en PC) */}
        <div className="hidden md:block shrink-0 z-20">
          <Sidebar />
        </div>

        {/* Sidebar móvil (Se desliza) */}
        <div className={`fixed inset-y-0 left-0 z-50 w-64 transform transition-transform duration-300 md:hidden ${isMobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
          <Sidebar onClose={() => setIsMobileOpen(false)} />
        </div>

        {/* Fondo oscuro cuando el menú móvil está abierto */}
        {isMobileOpen && (
          <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 md:hidden" 
            onClick={() => setIsMobileOpen(false)} 
          />
        )}

        {/* Contenido principal */}
        <main className="flex-1 flex flex-col h-full overflow-y-auto w-full">
          {children}
        </main>
      </div>

      <ChatFAB />
      <NotificationHost />
    </ChatProviderWrapper>
  );
}