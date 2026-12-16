import { useState, type FormEvent } from 'react';
import { ArrowRight, Check, CheckCircle2, Clock3, Copy, Instagram, Mail, MapPin, MessageCircle, Send, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStudio } from '../context/StudioContext';
import { useStudioUIActions } from '../context/StudioUIContext';
import { copyText } from '../lib/clipboard';
import { instagramUrl, isValidEmail, isValidWhatsApp } from '../lib/contact';
import { studioEnquiryMessage, whatsappDisplay } from '../lib/whatsapp';
import type { Order } from '../types';

interface ContactForm {
  name: string;
  contactType: 'whatsapp' | 'email';
  contact: string;
  topic: string;
  message: string;
}

const INITIAL_FORM: ContactForm = { name: '', contactType: 'whatsapp', contact: '', topic: 'Help choosing a frame', message: '' };

export function ContactPage() {
  const { settings, createOrder, markOrderHandoff, notify, isDemoMode } = useStudio();
  const { startWhatsApp } = useStudioUIActions();
  const [form, setForm] = useState<ContactForm>(INITIAL_FORM);
  const [errors, setErrors] = useState<Partial<Record<'name' | 'contact' | 'message', string>>>({});
  const [submitted, setSubmitted] = useState<{ order: Order; message: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const socialUrl = instagramUrl(settings.instagram);

  const update = <K extends keyof ContactForm>(key: K, value: ContactForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (key === 'name' || key === 'contact' || key === 'message') setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const launch = (order: Order, message: string) => {
    const result = startWhatsApp(settings, message);
    if (result.status === 'opened') {
      markOrderHandoff(order.id, 'opened');
      setSubmitted((current) => current?.order.id === order.id ? { ...current, order: { ...current.order, handoffState: 'opened' } } : current);
    }
    return result.status === 'opened';
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const nextErrors: typeof errors = {};
    if (form.name.trim().length < 2) nextErrors.name = 'Please tell us the name you’d like us to use.';
    if (form.contact.trim() && form.contactType === 'whatsapp' && !isValidWhatsApp(form.contact)) nextErrors.contact = 'Enter a valid WhatsApp number, such as 0300 1234567.';
    if (form.contact.trim() && form.contactType === 'email' && !isValidEmail(form.contact)) nextErrors.contact = 'Enter a complete email address, such as name@example.com.';
    if (form.message.trim().length < 10) nextErrors.message = 'Share at least a sentence so we can give you thoughtful guidance.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    const order = createOrder({
      customerName: form.name.trim(),
      customerPhone: form.contactType === 'whatsapp' ? form.contact.trim() : '',
      customerEmail: form.contactType === 'email' ? form.contact.trim() : undefined,
      preferredContact: form.contactType,
      city: '', productId: 'consultation', productName: form.topic,
      size: 'To be discussed', finish: 'To be discussed', mat: 'To be discussed',
      caption: '', photoFilter: 'original', giftWrap: false, giftNote: '', quantity: 1,
      total: 0, photoPreparation: 'not-provided', type: 'Studio enquiry', enquiryMessage: form.message.trim(),
    });
    const contact = form.contact.trim() || (form.contactType === 'email' ? 'Reply via WhatsApp' : 'Via this WhatsApp chat');
    const message = studioEnquiryMessage({ id: order.id, name: order.customerName, contact, topic: form.topic, message: form.message.trim() });
    const opened = launch(order, message);
    setSubmitted({ order: opened ? { ...order, handoffState: 'opened' } : order, message });
    setCopied(false);
    if (opened) notify('WhatsApp opened — review your message and tap Send.', undefined, 'info');
  };

  const copy = async () => {
    if (!submitted) return;
    const success = await copyText(submitted.message);
    setCopied(success);
    if (!success) notify('Select the message in the handoff window and copy it manually.', undefined, 'warning');
  };

  return (
    <>
      <section className="contact-hero"><div className="container"><span className="eyebrow">Come say hello</span><h1>Let’s make something<br /><em>meaningful, together.</em></h1><p>Need help choosing a size, rescuing an old photo, or planning a truly personal gift? Tell us what you’re dreaming of.</p></div></section>
      <section className="contact-main section--cream">
        <div className="container contact-grid">
          <div className="contact-details">
            <div className="contact-details__intro"><span className="eyebrow">Talk to a real person</span><h2>We’re here to help.</h2><p>WhatsApp is the quickest way to reach our studio. We usually reply within a few hours during studio time.</p></div>
            <button type="button" className="contact-method" onClick={() => startWhatsApp(settings, 'Hello Rida Photo Studio! I’d love some help with a personalised frame. 🤎')}><span><MessageCircle size={21} /></span><div><small>Fastest reply</small><strong>Chat on WhatsApp</strong><p>{whatsappDisplay(settings)}</p></div><ArrowRight size={17} /></button>
            {isValidEmail(settings.email) ? <a className="contact-method" href={`mailto:${settings.email}`}><span><Mail size={21} /></span><div><small>For detailed briefs & collaborations</small><strong>Send us an email</strong><p>{settings.email}</p></div><ArrowRight size={17} /></a> : <div className="contact-method contact-method--unavailable"><span><Mail size={21} /></span><div><small>For detailed briefs & collaborations</small><strong>Studio email</strong><p>Contact details being configured</p></div></div>}
            {socialUrl ? <a className="contact-method" href={socialUrl} target="_blank" rel="noopener noreferrer"><span><Instagram size={21} /></span><div><small>Behind the scenes & new pieces</small><strong>Follow our studio</strong><p>{settings.instagram}</p></div><ArrowRight size={17} /></a> : <div className="contact-method contact-method--unavailable"><span><Instagram size={21} /></span><div><small>Behind the scenes & new pieces</small><strong>Instagram</strong><p>Studio updates coming soon</p></div></div>}
            <div className="contact-studio-info"><div><Clock3 size={17} /><span><strong>Studio hours</strong>Monday–Saturday · 11am–8pm PKT</span></div><div><MapPin size={17} /><span><strong>Our home</strong>{settings.location} · Nationwide delivery</span></div></div>
            <div className="contact-corporate"><Sparkles size={20} /><div><h3>Planning something bigger?</h3><p>We create thoughtful wedding favours, client gifts and team milestones in bulk. Choose “Corporate & bulk gifting” in the form for a tailored quote.</p></div></div>
          </div>
          <div className="contact-form-card">
            <span className="eyebrow">Tell us your idea</span><h2>A few details to get started.</h2><p>Fill this in and we’ll prepare your message in WhatsApp, ready for you to review and send.</p>
            {!submitted ? <form onSubmit={submit} noValidate>
              <label className="field"><span>Your name <b>*</b></span><input required maxLength={100} autoComplete="name" value={form.name} onChange={(event) => update('name', event.target.value)} placeholder="How should we address you?" aria-invalid={Boolean(errors.name)} aria-describedby={errors.name ? 'contact-name-error' : undefined} />{errors.name && <small className="field-error" id="contact-name-error" role="alert">{errors.name}</small>}</label>
              <div className="field"><span id="contact-type-label">How can we reply? <small>(optional)</small></span><div className="contact-type-toggle" role="group" aria-labelledby="contact-type-label"><button type="button" aria-pressed={form.contactType === 'whatsapp'} className={form.contactType === 'whatsapp' ? 'active' : ''} onClick={() => { update('contactType', 'whatsapp'); setForm((current) => ({ ...current, contact: '' })); setErrors((current) => ({ ...current, contact: undefined })); }}>WhatsApp number</button><button type="button" aria-pressed={form.contactType === 'email'} className={form.contactType === 'email' ? 'active' : ''} onClick={() => { update('contactType', 'email'); setForm((current) => ({ ...current, contact: '' })); setErrors((current) => ({ ...current, contact: undefined })); }}>Email address</button></div></div>
              <label className="field"><span>{form.contactType === 'whatsapp' ? 'WhatsApp number' : 'Email address'} <small>(optional)</small></span><input type={form.contactType === 'email' ? 'email' : 'tel'} inputMode={form.contactType === 'email' ? 'email' : 'tel'} autoComplete={form.contactType === 'email' ? 'email' : 'tel'} maxLength={form.contactType === 'email' ? 254 : 24} value={form.contact} onChange={(event) => update('contact', event.target.value)} placeholder={form.contactType === 'email' ? 'you@example.com' : '03XX XXXXXXX'} aria-invalid={Boolean(errors.contact)} aria-describedby={errors.contact ? 'contact-detail-error' : undefined} />{errors.contact && <small className="field-error" id="contact-detail-error" role="alert">{errors.contact}</small>}</label>
              <label className="field"><span>What can we help with? <b>*</b></span><select value={form.topic} onChange={(event) => update('topic', event.target.value)}><option>Help choosing a frame</option><option>A bespoke design idea</option><option>Wedding & event favours</option><option>Corporate & bulk gifting</option><option>Photo quality & restoration advice</option><option>An existing order</option></select></label>
              <label className="field"><span>Tell us a little more <b>*</b> <small>{form.message.length}/1500</small></span><textarea required maxLength={1500} dir="auto" rows={5} value={form.message} onChange={(event) => update('message', event.target.value)} placeholder="The occasion, your timeline, a frame you love, or simply your idea…" aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? 'contact-message-error' : undefined} />{errors.message && <small className="field-error" id="contact-message-error" role="alert">{errors.message}</small>}</label>
              <button type="submit" className="button button--dark button--full button--large"><Send size={16} /> Continue in WhatsApp <ArrowRight size={16} /></button>
              <small className="contact-form-note">{isDemoMode ? 'Demo mode: a copy is saved only in this browser. ' : 'This website does not store your enquiry. '}<Link to="/privacy">Privacy & photo policy</Link></small>
            </form> : <div className="contact-success" role="status">
              <span className="contact-success__icon"><CheckCircle2 size={28} /></span>
              <span className="eyebrow">Enquiry · {submitted.order.id}</span>
              <h3>{submitted.order.handoffState === 'opened' ? 'Your message is waiting in WhatsApp.' : 'Your enquiry is ready to send.'}</h3>
              <p>{submitted.order.handoffState === 'opened' ? 'Tap Send in WhatsApp to deliver it. Your idea and reply details are still below if you want to make a change.' : 'Nothing has been sent yet. Open WhatsApp again or copy the message so you can send it whenever you’re ready.'}</p>
              <div className="contact-success__preview"><strong>{submitted.order.productName}</strong><p>{submitted.order.enquiryMessage}</p></div>
              <button type="button" className="button button--dark button--full" onClick={() => launch(submitted.order, submitted.message)}><MessageCircle size={16} /> Open WhatsApp</button>
              <button type="button" className="button button--outline button--full" onClick={() => void copy()}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? 'Message copied' : 'Copy message'}</button>
              <div className="contact-success__links"><button type="button" className="text-link" onClick={() => setSubmitted(null)}>Edit details</button><button type="button" className="text-link" onClick={() => { setForm(INITIAL_FORM); setSubmitted(null); }}>Start a new enquiry</button></div>
            </div>}
          </div>
        </div>
      </section>
      <section className="contact-bottom"><div className="container"><span>Prefer to browse first?</span><Link to="/collection" className="text-link text-link--arrow">Explore the collection <ArrowRight size={16} /></Link></div></section>
    </>
  );
}
