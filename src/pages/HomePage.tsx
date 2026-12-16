import { ArrowRight, ArrowUpRight, BadgeCheck, Check, ChevronRight, Heart, Image as ImageIcon, MessageCircle, PackageCheck, PenLine, ShieldCheck, Sparkles, Star, Truck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PortfolioButton } from '../components/PortfolioButton';
import { ProductCard } from '../components/ProductCard';
import { Reveal } from '../components/Reveal';
import { useStudio } from '../context/StudioContext';

const categoryCards = [
  { title: 'Wooden classics', copy: 'Warm grain, timeless profiles', image: '/images/frame-heritage.webp', category: 'Wooden Classics', number: '01' },
  { title: 'Stories in a collage', copy: 'For moments that belong together', image: '/images/frame-kinfolk.webp', category: 'Story Collages', number: '02' },
  { title: 'Gifts with a glow', copy: 'A little light, a lot of love', image: '/images/frame-aura.webp', category: 'LED & Acrylic', number: '03' },
];

const occasions = [
  { name: 'Weddings & vows', detail: 'For your beautiful beginning', image: '/images/frame-vows.webp', query: 'Wedding' },
  { name: 'Little arrivals', detail: 'Tiny moments, forever kept', image: '/images/frame-keepsake.webp', query: 'New baby' },
  { name: 'Family & home', detail: 'Your people, on your walls', image: '/images/frame-kinfolk.webp', query: 'Family' },
  { name: 'Just because', detail: 'No occasion needed', image: '/images/frame-bloom.webp', query: 'Birthday' },
];

