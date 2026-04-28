// components/providers/ToastProvider.tsx
'use client';

import { createContext, useContext, useState, useCallback, ReactNode } from 'react';

export type ToastType = 'success' | 'error' | 'warn' | 'info';

interface Toast { id: number; msg: string; type: ToastType; }

interface ToastCtx { showToast: (msg: string, type?: ToastType) => void; }

const Ctx = createContext<ToastCtx>({ showToast: () => {} });

export function useToast() { return useContext(Ctx); }

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const showToast = useCallback((msg: string, type: ToastType = 'info') => {
    const id = Date.now();
    setToasts(p => [...p, { id, msg, type }]);
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 3500);
  }, []);

  const typeClass: Record<ToastType, string> = {
    success: 'alert-success',
    error: 'alert-error',
    warn: 'alert-warn',
    info: 'alert-info',
  };

  return (
    <Ctx.Provider value={{ showToast }}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map(t => (
          <div key={t.id} className={`alert ${typeClass[t.type]} shadow-lg max-w-sm pointer-events-auto`}>
            {t.msg}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
