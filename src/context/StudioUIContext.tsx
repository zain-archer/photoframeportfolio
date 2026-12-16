import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { openWhatsApp, type WhatsAppResult } from '../lib/whatsapp';
import type { StudioSettings } from '../types';

export interface HandoffRequest {
  reason: 'blocked' | 'unconfigured';
  message: string;
  url?: string;
  email: string;
}

interface StudioUIActions {
  setQuickViewId: (id: string | null) => void;
  setShortlistOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  startWhatsApp: (settings: StudioSettings, message: string) => WhatsAppResult;
  closeHandoff: () => void;
}

interface StudioUIState {
  quickViewId: string | null;
  shortlistOpen: boolean;
  searchOpen: boolean;
  handoff: HandoffRequest | null;
}

const UIActionsContext = createContext<StudioUIActions | null>(null);
const UIStateContext = createContext<StudioUIState | null>(null);

export function StudioUIProvider({ children }: { children: ReactNode }) {
  const [quickViewId, setQuickViewIdState] = useState<string | null>(null);
  const [shortlistOpen, setShortlistOpenState] = useState(false);
  const [searchOpen, setSearchOpenState] = useState(false);
  const [handoff, setHandoff] = useState<HandoffRequest | null>(null);

  const setQuickViewId = useCallback((id: string | null) => {
    setQuickViewIdState(id);
    if (id) {
      setSearchOpenState(false);
      setShortlistOpenState(false);
    }
  }, []);
  const setShortlistOpen = useCallback((open: boolean) => {
    setShortlistOpenState(open);
    if (open) {
      setSearchOpenState(false);
      setQuickViewIdState(null);
    }
  }, []);
  const setSearchOpen = useCallback((open: boolean) => {
    setSearchOpenState(open);
    if (open) {
      setShortlistOpenState(false);
      setQuickViewIdState(null);
    }
  }, []);
  const startWhatsApp = useCallback((settings: StudioSettings, message: string): WhatsAppResult => {
    const result = openWhatsApp(settings, message);
    if (result.status !== 'opened') {
      setHandoff({
        reason: result.status,
        message,
        url: 'url' in result ? result.url : undefined,
        email: settings.email,
      });
    }
    return result;
  }, []);
  const closeHandoff = useCallback(() => setHandoff(null), []);

  const actions = useMemo(() => ({ setQuickViewId, setShortlistOpen, setSearchOpen, startWhatsApp, closeHandoff }), [setQuickViewId, setShortlistOpen, setSearchOpen, startWhatsApp, closeHandoff]);
  const state = useMemo(() => ({ quickViewId, shortlistOpen, searchOpen, handoff }), [quickViewId, shortlistOpen, searchOpen, handoff]);

  return (
    <UIActionsContext.Provider value={actions}>
      <UIStateContext.Provider value={state}>{children}</UIStateContext.Provider>
    </UIActionsContext.Provider>
  );
}

export function useStudioUIActions() {
  const context = useContext(UIActionsContext);
  if (!context) throw new Error('useStudioUIActions must be used within StudioUIProvider');
  return context;
}

export function useStudioUIState() {
  const context = useContext(UIStateContext);
  if (!context) throw new Error('useStudioUIState must be used within StudioUIProvider');
  return context;
}
