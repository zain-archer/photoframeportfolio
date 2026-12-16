import { useState, type FormEvent } from 'react';
import { ArrowRight, Instagram, LoaderCircle, Mail, MapPin, MessageCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStudio } from '../context/StudioContext';
import { useStudioUIActions } from '../context/StudioUIContext';
import { instagramUrl, isValidEmail, isValidWhatsApp } from '../lib/contact';
import { NEWSLETTER_ENDPOINT, STORAGE_KEYS } from '../lib/config';
import { whatsappUrl } from '../lib/whatsapp';
import { Logo } from './Logo';
import { PortfolioButton } from './PortfolioButton';

function validNewsletterEndpoint(value: string) {
  if (/^\/(?!\/)/.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch { return false; }
}

export function Footer() {
  const { settings, notify, isDemoMode } = useStudio();
  const { startWhatsApp } = useStudioUIActions();
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [feedback, setFeedback] = useState('');
  const socialUrl = instagramUrl(settings.instagram);
  const directWhatsApp = whatsappUrl(settings, 'Hello Rida Photo Studio! I’d love to hear about new frames and studio notes.');
  const newsletterAvailable = isDemoMode || validNewsletterEndpoint(NEWSLETTER_ENDPOINT);

  const subscribe = async (event: FormEvent) => {
    event.preventDefault();
    if (website) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!isValidEmail(cleanEmail)) {
      setStatus('error');
      setFeedback('Please enter a complete email address, such as name@example.com.');
      return;
    }
    setStatus('loading');
    setFeedback('');
    try {
      if (NEWSLETTER_ENDPOINT && validNewsletterEndpoint(NEWSLETTER_ENDPOINT)) {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 10_000);
        try {
          const response = await fetch(NEWSLETTER_ENDPOINT, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ email: cleanEmail, source: 'rida-photo-studio' }),
            signal: controller.signal,
          });
          if (!response.ok) throw new Error('Subscription service unavailable');
        } finally { window.clearTimeout(timeout); }
        setFeedback('You’re on the list. Look out for occasional notes from Rida Photo Studio.');
        notify('Welcome to notes from Rida Photo Studio.');
      } else if (isDemoMode) {
        const raw = window.localStorage.getItem(STORAGE_KEYS.newsletter);
        const parsed: unknown = raw ? JSON.parse(raw) : [];
        const existing = Array.isArray(parsed) ? parsed.filter((item): item is string => typeof item === 'string' && isValidEmail(item)) : [];
        window.localStorage.setItem(STORAGE_KEYS.newsletter, JSON.stringify([...new Set([...existing, cleanEmail])]));
        setFeedback('Demo only: saved on this device. Connect a newsletter service to collect real subscriptions.');
        notify('Demo subscription saved on this device only.', undefined, 'info');
      } else {
        throw new Error('Newsletter service is not configured');
      }
      setEmail('');
      setStatus('success');
    } catch {
      setStatus('error');
      setFeedback('We couldn’t save your subscription just now. Nothing was sent — please try again later.');
      notify('Your email could not be subscribed. Please try again.', undefined, 'warning');
    }
  };

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-top">
          <div className="footer-brand">
            <Logo light />
            <p className="footer-tagline">Your Memories,<br /><em>Beautifully Framed.</em></p>
            <p className="footer-description">Personalised photo frames and meaningful keepsakes, thoughtfully handcrafted for the stories you hold closest.</p>
            <div className="footer-socials">
              {socialUrl && <a href={socialUrl} target="_blank" rel="noopener noreferrer" aria-label="Rida Photo Studio on Instagram"><Instagram size={17} /></a>}
              {isValidEmail(settings.email) && <a href={`mailto:${settings.email}`} aria-label="Email Rida Photo Studio"><Mail size={17} /></a>}
              {directWhatsApp && isValidWhatsApp(settings.whatsapp)
                ? <a href={directWhatsApp} target="_blank" rel="noopener noreferrer" aria-label="Rida Photo Studio on WhatsApp"><MessageCircle size={17} /></a>
                : <button type="button" onClick={() => startWhatsApp(settings, 'Hello Rida Photo Studio! I’d love some help with a personalised frame.')} aria-label="WhatsApp contact setup"><MessageCircle size={17} /></button>}
            </div>
          </div>
          <div className="footer-links">
            <h3>Explore</h3>
            <Link to="/collection">The collection</Link>
            <Link to="/studio">Custom studio</Link>
            <Link to="/story">Our story & craft</Link>
            <Link to="/contact">Contact us</Link>
            <PortfolioButton className="footer-text-button" label="Download PDF portfolio ↗" />
          </div>
          <div className="footer-links">
            <h3>Here to help</h3>
            <Link to="/story#process">How ordering works</Link>
            <Link to="/story#care">Frame & photo care</Link>
            <Link to="/story#faq">Frequently asked questions</Link>
            <Link to="/contact">Corporate & bulk gifting</Link>
            <Link to="/privacy">Privacy & your photos</Link>
            {settings.location && <span className="footer-location"><MapPin size={14} /> {settings.location}</span>}
          </div>
          <div className="footer-newsletter">
            <span className="eyebrow eyebrow--light">Notes from the studio</span>
            <h3>A little inspiration,<br />delivered occasionally.</h3>
            <p>New keepsakes, thoughtful gifting ideas and studio-only treats. No clutter, ever.</p>
            {newsletterAvailable ? <>
              <form onSubmit={(event) => void subscribe(event)} noValidate>
                <label className="sr-only" htmlFor="newsletter-email">Your email address</label>
                <input id="newsletter-email" name="email" type="email" inputMode="email" autoComplete="email" maxLength={254} placeholder="Your email address" value={email} onChange={(event) => { setEmail(event.target.value); if (status !== 'loading') { setStatus('idle'); setFeedback(''); } }} required aria-invalid={status === 'error'} aria-describedby="newsletter-feedback newsletter-consent" disabled={status === 'loading'} />
                <label className="sr-only" aria-hidden="true">Leave this field empty<input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} /></label>
                <button type="submit" aria-label="Join the newsletter" disabled={status === 'loading'}>{status === 'loading' ? <LoaderCircle className="spin" size={18} /> : <ArrowRight size={18} />}</button>
              </form>
              {feedback && <p className={`newsletter-feedback newsletter-feedback--${status}`} id="newsletter-feedback" role={status === 'error' ? 'alert' : 'status'}>{feedback}</p>}
              <small id="newsletter-consent">By subscribing, you agree to receive studio updates. <Link to="/privacy">Privacy policy</Link>.</small>
            </> : <div className="footer-newsletter__fallback"><p>Online signup is being prepared. Follow our studio or ask us on WhatsApp for the newest pieces.</p>{socialUrl && <a href={socialUrl} target="_blank" rel="noopener noreferrer" className="text-link">Follow on Instagram <ArrowRight size={14} /></a>}</div>}
          </div>
        </div>
        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} Rida Photo Studio. Made with care, for your memories.</span>
          <div><Link to="/story#faq">Delivery & returns</Link><Link to="/privacy">Privacy</Link>{isDemoMode && <Link to="/admin">Studio admin demo</Link>}</div>
        </div>
      </div>
    </footer>
  );
}
