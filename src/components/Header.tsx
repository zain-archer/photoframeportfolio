import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Download, Heart, Menu, MessageCircle, Search, X } from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useStudio } from '../context/StudioContext';
import { useStudioUIActions } from '../context/StudioUIContext';
import { downloadPortfolio } from '../lib/pdf';
import { useOverlay } from '../hooks';
import { Logo } from './Logo';

const navigation = [
  { label: 'Home', to: '/' },
  { label: 'The Collection', to: '/collection' },
  { label: 'Custom Studio', to: '/studio' },
  { label: 'Our Story', to: '/story' },
];

export function Header() {
  const { shortlist, settings, products, notify } = useStudio();
  const { setShortlistOpen, setSearchOpen, startWhatsApp } = useStudioUIActions();
  const [menuOpen, setMenuOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const menuRef = useRef<HTMLElement>(null);
  const location = useLocation();
  useOverlay(menuOpen, () => setMenuOpen(false), menuRef);

  useEffect(() => { setMenuOpen(false); }, [location.pathname]);

  const handlePortfolio = async () => {
    setDownloading(true);
    try {
      await downloadPortfolio(products, settings);
      notify('Your portfolio is downloading.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Please try downloading the portfolio again.', undefined, 'warning');
    } finally {
      setDownloading(false);
    }
  };

  const startConversation = () => {
    setMenuOpen(false);
    startWhatsApp(settings, 'Hello Rida Photo Studio! I’d love some help choosing a personalised photo frame. 🤎');
  };

  return (
    <>
      <div className="announcement">
        <div className="container announcement__inner">
          <span className="announcement__side">Handcrafted with love in Pakistan</span>
          <span><i aria-hidden="true" /> Complimentary design preview with every order <i aria-hidden="true" /></span>
          <button type="button" className="announcement__side announcement__download" onClick={handlePortfolio} disabled={downloading}>
            {downloading ? 'Preparing…' : '2026 Portfolio'} <Download size={12} />
          </button>
        </div>
      </div>
      <header className="site-header">
        <div className="container site-header__inner">
          <Logo />
          <nav className="desktop-nav" aria-label="Main navigation">
            {navigation.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => isActive ? 'active' : ''}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="header-actions">
            <button className="icon-button header-search" type="button" onClick={() => setSearchOpen(true)} aria-label="Search the collection"><Search size={19} /></button>
            <button className="icon-button header-shortlist" type="button" onClick={() => setShortlistOpen(true)} aria-label={`Open shortlist, ${shortlist.length} items`}>
              <Heart size={19} />
              {shortlist.length > 0 && <span>{shortlist.length}</span>}
            </button>
            <button type="button" className="button button--dark header-cta" onClick={startConversation}>
              <MessageCircle size={16} /> Order on WhatsApp
            </button>
            <button className="icon-button mobile-menu-button" type="button" onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen} aria-controls="mobile-navigation"><Menu size={22} /></button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {menuOpen && (
          <div className="mobile-menu-overlay">
            <motion.div data-overlay-backdrop className="overlay-backdrop" aria-hidden="true" onClick={() => setMenuOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            <motion.aside ref={menuRef} id="mobile-navigation" className="mobile-menu" role="dialog" aria-modal="true" aria-label="Navigation menu" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'tween', duration: 0.3 }}>
              <div className="mobile-menu__top"><Logo onClick={() => setMenuOpen(false)} /><button type="button" className="icon-button" onClick={() => setMenuOpen(false)} aria-label="Close menu"><X /></button></div>
              <nav className="mobile-menu__nav" aria-label="Mobile navigation">
                {navigation.map((item, index) => (
                  <Link key={item.to} to={item.to} onClick={() => setMenuOpen(false)} className={location.pathname === item.to ? 'active' : ''} aria-current={location.pathname === item.to ? 'page' : undefined}>
                    <span>0{index + 1}</span>{item.label}<ArrowRight size={20} />
                  </Link>
                ))}
                <Link to="/contact" onClick={() => setMenuOpen(false)} className={location.pathname === '/contact' ? 'active' : ''} aria-current={location.pathname === '/contact' ? 'page' : undefined}><span>05</span>Contact us<ArrowRight size={20} /></Link>
              </nav>
              <div className="mobile-menu__actions">
                <button type="button" className="button button--dark button--full" onClick={startConversation}><MessageCircle size={17} /> Chat on WhatsApp</button>
                <button type="button" className="button button--outline button--full" onClick={() => void handlePortfolio()} disabled={downloading}><Download size={16} /> {downloading ? 'Preparing portfolio…' : 'Download portfolio'}</button>
              </div>
              <p className="mobile-menu__tagline">Your Memories, Beautifully Framed.</p>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
