import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, Clock3, Heart, MessageCircle, Star, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStudio } from '../context/StudioContext';
import { useStudioUIActions, useStudioUIState } from '../context/StudioUIContext';
import { formatPrice } from '../data/products';
import { useOverlay } from '../hooks';
import { getSizeStartingPrice, getStartingSize } from '../lib/pricing';
import { getProductLayout } from '../lib/productDesign';
import { productEnquiryMessage } from '../lib/whatsapp';

export function QuickViewModal() {
  const { activeProducts, shortlist, toggleShortlist, settings, createOrder, markOrderHandoff } = useStudio();
  const { quickViewId } = useStudioUIState();
  const { setQuickViewId, startWhatsApp } = useStudioUIActions();
  const product = activeProducts.find((item) => item.id === quickViewId);
  const [sizeId, setSizeId] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  useOverlay(Boolean(product), () => setQuickViewId(null), dialogRef);

  useEffect(() => {
    if (product) setSizeId(getStartingSize(product).id);
  }, [product]);

  const enquire = () => {
    if (!product) return;
    const size = product.sizes.find((item) => item.id === sizeId) ?? getStartingSize(product);
    const message = productEnquiryMessage(product, size.id);
    const order = createOrder({
      customerName: '', customerPhone: '', city: '', productId: product.id,
      productName: product.name, size: `${size.label} · ${size.dimensions}`,
      finish: 'To be discussed', mat: 'To be discussed', caption: '', photoFilter: 'original',
      giftWrap: false, giftNote: '', quantity: 1, total: getSizeStartingPrice(product, size.id),
      photoPreparation: 'not-provided', type: 'Product enquiry', enquiryMessage: message,
    });
    if (startWhatsApp(settings, message).status === 'opened') markOrderHandoff(order.id, 'opened');
  };

  return (
    <AnimatePresence>
      {product && (
        <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget) setQuickViewId(null); }}>
          <motion.div ref={dialogRef} className="quick-view" role="dialog" aria-modal="true" aria-labelledby="quick-view-title" initial={{ opacity: 0, y: 20, scale: 0.985 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.99 }} transition={{ duration: 0.25 }}>
            <button type="button" className="icon-button modal-close" onClick={() => setQuickViewId(null)} aria-label="Close quick view"><X size={20} /></button>
            <div className="quick-view__image">
              <img src={product.image} alt={product.name} className={`image-fit-${getProductLayout(product).imageFit}`} />
              {product.badge && <span className="product-card__badge">{product.badge}</span>}
            </div>
            <div className="quick-view__content">
              <span className="eyebrow">{product.category}</span>
              <div className="quick-view__heading">
                <h2 id="quick-view-title">{product.name}</h2>
                <button type="button" className={`icon-button${shortlist.includes(product.id) ? ' is-saved' : ''}`} onClick={() => toggleShortlist(product.id)} aria-label={shortlist.includes(product.id) ? `Remove ${product.name} from shortlist` : `Save ${product.name} to shortlist`} aria-pressed={shortlist.includes(product.id)}>
                  <Heart size={20} fill={shortlist.includes(product.id) ? 'currentColor' : 'none'} />
                </button>
              </div>
              {product.reviews > 0 ? <div className="quick-view__rating"><Star size={14} fill="currentColor" /> {product.rating.toFixed(1)} <span>· {product.reviews} verified {product.reviews === 1 ? 'review' : 'reviews'}</span></div> : <div className="quick-view__rating quick-view__rating--new">New to the studio · be among the first to personalise it</div>}
              <p className="quick-view__tagline">{product.tagline}</p>
              <p className="quick-view__description">{product.description}</p>
              <div className="quick-view__size-label" id="quick-view-size-label"><span>Choose a starting size</span><small>Outer dimensions may vary</small></div>
              <div className="size-options size-options--compact" role="group" aria-labelledby="quick-view-size-label">
                {product.sizes.map((size) => (
                  <button type="button" key={size.id} className={size.id === sizeId ? 'selected' : ''} aria-pressed={size.id === sizeId} onClick={() => setSizeId(size.id)}>
                    <span>{size.dimensions}</span><small>{formatPrice(getSizeStartingPrice(product, size.id))}</small>
                  </button>
                ))}
              </div>
              <ul className="quick-view__features">
                {product.features.slice(0, 3).map((feature) => <li key={feature}><Check size={14} />{feature}</li>)}
              </ul>
              <div className="quick-view__lead"><Clock3 size={15} /> Handcrafted in {product.leadTime}</div>
              <div className="quick-view__footer">
                <div><small>From</small><strong>{formatPrice(getSizeStartingPrice(product, sizeId))}</strong></div>
                <button type="button" className="button button--dark" onClick={() => { setQuickViewId(null); navigate(`/studio?product=${product.id}&size=${sizeId}`); }}>
                  Make it yours <ArrowRight size={17} />
                </button>
              </div>
              <button type="button" className="text-link quick-view__whatsapp" onClick={enquire}><MessageCircle size={15} /> Not sure? Ask us on WhatsApp</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
