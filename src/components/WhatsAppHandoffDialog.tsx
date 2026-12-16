import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, Mail, MessageCircle, Settings2, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStudioUIActions, useStudioUIState } from '../context/StudioUIContext';
import { useStudio } from '../context/StudioContext';
import { useOverlay } from '../hooks';
import { copyText } from '../lib/clipboard';
import { emailHandoffUrl } from '../lib/whatsapp';

export function WhatsAppHandoffDialog() {
  const { handoff } = useStudioUIState();
  const { closeHandoff } = useStudioUIActions();
  const { isDemoMode } = useStudio();
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useOverlay(Boolean(handoff), closeHandoff, dialogRef);

  useEffect(() => { setCopied(false); }, [handoff]);

  const copy = async () => {
    if (!handoff) return;
    setCopied(await copyText(handoff.message));
  };

  return (
    <AnimatePresence>
      {handoff && (
        <motion.div className="modal-backdrop handoff-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(event) => { if (event.target === event.currentTarget) closeHandoff(); }}>
          <motion.div ref={dialogRef} className="handoff-dialog" role="dialog" aria-modal="true" aria-labelledby="handoff-title" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}>
            <button type="button" className="icon-button modal-close" onClick={closeHandoff} aria-label="Close WhatsApp handoff"><X size={20} /></button>
            <span className="handoff-dialog__icon"><MessageCircle size={23} /></span>
            <span className="eyebrow">Your message is safe</span>
            <h2 id="handoff-title">{handoff.reason === 'blocked' ? 'One more tap to WhatsApp.' : 'WhatsApp needs to be connected.'}</h2>
            <p>{handoff.reason === 'blocked'
              ? 'Your browser prevented a new tab from opening. Nothing was sent or lost — open WhatsApp manually or copy the prepared message below.'
              : 'A verified studio WhatsApp number has not been configured, so we did not redirect you to a placeholder number. Your prepared details are ready to copy.'}</p>
            {handoff.url && <a className="button button--dark button--full" href={handoff.url} target="_blank" rel="noopener noreferrer" onClick={closeHandoff}><MessageCircle size={17} /> Open WhatsApp manually</a>}
            <label className="field handoff-message"><span>Prepared message</span><textarea readOnly rows={6} value={handoff.message} onFocus={(event) => event.currentTarget.select()} /></label>
            <button type="button" className="button button--outline button--full" onClick={() => void copy()}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? 'Copied to clipboard' : 'Copy prepared message'}</button>
            {emailHandoffUrl(handoff.email, 'Rida Photo Studio website request', handoff.message) && (
              <a className="text-link handoff-email" href={emailHandoffUrl(handoff.email, 'Rida Photo Studio website request', handoff.message)!}><Mail size={15} /> Send these details by email instead</a>
            )}
            {isDemoMode && handoff.reason === 'unconfigured' && <Link to="/admin" className="text-link handoff-setup" onClick={closeHandoff}><Settings2 size={14} /> Studio owner: configure WhatsApp in Admin → Settings</Link>}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
