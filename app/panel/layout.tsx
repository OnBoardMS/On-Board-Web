// app/panel/layout.tsx
"use client";
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ChatProviderWrapper } from '@/components/chat/ChatProviderWrapper';
import { ChatFAB } from '@/components/chat/ChatFAB';
import { NotificationHost } from '@/components/chat/NotificationHost';
import Sidebar from '@/components/Sidebar';
import { SessionProvider } from '@/components/SessionProvider';
import MaintenanceGate from '@/components/MaintenanceGate';
import { NotificationProvider } from '@/components/NotificationContext';
import { SessionSplash } from '@/components/PanelSplash';
import PushRegistrar from '@/components/PushRegistrar';
import AppUpdater from '@/components/AppUpdater';

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  useEffect(() => {
    const handleToggle = () => setIsMobileOpen(prev => !prev);
    window.addEventListener('toggle-mobile-sidebar', handleToggle);
    return () => window.removeEventListener('toggle-mobile-sidebar', handleToggle);
  }, []);

  useEffect(() => {
    setIsMobileOpen(false);
  }, [pathname]);

  if (pathname === '/panel/login') {
    return <>{children}</>;
  }

  return (
    <SessionProvider>
      <SessionSplash />
      <PushRegistrar />
      <AppUpdater />
      <MaintenanceGate />
      <NotificationProvider>
        <ChatProviderWrapper>
          <div className="flex h-[100dvh] bg-panel-bg overflow-hidden relative">
            
            <div className="hidden md:block shrink-0 z-20">
              <Sidebar />
            </div>

            <div className={`fixed inset-y-0 left-0 z-50 w-64 bg-panel-bg transform transition-[transform,box-shadow,visibility] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] md:hidden ${isMobileOpen ? 'translate-x-0 shadow-pop visible' : '-translate-x-full shadow-none invisible'}`}>
              <Sidebar onClose={() => setIsMobileOpen(false)} />
            </div>

            {isMobileOpen && (
              <div 
                className="fixed inset-0 bg-panel-bg/70 backdrop-blur-sm z-40 md:hidden" 
                onClick={() => setIsMobileOpen(false)} 
              />
            )}

            <main className="flex-1 flex flex-col h-full overflow-y-scroll w-full relative">
              {children}
            </main>
          </div>

          <ChatFAB />
          <NotificationHost />
        </ChatProviderWrapper>
      </NotificationProvider>
    </SessionProvider>
  );
}