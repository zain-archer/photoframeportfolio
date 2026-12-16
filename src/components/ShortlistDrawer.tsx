import { useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Heart, MessageCircle, Trash2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStudio } from '../context/StudioContext';
import { useStudioUIActions, useStudioUIState } from '../context/StudioUIContext';
import { formatPrice } from '../data/products';
import { useOverlay } from '../hooks';
import { getStartingPrice } from '../lib/pricing';
import { shortlistEnquiryMessage } from '../lib/whatsapp';
import type { Product } from '../types';

export function ShortlistDrawer() {
  const { shortlist, activeProducts, toggleShortlist, clearShortlist, settings, createOrder, markOrderHandoff, notify } = useStudio();
  const { shortlistOpen } = useStudioUIState();
  const { setShortlistOpen, startWhatsApp } = useStudioUIActions();
  const items = shortlist.map((id) => activeProducts.find((product) => product.id === id)).filter((product): product is Product => Boolean(product));
  const drawerRef = useRef<HTMLElement>(null);
  useOverlay(shortlistOpen, () => setShortlistOpen(false), drawerRef);

  const enquire = () => {
    if (!items.length) return;
    const message = shortlistEnquiryMessage(items);
    const order = createOrder({
      customerName: '', customerPhone: '', city: '', productId: items.map((item) => item.id).join(','),
      productName: items.map((item) => item.name).join(', '), size: 'To be discussed', finish: 'To be discussed', mat: 'To be discussed',
      caption: '', photoFilter: 'original', giftWrap: false, giftNote: '', quantity: items.length,
      total: items.reduce((sum, item) => sum + getStartingPrice(item), 0), photoPreparation: 'not-provided',
      type: 'Shortlist enquiry', enquiryMessage: message,
    });
    if (startWhatsApp(settings, message).status === 'opened') markOrderHandoff(order.id, 'opened');
    setShortlistOpen(false);
  };

  return (
    <AnimatePresence>
      {shortlistOpen && (
        <div className="drawer-wrap">
          <motion.button type="button" className="overlay-backdrop" onClick={() => setShortlistOpen(false)} aria-label="Close shortlist" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.aside ref={drawerRef} className="side-drawer" role="dialog" aria-modal="true" aria-labelledby="shortlist-title" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'tween', duration: 0.3 }}>
            <div className="side-drawer__header">
              <div><span className="eyebrow">Saved for later</span><h2 id="shortlist-title">Your shortlist <span>({items.length})</span></h2></div>
              <button type="button" className="icon-button" onClick={() => setShortlistOpen(false)} aria-label="Close shortlist"><X size={20} /></button>
            </div>
            {items.length ? (
              <>
                <div className="shortlist-items">
                  {items.map((product) => (
                    <div className="shortlist-item" key={product.id}>
                      <img src={product.image} alt={product.name} />
                      <div className="shortlist-item__content">
                        <h3>{product.name}</h3>
                        <span>From {formatPrice(getStartingPrice(product))}</span>
                        <Link to={`/studio?product=${product.id}`} onClick={() => setShortlistOpen(false)}>Personalise <ArrowRight size={13} /></Link>
                      </div>
                      <button type="button" className="icon-button" onClick={() => toggleShortlist(product.id)} aria-label={`Remove ${product.name}`}><Trash2 size={16} /></button>
                    </div>
                  ))}
                </div>
                <div className="side-drawer__footer">
                  <p>A shortlist isn’t an order. Chat with us and we’ll help you compare sizes, finishes and photos.</p>
                  <button type="button" className="button button--dark button--full" onClick={enquire}><MessageCircle size={17} /> Enquire about my shortlist</button>
                  <button type="button" className="text-link" onClick={() => { clearShortlist(); notify('Your shortlist has been cleared.', undefined, 'info'); }}>Clear shortlist</button>
                </div>
              </>
            ) : (
              <div className="empty-state shortlist-empty">
                <span className="empty-state__icon"><Heart size={27} /></span>
                <h3>Keep the ones you love.</h3>
                <p>Tap the heart on any frame to save it here while you find the perfect home for your memory.</p>
                <Link to="/collection" className="button button--dark" onClick={() => setShortlistOpen(false)}>Explore the collection <ArrowRight size={16} /></Link>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
