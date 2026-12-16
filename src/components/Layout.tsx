import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Info, MessageCircle, TriangleAlert, X } from 'lucide-react';
import { Outlet, useLocation } from 'react-router-dom';
import { useStudio } from '../context/StudioContext';
import { useStudioUIActions } from '../context/StudioUIContext';
import { useToastState } from '../context/ToastContext';
import { Footer } from './Footer';
import { Header } from './Header';
import { QuickViewModal } from './QuickViewModal';
import { SearchModal } from './SearchModal';
import { ShortlistDrawer } from './ShortlistDrawer';

const routeMeta: Record<string, { title: string; description: string }> = {
  '/': { title: 'Rida Photo Studio — Your Memories, Beautifully Framed.', description: 'Personalised photo frames and meaningful gifts, thoughtfully handcrafted in Pakistan. Your Memories, Beautifully Framed.' },
  '/collection': { title: 'The Collection | Rida Photo Studio', description: 'Explore personalised wooden frames, story collages, wedding keepsakes and illuminated photo gifts from Rida Photo Studio.' },
  '/studio': { title: 'Custom Frame Studio | Rida Photo Studio', description: 'Upload your photographs, choose a frame, size, finish and caption, and prepare your personalised Rida Photo Studio order.' },
  '/story': { title: 'Our Story & Craft | Rida Photo Studio', description: 'Discover the care, materials and personal design process behind every handcrafted Rida Photo Studio frame.' },
  '/contact': { title: 'Contact the Studio | Rida Photo Studio', description: 'Ask Rida Photo Studio about personalised frames, photo advice, bespoke designs, weddings and corporate gifting.' },
  '/privacy': { title: 'Privacy & Your Photographs | Rida Photo Studio', description: 'How Rida Photo Studio handles your photographs, design details, shortlist and WhatsApp enquiries.' },
};

function ScrollManager() {
  const { pathname, hash } = useLocation();
  const firstRender = useRef(true);
  useEffect(() => {
    const meta = routeMeta[pathname] ?? { title: 'Page Not Found | Rida Photo Studio', description: 'Return to Rida Photo Studio — Your Memories, Beautifully Framed.' };
    document.title = meta.title;
    document.querySelector<HTMLMetaElement>('meta[name="description"]')?.setAttribute('content', meta.description);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let timer = 0;
    if (hash) {
      timer = window.setTimeout(() => {
        try {
          const target = document.getElementById(decodeURIComponent(hash.slice(1)));
          target?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
          target?.setAttribute('tabindex', '-1');
          target?.focus({ preventScroll: true });
        } catch { /* Ignore malformed external hash fragments safely. */ }
      }, 80);
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
      if (!firstRender.current) document.getElementById('main-content')?.focus({ preventScroll: true });
    }
    firstRender.current = false;
    return () => window.clearTimeout(timer);
  }, [pathname, hash]);
  return null;
}

export function Toasts() {
  const { toasts, dismissToast } = useToastState();
  return (
    <div className="toast-stack" aria-live="polite" aria-relevant="additions">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div className={`toast toast--${toast.tone ?? 'success'}`} key={toast.id} role={toast.tone === 'warning' ? 'alert' : 'status'} initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8 }}>
            <span className="toast__check">{toast.tone === 'warning' ? <TriangleAlert size={14} /> : toast.tone === 'info' ? <Info size={14} /> : <Check size={14} />}</span>
            <span>{toast.message}</span>
            {toast.action && <button type="button" onClick={() => { toast.action?.onClick(); dismissToast(toast.id); }}>{toast.action.label}</button>}
            <button type="button" className="toast__close" onClick={() => dismissToast(toast.id)} aria-label="Dismiss notification"><X size={14} /></button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function Layout() {
  const { settings } = useStudio();
  const { startWhatsApp, setQuickViewId, setSearchOpen, setShortlistOpen } = useStudioUIActions();
  const location = useLocation();
  useEffect(() => {
    setQuickViewId(null);
    setSearchOpen(false);
    setShortlistOpen(false);
  }, [location.pathname, setQuickViewId, setSearchOpen, setShortlistOpen]);

  return (
    <div className="site-shell">
      <ScrollManager />
      <a href="#main-content" className="skip-link">Skip to content</a>
      <Header />
      <main id="main-content" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
      <QuickViewModal />
      <ShortlistDrawer />
      <SearchModal />
      {location.pathname !== '/studio' && (
        <button type="button" className="whatsapp-float" onClick={() => startWhatsApp(settings, 'Hello Rida Photo Studio! I’d love help creating a personalised frame. 🤎')} aria-label="Let’s talk — chat with Rida Photo Studio on WhatsApp">
          <MessageCircle size={21} /><span>Let’s talk</span>
        </button>
      )}
    </div>
  );
}
