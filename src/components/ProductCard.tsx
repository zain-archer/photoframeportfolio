import { memo } from 'react';
import { ArrowUpRight, Heart, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatPrice } from '../data/products';
import { useStudio } from '../context/StudioContext';
import { useStudioUIActions } from '../context/StudioUIContext';
import { getStartingPrice } from '../lib/pricing';
import { getProductLayout } from '../lib/productDesign';
import type { Product } from '../types';

export const ProductCard = memo(function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const { shortlist, toggleShortlist } = useStudio();
  const { setQuickViewId } = useStudioUIActions();
  const saved = shortlist.includes(product.id);

  return (
    <article className="product-card">
      <div className="product-card__media">
        <button className="product-card__image-link" type="button" onClick={() => setQuickViewId(product.id)} aria-label={`Quick view ${product.name}`}>
          <img src={product.image} alt={`${product.name} — personalised photo frame`} className={`image-fit-${getProductLayout(product).imageFit}`} loading={priority ? 'eager' : 'lazy'} decoding="async" />
        </button>
        {product.badge && <span className="product-card__badge">{product.badge}</span>}
        <button
          className={`icon-button product-card__heart${saved ? ' is-saved' : ''}`}
          type="button"
          onClick={() => toggleShortlist(product.id)}
          aria-label={saved ? `Remove ${product.name} from shortlist` : `Save ${product.name} to shortlist`}
          aria-pressed={saved}
        >
          <Heart size={18} fill={saved ? 'currentColor' : 'none'} />
        </button>
        <Link className="product-card__personalise" to={`/studio?product=${product.id}`}>
          Personalise this frame <ArrowUpRight size={16} />
        </Link>
      </div>
      <div className="product-card__info">
        <div>
          <button type="button" className="product-card__title" onClick={() => setQuickViewId(product.id)}>{product.name}</button>
          <p>{product.tagline}</p>
        </div>
        <div className="product-card__meta">
          {product.reviews > 0 ? <span className="product-card__rating"><Star size={12} fill="currentColor" /> {product.rating.toFixed(1)} <span>({product.reviews})</span></span> : <span className="product-card__new">New to the studio</span>}
          <div className="product-card__swatches" aria-label={`${product.finishes.length} available finishes`}>
            {product.finishes.slice(0, 4).map((finish) => <i key={finish.id} style={{ backgroundColor: finish.hex }} title={finish.name} />)}
          </div>
        </div>
        <div className="product-card__price">From {formatPrice(getStartingPrice(product))}</div>
        <Link className="product-card__mobile-action" to={`/studio?product=${product.id}`}>Personalise <ArrowUpRight size={13} /></Link>
      </div>
    </article>
  );
});
