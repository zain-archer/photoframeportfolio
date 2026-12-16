import { useState } from 'react';
import { ArrowRight, Check, ChevronDown, Heart, Leaf, MessageCircle, Minus, Package, Plus, ScanLine, Sparkles, Sun, Trees } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Reveal } from '../components/Reveal';
import { useStudio } from '../context/StudioContext';
import { useStudioUIActions } from '../context/StudioUIContext';

const faqs = [
  { question: 'How do I send you my photographs?', answer: 'You can upload them directly in our Custom Studio while designing your frame. After you place your request, WhatsApp will open with all your design details — simply attach the original full-resolution photographs in that chat. If you prefer, you can skip the studio and send everything to us on WhatsApp.' },
  { question: 'Will I see my frame before you make it?', answer: 'Always. A member of our studio personally checks your photograph, crop, caption and finish, then sends a complimentary digital proof on WhatsApp. We only begin crafting once you have approved every detail.' },
  { question: 'What if my photo is old or low resolution?', answer: 'Send it to us anyway — old photographs are often the most precious. We’ll check the resolution for your chosen size, suggest gentle enhancements where possible, and recommend a smaller frame or alternative crop if needed. We will never print a photo we don’t feel confident about.' },
  { question: 'How long does my order take?', answer: 'Most frames are handcrafted within 3–7 working days after you approve your design proof. Hand-poured botanical pieces take 7–10 working days. Delivery time depends on your city; we’ll share an estimated arrival date before confirming your order.' },
  { question: 'Do you deliver across Pakistan?', answer: 'Yes, we carefully pack and deliver nationwide. Every frame is corner-protected, wrapped and boxed for its journey. Delivery charges and timings are confirmed on WhatsApp based on your frame size and city.' },
  { question: 'Can you create corporate or bulk gifts?', answer: 'We would love to. We create personalised client gifts, event favours, team milestones and wedding bulk orders with custom notes and packaging. Share your quantity, date and budget through our contact page for a tailored proposal.' },
  { question: 'What is your return policy for personalised pieces?', answer: 'Because each piece is made uniquely for you, personalised frames cannot be returned for a change of mind. If your frame arrives damaged or we have made an error, send us a photo within 48 hours of delivery and we will repair or replace it with care.' },
];

