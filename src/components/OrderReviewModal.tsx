import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Check, CheckCircle2, Download, LoaderCircle, MessageCircle, Paperclip, ShieldCheck, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStudio } from '../context/StudioContext';
import { useStudioUIActions } from '../context/StudioUIContext';
import { formatPrice } from '../data/products';
import { useOverlay } from '../hooks';
import { isValidWhatsApp } from '../lib/contact';
import { createOrderDesign, formatMount, getPhotoPreparation } from '../lib/orders';
import { downloadDesignSummary } from '../lib/pdf';
import { calculateFramePrice } from '../lib/pricing';
import { orderMessage } from '../lib/whatsapp';
import type { FrameConfiguration, Order, Product } from '../types';
import type { StudioPhoto } from './FramePreview';

interface Props {
  open: boolean;
  onClose: () => void;
  product: Product;
  config: FrameConfiguration;
  photos: StudioPhoto[];
}

export function OrderReviewModal({ open, onClose, product, config, photos }: Props) {
  const { settings, createOrder, markOrderHandoff, notify, isDemoMode } = useStudio();
  const { startWhatsApp } = useStudioUIActions();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({});
  const [submitted, setSubmitted] = useState<Order | null>(null);
  const [downloading, setDownloading] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  const close = () => {
    if (submitted) { setName(''); setPhone(''); setCity(''); }
    onClose();
  };
  useOverlay(open, close, dialogRef);

  useEffect(() => {
    if (!open) {
      setSubmitted(null);
      setErrors({});
    }
  }, [open]);

  const { size, finish, total } = calculateFramePrice(product, config);
  const uploadedCount = photos.filter((photo) => photo.custom).length;

  const launch = (order: Order) => {
    const result = startWhatsApp(settings, orderMessage(order));
    if (result.status === 'opened') {
      markOrderHandoff(order.id, 'opened');
      setSubmitted((current) => current?.id === order.id ? { ...order, handoffState: 'opened' } : current);
    }
    return result;
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: typeof errors = {};
    if (name.trim().length < 2) nextErrors.name = 'Please enter the name you’d like us to use.';
    if (phone.trim() && !isValidWhatsApp(phone)) nextErrors.phone = 'Enter a valid WhatsApp number, such as 0300 1234567 or +92 300 1234567.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;
    const order = createOrder({
      customerName: name.trim(), customerPhone: phone.trim(), city: city.trim(),
      productId: product.id, productName: product.name,
      size: `${size.label} · ${size.dimensions}`, finish: finish.name,
      mat: formatMount(product, config), caption: config.caption.trim(), captionFont: config.captionFont,
      photoFilter: config.photoFilter, giftWrap: config.giftWrap, giftNote: config.giftNote.trim(), quantity: config.quantity,
      total, photoPreparation: getPhotoPreparation(photos), design: createOrderDesign(config, photos), type: 'Custom order',
    });
    setSubmitted(order);
    launch(order);
  };

  const download = async () => {
    if (!submitted) return;
    setDownloading(true);
    try {
      await downloadDesignSummary(product, config, photos, submitted, settings);
      notify('Your personalised design PDF is ready.');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'We couldn’t create the PDF. Please try once more.', undefined, 'warning');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.currentTarget === event.target) close(); }}>
          <motion.div ref={dialogRef} className="order-modal" role="dialog" aria-modal="true" aria-labelledby="order-modal-title" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }}>
            <button className="icon-button modal-close" type="button" onClick={close} aria-label="Close order review"><X size={20} /></button>
            {!submitted ? (
              <>
                <div className="order-modal__header"><span className="eyebrow">One last look</span><h2 id="order-modal-title">Review your <em>keepsake.</em></h2><p>No payment is taken and no order is confirmed yet. We’ll prepare a WhatsApp message for you to send personally.</p></div>
                <div className="order-summary-card">
                  <div className="order-summary-card__thumb" style={{ borderColor: finish.hex }}><img src={photos[0].src} alt={photos[0].custom ? 'Your uploaded photo' : 'Sample photo used in this design'} /></div>
                  <div><h3>{product.name}</h3><p>{size.label} · {size.dimensions} · {finish.name}</p><span>{config.quantity} {config.quantity === 1 ? 'piece' : 'pieces'} · {uploadedCount}/{photos.length} {photos.length === 1 ? 'photo' : 'photos'} uploaded</span></div>
                  <strong>{formatPrice(total)}</strong>
                </div>
                {uploadedCount < photos.length && <div className="sample-warning"><Paperclip size={16} /><p>You still have {photos.length - uploadedCount} sample {photos.length - uploadedCount === 1 ? 'photo' : 'photos'} in your design. You can prepare the request now and attach every original in WhatsApp.</p></div>}
                <form className="order-form" onSubmit={submit} noValidate>
                  <div className="form-grid">
                    <label className="field field--wide"><span>Your name <b>*</b></span><input required maxLength={100} autoComplete="name" value={name} onChange={(event) => { setName(event.target.value); setErrors((current) => ({ ...current, name: undefined })); }} placeholder="e.g. Rida Ahmed" autoFocus aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'order-name-error' : undefined} />{errors.name && <small className="field-error" id="order-name-error" role="alert">{errors.name}</small>}</label>
                    <label className="field"><span>WhatsApp number <small>(optional)</small></span><input type="tel" inputMode="tel" autoComplete="tel" maxLength={24} value={phone} onChange={(event) => { setPhone(event.target.value); setErrors((current) => ({ ...current, phone: undefined })); }} placeholder="03XX XXXXXXX" aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? 'order-phone-error' : undefined} />{errors.phone && <small className="field-error" id="order-phone-error" role="alert">{errors.phone}</small>}</label>
                    <label className="field"><span>Delivery city <small>(optional)</small></span><input autoComplete="address-level2" maxLength={100} value={city} onChange={(event) => setCity(event.target.value)} placeholder="e.g. Rawalpindi" /></label>
                  </div>
                  <div className="order-total-row"><span>Estimated total <small>Delivery confirmed separately</small></span><strong>{formatPrice(total)}</strong></div>
                  <button type="submit" className="button button--dark button--full button--large"><MessageCircle size={18} /> Prepare order in WhatsApp <ArrowRight size={17} /></button>
                  <p className="form-assurance"><ShieldCheck size={14} /><span>{isDemoMode ? 'Demo mode: a copy is stored only in this browser.' : 'Your details are not stored by this website.'} <Link to="/privacy" onClick={close}>Privacy</Link></span></p>
                </form>
              </>
            ) : (
              <div className="order-success">
                <span className="order-success__icon"><CheckCircle2 size={32} /></span>
                <span className="eyebrow">Request prepared · {submitted.id}</span>
                <h2 id="order-modal-title">{submitted.handoffState === 'opened' ? <>WhatsApp is ready.<br /><em>One tap from you.</em></> : <>Your details are safe.<br /><em>Ready to send.</em></>}</h2>
                <p>{submitted.handoffState === 'opened'
                  ? 'A WhatsApp tab was opened. Your request is not sent or confirmed until you tap Send there and our studio replies.'
                  : 'WhatsApp did not open automatically. Use the button below or copy your prepared message from the handoff window — nothing has been sent yet.'}</p>
                <div className="order-success__steps">
                  <div><span>1</span><p><strong>Send your WhatsApp message</strong>Opening the tab never sends a message automatically.</p></div>
                  <div><span>2</span><p><strong>Attach your original {photos.length > 1 ? 'photos in slot order' : 'photo'}</strong>Your crop, rotation and caption settings are included in the message.</p></div>
                  <div><span>3</span><p><strong>Wait for our confirmation & free proof</strong>We only start crafting after you approve every detail.</p></div>
                </div>
                <button type="button" className="button button--dark button--full" onClick={() => launch(submitted)}><MessageCircle size={17} /> {submitted.handoffState === 'opened' ? 'Open WhatsApp again' : 'Try WhatsApp again'}</button>
                <button type="button" className="button button--outline button--full" onClick={download} disabled={downloading}>{downloading ? <LoaderCircle className="spin" size={16} /> : <Download size={16} />}{downloading ? 'Creating your PDF…' : 'Download my design summary'}</button>
                <button type="button" className="text-link" onClick={close}><Check size={14} /> Done — back to the studio</button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