export function HomePage() {
  const { activeProducts } = useStudio();
  const featured = activeProducts.filter((product) => product.featured).slice(0, 4);
  const bestsellers = featured.length >= 4 ? featured : activeProducts.slice(0, 4);

  return (
    <>
      <section className="home-hero">
        <div className="container home-hero__grid">
          <div className="home-hero__copy">
            <div className="hero-eyebrow"><span><Sparkles size={13} /></span> Personalised frames & meaningful gifts</div>
            <h1>Your memories,<br /><em>beautifully</em> framed.</h1>
            <p className="home-hero__lead">Turn the moments you never want to forget into thoughtfully handcrafted keepsakes — made around your photo, your style, and your story.</p>
            <div className="home-hero__actions">
              <Link to="/collection" className="button button--dark">Explore the collection <ArrowRight size={17} /></Link>
              <Link to="/studio" className="button button--ghost">Create your frame <ArrowUpRight size={17} /></Link>
            </div>
            <div className="hero-proof">
              <div className="hero-proof__avatars" aria-hidden="true">
                <img src="/images/sample-family.webp" alt="" />
                <img src="/images/sample-couple.webp" alt="" />
                <span><Heart size={14} fill="currentColor" /></span>
              </div>
              <div><span className="hero-proof__stars"><Star size={12} fill="currentColor" /><Star size={12} fill="currentColor" /><Star size={12} fill="currentColor" /><Star size={12} fill="currentColor" /><Star size={12} fill="currentColor" /></span><p>Loved by <strong>500+</strong> memory keepers</p></div>
            </div>
          </div>
          <div className="home-hero__visual">
            <div className="home-hero__image-wrap">
              <img src="/images/hero-frame.webp" alt="Handcrafted oak photo frame holding a couple's portrait in warm afternoon light" fetchPriority="high" />
              <span className="home-hero__image-label">The Heritage Edit <i /> No. 01</span>
            </div>
            <div className="hero-note">
              <span className="hero-note__icon"><ImageIcon size={19} /></span>
              <div><strong>See it before we make it</strong><span>Complimentary design preview</span></div>
              <Check size={16} />
            </div>
            <div className="hero-seal" aria-hidden="true"><span>made for</span><strong>your</strong><span>story</span></div>
          </div>
        </div>
        <div className="container hero-scroll"><span>Scroll to discover</span><i /></div>
      </section>

      <section className="promise-strip" aria-label="Our service promises">
        <div className="container promise-strip__grid">
          <div><PenLine size={20} /><span><strong>Made only for you</strong><small>Personalised down to the detail</small></span></div>
          <div><BadgeCheck size={20} /><span><strong>Preview before we craft</strong><small>Approve every little detail</small></span></div>
          <div><PackageCheck size={20} /><span><strong>Beautifully gift-ready</strong><small>Thoughtful packaging, always</small></span></div>
          <div><Truck size={20} /><span><strong>Delivered with care</strong><small>Across Pakistan, safely packed</small></span></div>
        </div>
      </section>

      <section className="section category-section">
        <div className="container">
          <Reveal className="section-heading section-heading--split">
            <div><span className="eyebrow">Find your kind of forever</span><h2>A frame for every<br /><em>kind of story.</em></h2></div>
            <p>From quiet wooden classics to keepsakes that glow, each piece is designed to let your memory take centre stage.</p>
          </Reveal>
          <div className="category-grid">
            {categoryCards.map((category, index) => (
              <Reveal key={category.title} delay={index * 0.08}>
                <Link to={`/collection?category=${encodeURIComponent(category.category)}`} className="category-card">
                  <img src={category.image} alt={category.title} loading="lazy" />
                  <span className="category-card__number">{category.number}</span>
                  <div className="category-card__overlay" />
                  <div className="category-card__content"><small>{category.copy}</small><h3>{category.title}</h3></div>
                  <span className="category-card__arrow"><ArrowUpRight size={20} /></span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--cream bestsellers-section">
        <div className="container">
          <Reveal className="section-heading section-heading--row">
            <div><span className="eyebrow">The ones you keep coming back to</span><h2>Most-loved <em>keepsakes.</em></h2></div>
            <Link to="/collection" className="text-link text-link--arrow">View all frames <ArrowRight size={16} /></Link>
          </Reveal>
          {bestsellers.length ? <div className="product-grid product-grid--four">
            {bestsellers.map((product, index) => <Reveal key={product.id} delay={index * 0.06}><ProductCard product={product} /></Reveal>)}
          </div> : <div className="empty-state"><h3>Our next most-loved pieces are being finished.</h3><p>Check back soon, or ask us to create something bespoke for your photograph.</p><Link to="/contact" className="button button--dark">Ask about a bespoke frame <ArrowRight size={16} /></Link></div>}
        </div>
      </section>

      <section className="custom-banner-section">
        <div className="container">
          <Reveal className="custom-banner">
            <div className="custom-banner__copy">
              <span className="eyebrow eyebrow--light">The Custom Studio</span>
              <h2>Your photo.<br />Your words.<br /><em>Your frame.</em></h2>
              <p>Play with finishes, sizes and personal captions in our interactive studio. What you see is just the beginning of something yours.</p>
              <Link to="/studio" className="button button--cream">Try the Custom Studio <ArrowUpRight size={17} /></Link>
              <span className="custom-banner__note"><ShieldCheck size={14} /> No payment needed to design</span>
            </div>
            <div className="custom-banner__visual" aria-hidden="true">
              <div className="demo-frame">
                <div className="demo-frame__mat"><img src="/images/sample-couple.webp" alt="" /><span>us, always.</span></div>
              </div>
              <div className="demo-finish-card"><small>YOUR FINISH</small><div><i className="active" style={{ background: '#b88958' }} /><i style={{ background: '#583a29' }} /><i style={{ background: '#252421' }} /><i style={{ background: '#e6ddcd' }} /></div><strong>Natural oak</strong></div>
              <div className="demo-caption-card"><PenLine size={15} /><span>Make it personal</span><Check size={14} /></div>
            </div>
            <div className="custom-banner__steps">
              <div><span>01</span><p><strong>Pick your piece</strong>Choose a style and size.</p></div>
              <div><span>02</span><p><strong>Add your magic</strong>Upload, crop and personalise.</p></div>
              <div><span>03</span><p><strong>Approve & unwrap</strong>We craft after your yes.</p></div>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="section craft-section">
        <div className="container craft-grid">
          <Reveal className="craft-visual">
            <img src="/images/studio-craft.webp" alt="An artisan hand-finishing a personalised oak frame at Rida Photo Studio" loading="lazy" />
            <div className="craft-visual__caption"><span>Hand-finished</span><small>one memory at a time</small></div>
          </Reveal>
          <Reveal className="craft-copy" delay={0.1}>
            <span className="eyebrow">The heart behind the frame</span>
            <h2>Thoughtfully made.<br /><em>Never mass-produced.</em></h2>
            <p className="craft-copy__lead">We started Rida Photo Studio with a simple belief: the photographs that mean the most shouldn’t live only on your phone.</p>
            <p>So we give them a home. Every print is checked by a real person, every mount is carefully aligned, and every frame is finished by hand in our studio. Because when it holds your story, the details matter.</p>
            <div className="craft-stats">
              <div><strong>100<em>%</em></strong><span>Made to order</span></div>
              <div><strong>1<em>:</em>1</strong><span>Personal design help</span></div>
              <div><strong>3–7</strong><span>Days to handcraft</span></div>
            </div>
            <Link to="/story" className="text-link text-link--arrow">Meet our studio <ArrowRight size={16} /></Link>
          </Reveal>
        </div>
      </section>

      <section className="section occasions-section">
        <div className="container">
          <Reveal className="section-heading section-heading--split">
            <div><span className="eyebrow">Give something that means something</span><h2>For life’s big moments.<br /><em>And the little ones, too.</em></h2></div>
            <Link to="/collection" className="text-link text-link--arrow">Shop by occasion <ArrowRight size={16} /></Link>
          </Reveal>
          <div className="occasion-grid">
            {occasions.map((occasion, index) => (
              <Reveal key={occasion.name} delay={index * 0.06}>
                <Link to={`/collection?occasion=${encodeURIComponent(occasion.query)}`} className="occasion-card">
                  <div className="occasion-card__image"><img src={occasion.image} alt="" loading="lazy" /></div>
                  <div><h3>{occasion.name}</h3><p>{occasion.detail}</p></div><ChevronRight size={18} />
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section className="section testimonials-section">
        <div className="container">
          <Reveal className="testimonial-heading"><span className="eyebrow">Framed with love, received with happy tears</span><div className="testimonial-heading__rating"><span>4.9</span><div><span><Star size={14} fill="currentColor" /><Star size={14} fill="currentColor" /><Star size={14} fill="currentColor" /><Star size={14} fill="currentColor" /><Star size={14} fill="currentColor" /></span><small>From our wonderful customers</small></div></div></Reveal>
          <div className="testimonial-grid">
            <Reveal className="testimonial-card testimonial-card--featured">
              <span className="quote-mark">“</span>
              <blockquote>It wasn’t just a frame — it was my parents’ whole anniversary story in one place. The preview made everything so easy, and the finished piece made my mum cry happy tears.</blockquote>
              <div><strong>Mahnoor A.</strong><span>Gifted the Kinfolk Storyboard · Lahore</span></div>
            </Reveal>
            <Reveal className="testimonial-card" delay={0.08}>
              <div className="testimonial-card__stars"><Star size={13} fill="currentColor" /><Star size={13} fill="currentColor" /><Star size={13} fill="currentColor" /><Star size={13} fill="currentColor" /><Star size={13} fill="currentColor" /></div>
              <blockquote>“The oak grain is even more beautiful in person. They helped me fix an old photo and treated it with so much care.”</blockquote>
              <div><strong>Sana K.</strong><span>The Heritage Frame · Islamabad</span></div>
            </Reveal>
            <Reveal className="testimonial-card" delay={0.16}>
              <div className="testimonial-card__stars"><Star size={13} fill="currentColor" /><Star size={13} fill="currentColor" /><Star size={13} fill="currentColor" /><Star size={13} fill="currentColor" /><Star size={13} fill="currentColor" /></div>
              <blockquote>“Ordered an Aura frame for our anniversary. The warm glow, the little note, the packaging — every detail felt so personal.”</blockquote>
              <div><strong>Hira & Daniyal</strong><span>Aura Glow Frame · Rawalpindi</span></div>
            </Reveal>
          </div>
        </div>
      </section>

      <section className="section portfolio-section">
        <div className="container">
          <Reveal className="portfolio-card">
            <div className="portfolio-card__visual" aria-hidden="true">
              <div className="portfolio-book portfolio-book--back" />
              <div className="portfolio-book">
                <div className="portfolio-book__brand">Rida <span>PHOTO STUDIO</span></div>
                <img src="/images/frame-noor.webp" alt="" />
                <small>THE 2026 COLLECTION</small>
                <strong>Your Memories,<br /><em>Beautifully Framed.</em></strong>
              </div>
            </div>
            <div className="portfolio-card__copy">
              <span className="eyebrow">A little inspiration, to keep</span>
              <h2>Take our collection<br /><em>with you.</em></h2>
              <p>Browse all our signature designs, sizes and starting prices in a beautifully curated PDF — perfect for planning a gift or sharing with someone special.</p>
              <ul><li><Check size={14} /> {activeProducts.length} signature designs & custom options</li><li><Check size={14} /> Size guide, care notes & ordering steps</li></ul>
              <PortfolioButton className="button button--dark" label="Download the 2026 portfolio" />
              <small className="portfolio-card__meta">PDF · Instant download · No email required</small>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="home-closing">
        <div className="container home-closing__inner">
          <span className="eyebrow eyebrow--light">Some moments deserve more than a camera roll</span>
          <h2>Which memory will<br /><em>you frame first?</em></h2>
          <div><Link to="/studio" className="button button--cream">Create your frame <ArrowRight size={17} /></Link><Link to="/contact" className="button button--ghost-light"><MessageCircle size={16} /> Ask our designer</Link></div>
        </div>
      </section>
    </>
  );
}