export function StoryPage() {
  const { settings } = useStudio();
  const { startWhatsApp } = useStudioUIActions();
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <>
      <section className="story-hero">
        <div className="container story-hero__grid">
          <div className="story-hero__copy"><span className="eyebrow">Our story · Rida Photo Studio</span><h1>We frame more than photographs.<br /><em>We frame the feeling.</em></h1><p>The laugh you can almost hear. The people who feel like home. The ordinary Tuesday that turned out to mean everything.</p></div>
          <div className="story-hero__image"><img src="/images/studio-craft.webp" alt="Hands carefully assembling a photo frame in the Rida Photo Studio workshop" /><span>Rawalpindi, Pakistan <i /> Made by hand</span></div>
        </div>
      </section>

      <section className="section story-intro">
        <div className="container story-intro__grid">
          <Reveal><span className="eyebrow">Why we began</span><h2>Because your best memories deserve a life <em>beyond the screen.</em></h2></Reveal>
          <Reveal delay={0.08} className="story-intro__copy"><p>Rida Photo Studio grew from a familiar feeling: thousands of photographs on our phones, yet so few of the moments we love where we can actually see them.</p><p>We wanted to change that — not with frames pulled off a warehouse shelf, but with pieces made slowly and personally. Pieces that feel at home in your space, and mean even more with every passing year.</p><p>Today, every order still begins with a conversation and ends with something made by hand. That’s the way we like it.</p><span className="story-signature">With love, Rida Photo Studio</span></Reveal>
        </div>
      </section>

      <section className="section values-section">
        <div className="container">
          <Reveal className="section-heading section-heading--center"><span className="eyebrow">What guides our hands</span><h2>Small studio. <em>Big care.</em></h2></Reveal>
          <div className="values-grid">
            <Reveal className="value-card"><span><Heart size={22} /></span><small>01</small><h3>Personal, always</h3><p>You’ll never be just an order number. A real person listens, guides and checks every detail of your piece.</p></Reveal>
            <Reveal className="value-card" delay={0.07}><span><Trees size={22} /></span><small>02</small><h3>Honest materials</h3><p>Considered woods, archival papers and crystal-clear finishes — chosen to protect your memory beautifully.</p></Reveal>
            <Reveal className="value-card" delay={0.14}><span><ScanLine size={22} /></span><small>03</small><h3>Details matter</h3><p>From colour and crop to mount alignment and ribbon, we sweat the small things so you don’t have to.</p></Reveal>
            <Reveal className="value-card" delay={0.21}><span><Leaf size={22} /></span><small>04</small><h3>Made, not wasted</h3><p>We craft only what is ordered, source thoughtfully and keep packaging protective yet considered.</p></Reveal>
          </div>
        </div>
      </section>

      <section className="section process-section" id="process">
        <div className="container">
          <Reveal className="section-heading section-heading--split"><div><span className="eyebrow">From camera roll to forever</span><h2>A simple process.<br /><em>A very personal piece.</em></h2></div><p>No complicated checkout, no guesswork. Just thoughtful guidance from the moment you choose your frame.</p></Reveal>
          <div className="process-grid">
            {[
              { icon: Sparkles, step: '01', title: 'Find your frame', text: 'Explore the collection and choose a style, size and finish — or send us an idea for something bespoke.' },
              { icon: Sun, step: '02', title: 'Share your story', text: 'Upload your favourite photographs in the Custom Studio and add any names, dates or words you love.' },
              { icon: Check, step: '03', title: 'Approve the magic', text: 'We check image quality and send your complimentary design proof on WhatsApp for your approval.' },
              { icon: Package, step: '04', title: 'Made & sent with care', text: 'Your piece is printed, assembled, quality-checked and safely packed for its journey home.' },
            ].map((item, index) => <Reveal className="process-card" key={item.step} delay={index * 0.07}><div><span>{item.step}</span><item.icon size={21} /></div><h3>{item.title}</h3><p>{item.text}</p></Reveal>)}
          </div>
          <Reveal className="process-cta"><Link to="/studio" className="button button--dark">Start creating <ArrowRight size={16} /></Link><button type="button" className="text-link" onClick={() => startWhatsApp(settings, 'Hello Rida Photo Studio! Could you guide me through creating a personalised frame?')}><MessageCircle size={16} /> Or let us guide you</button></Reveal>
        </div>
      </section>

      <section className="section care-section" id="care">
        <div className="container care-grid">
          <Reveal className="care-image"><img src="/images/frame-heritage.webp" alt="Natural oak frame showing fine wood grain and archival mount" loading="lazy" /><div><span>Good materials.</span><em>Gentle care.</em></div></Reveal>
          <Reveal className="care-copy" delay={0.1}><span className="eyebrow">Keep it beautiful</span><h2>A little care for a<br /><em>lifetime of memories.</em></h2><p>Your frame is made to be lived with and loved. These simple habits will keep it looking its best:</p><ul><li><span>01</span><div><strong>Choose a gentle spot</strong><p>Keep frames away from prolonged direct sunlight, damp walls and high humidity to protect both wood and print.</p></div></li><li><span>02</span><div><strong>Dust with a soft touch</strong><p>Use a clean, dry microfibre cloth. For acrylic glazing, avoid paper towels and household glass sprays.</p></div></li><li><span>03</span><div><strong>Let natural materials be natural</strong><p>Subtle grain variations and tiny botanical differences are part of what makes your handcrafted piece yours.</p></div></li></ul></Reveal>
        </div>
      </section>

      <section className="section faq-section" id="faq">
        <div className="container faq-grid">
          <Reveal className="faq-intro"><span className="eyebrow">Good to know</span><h2>Questions,<br /><em>thoughtfully answered.</em></h2><p>Still wondering about something? We’re only a WhatsApp message away.</p><Link to="/contact" className="text-link text-link--arrow">Ask us anything <ArrowRight size={16} /></Link></Reveal>
          <Reveal className="faq-list" delay={0.08}>
            {faqs.map((faq, index) => (
              <div className={`faq-item${openFaq === index ? ' is-open' : ''}`} key={faq.question}>
                <button type="button" id={`faq-button-${index}`} onClick={() => setOpenFaq(openFaq === index ? -1 : index)} aria-expanded={openFaq === index} aria-controls={`faq-answer-${index}`}><span>{faq.question}</span>{openFaq === index ? <Minus size={18} /> : <Plus size={18} />}</button>
                <div className="faq-answer" id={`faq-answer-${index}`} role="region" aria-labelledby={`faq-button-${index}`} aria-hidden={openFaq !== index} inert={openFaq !== index}><div><p>{faq.answer}</p></div></div>
              </div>
            ))}
          </Reveal>
        </div>
      </section>

      <section className="story-closing"><div className="container"><ChevronDown size={20} /><span className="eyebrow eyebrow--light">Your story belongs somewhere special</span><h2>Let’s give it a<br /><em>beautiful home.</em></h2><Link to="/collection" className="button button--cream">Explore our frames <ArrowRight size={16} /></Link></div></section>
    </>
  );
}
