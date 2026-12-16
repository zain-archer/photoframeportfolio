import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, Check, Copy, Gift, Image as ImageIcon, Mail, MapPin, MessageCircle, Package, Trash2, User, X } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { formatPrice } from '../data/products';
import { useOverlay } from '../hooks';
import { copyText } from '../lib/clipboard';
import { isValidWhatsApp, normaliseWhatsApp } from '../lib/contact';
import { orderMessage } from '../lib/whatsapp';
import type { Order, OrderStatus } from '../types';

const STATUSES: OrderStatus[] = ['Pending handoff', 'New', 'Contacted', 'In production', 'Completed', 'Cancelled'];

export function AdminOrderDrawer({ order, onClose }: { order: Order | null; onClose: () => void }) {
  const { products, updateOrderStatus, deleteOrders, notify } = useStudio();
  const drawerRef = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);
  useOverlay(Boolean(order), onClose, drawerRef);
  const product = order ? products.find((item) => order.productId.split(',').includes(item.id)) : undefined;
  const phone = order ? normaliseWhatsApp(order.customerPhone) : '';
  const canMessage = Boolean(order && !order.demo && isValidWhatsApp(phone));

  const contactCustomer = () => {
    if (!order || !canMessage) return;
    const message = `Hello ${order.customerName || 'there'}, this is Rida Photo Studio regarding your ${order.productName} (${order.id}). 🤎`;
    const popup = window.open(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`, '_blank');
    if (!popup) notify('Your browser blocked WhatsApp. Allow pop-ups or copy the customer number instead.', undefined, 'warning');
    else { try { popup.opener = null; } catch { /* Cross-origin window. */ } }
  };

  const copyDetails = async () => {
    if (!order) return;
    const details = order.enquiryMessage ?? (order.type === 'Custom order' ? orderMessage(order) : `${order.id}\n${order.productName}\n${order.size}\n${order.customerName}\n${order.customerPhone}`);
    const success = await copyText(details);
    setCopied(success);
    notify(success ? 'Request details copied.' : 'Clipboard access was blocked by your browser.', undefined, success ? 'success' : 'warning');
  };

  const photoText = order?.photoPreparation === 'ready-to-attach'
    ? `${order.design?.photos.length ?? 1} original ${order.design?.photos.length === 1 ? 'photo' : 'photos'} prepared — customer must attach in WhatsApp`
    : order?.photoPreparation === 'partial'
      ? 'Partial photo set — originals still required in WhatsApp'
      : 'No customer photo supplied yet';

  return (
    <AnimatePresence>
      {order && (
        <div className="drawer-wrap">
          <motion.button data-overlay-backdrop type="button" className="overlay-backdrop" onClick={onClose} aria-label="Close order details" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
          <motion.aside ref={drawerRef} className="side-drawer admin-order-drawer" role="dialog" aria-modal="true" aria-labelledby="order-drawer-title" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'tween', duration: 0.25 }}>
            <div className="side-drawer__header"><div><span className="eyebrow">{order.type}</span><h2 id="order-drawer-title">{order.id}</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Close order details"><X size={20} /></button></div>
            {order.demo && <div className="demo-pill">Fictional sample record — excluded from live metrics</div>}
            <div className={`handoff-record handoff-record--${order.handoffState}`}><strong>{order.status === 'Pending handoff' ? 'Waiting for customer handoff' : 'Studio workflow record'}</strong><p>{order.handoffState === 'prepared' ? 'Prepared in this browser only. WhatsApp was not opened and nothing was sent.' : 'WhatsApp was opened. Opening a chat does not prove the customer pressed Send; confirm receipt in the conversation.'}</p></div>
            <div className="order-drawer-status"><label>Order status<select value={order.status} onChange={(event) => { const status = event.target.value as OrderStatus; updateOrderStatus(order.id, status); notify(`${order.id} moved to ${status}.`); }}>{STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label><span className={`status-badge status-badge--${order.status.toLowerCase().replaceAll(' ', '-')}`}>{order.status}</span></div>
            <div className="order-drawer-product">{product ? <img src={product.image} alt="" /> : <span><Package size={24} /></span>}<div><small>Design</small><h3>{order.productName}</h3><p>{order.quantity} × {formatPrice(order.total / order.quantity)}</p></div></div>
            <div className="order-detail-section"><h3>Customisation</h3><dl><div><dt>Size</dt><dd>{order.size}</dd></div><div><dt>Finish</dt><dd>{order.finish}</dd></div><div><dt>Mount</dt><dd>{order.mat}</dd></div><div><dt>Photo mood</dt><dd>{order.photoFilter}</dd></div>{order.caption && <div><dt>Caption</dt><dd dir="auto">“{order.caption}” {order.captionFont && <small>({order.captionFont})</small>}</dd></div>}<div><dt>Photographs</dt><dd className={order.photoPreparation === 'not-provided' ? 'text-warn' : ''}><ImageIcon size={13} /> {photoText}</dd></div></dl></div>
            {order.design?.photos.length ? <div className="order-detail-section order-photo-specs"><h3>Photo placement guide</h3>{order.design.photos.map((photo) => <div key={photo.slot}><strong>Slot {photo.slot}</strong><span dir="auto">{photo.isSample ? 'Sample — original needed' : photo.fileName}</span><small>{photo.originalWidth} × {photo.originalHeight}px · {Math.round(photo.transform.zoom * 100)}% zoom · {photo.transform.rotation}° · X {Math.round(photo.transform.x)} / Y {Math.round(photo.transform.y)}</small></div>)}</div> : null}
            {order.enquiryMessage && order.type !== 'Custom order' && <div className="order-detail-section order-enquiry-copy"><h3>Customer message</h3><p dir="auto">{order.type === 'Studio enquiry' ? order.enquiryMessage : order.enquiryMessage.split('\n').filter((line) => !line.startsWith('Hello Rida') && !line.startsWith('— ')).join('\n').trim()}</p></div>}
            {(order.giftWrap || order.giftNote) && <div className="order-gift-note"><Gift size={17} /><div><strong>{order.giftWrap ? 'Gift wrapping requested' : 'Gift note'}</strong><p dir="auto">{order.giftNote || 'Signature gift wrap, no note provided.'}</p></div></div>}
            <div className="order-detail-section"><h3>Customer</h3><div className="customer-detail"><User size={16} /><span>{order.customerName || 'Not provided yet'}</span></div>{order.customerPhone && <div className="customer-detail"><MessageCircle size={16} /><span>{order.customerPhone}</span></div>}{order.customerEmail && <div className="customer-detail"><Mail size={16} /><a href={`mailto:${order.customerEmail}`}>{order.customerEmail}</a></div>}{order.city && <div className="customer-detail"><MapPin size={16} /><span>{order.city}</span></div>}<div className="customer-detail"><CalendarDays size={16} /><span>{new Date(order.createdAt).toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' })}</span></div></div>
            <div className="order-drawer-total"><span>{order.type === 'Custom order' ? 'Estimated order total' : 'Indicative starting value'}<small>Excludes delivery · not a payment record</small></span><strong>{formatPrice(order.total)}</strong></div>
            <div className="side-drawer__footer order-drawer-actions">
              {canMessage && <button type="button" className="button button--dark button--full" onClick={contactCustomer}><MessageCircle size={16} /> Message customer on WhatsApp</button>}
              <button type="button" className="button button--outline button--full" onClick={() => void copyDetails()}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? 'Details copied' : 'Copy request details'}</button>
              <button type="button" className="text-link admin-delete-order" onClick={() => { if (window.confirm(`Permanently delete ${order.id} and its customer details from this browser?`)) { deleteOrders([order.id]); onClose(); notify('Local request and customer details deleted.', undefined, 'info'); } }}><Trash2 size={14} /> Delete local record</button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
