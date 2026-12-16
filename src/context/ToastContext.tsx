import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

export interface ToastMessage {
  id: number;
  message: string;
  tone?: 'success' | 'info' | 'warning';
  action?: { label: string; onClick: () => void };
}

interface ToastActions {
  notify: (message: string, action?: ToastMessage['action'], tone?: ToastMessage['tone']) => void;
}

interface ToastState {
  toasts: ToastMessage[];
  dismissToast: (id: number) => void;
}

const ToastActionsContext = createContext<ToastActions | null>(null);
const ToastStateContext = createContext<ToastState | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const timers = useRef(new Map<number, number>());

  const dismissToast = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) window.clearTimeout(timer);
    timers.current.delete(id);
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback((message: string, action?: ToastMessage['action'], tone: ToastMessage['tone'] = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((current) => {
      if (current.length >= 3) {
        const evicted = timers.current.get(current[0].id);
        if (evicted) window.clearTimeout(evicted);
        timers.current.delete(current[0].id);
      }
      return [...current.slice(-2), { id, message, action, tone }];
    });
    // Actionable notifications (such as Undo) remain until acted on or dismissed.
    if (!action) {
      const timeout = tone === 'warning' ? 8000 : 5000;
      timers.current.set(id, window.setTimeout(() => dismissToast(id), timeout));
    }
  }, [dismissToast]);

  useEffect(() => () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current.clear();
  }, []);

  const actions = useMemo(() => ({ notify }), [notify]);
  const state = useMemo(() => ({ toasts, dismissToast }), [toasts, dismissToast]);
  return (
    <ToastActionsContext.Provider value={actions}>
      <ToastStateContext.Provider value={state}>{children}</ToastStateContext.Provider>
    </ToastActionsContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastActionsContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
}

export function useToastState() {
  const context = useContext(ToastStateContext);
  if (!context) throw new Error('useToastState must be used within ToastProvider');
  return context;
}
