import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Search, X } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { useStudioUIActions, useStudioUIState } from '../context/StudioUIContext';
import { formatPrice } from '../data/products';
import { useOverlay } from '../hooks';
import { getStartingPrice } from '../lib/pricing';
import { productMatchesQuery } from '../lib/catalogueFilters';

export function SearchModal() {
  const { activeProducts } = useStudio();
  const { searchOpen } = useStudioUIState();
  const { setSearchOpen, setQuickViewId } = useStudioUIActions();
  const [query, setQuery] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  const close = () => { setSearchOpen(false); setQuery(''); };
  useOverlay(searchOpen, close, dialogRef);

  const results = useMemo(() => {
    if (!query.trim()) return activeProducts.slice(0, 4);
    return activeProducts.filter((product) => productMatchesQuery(product, query));
  }, [query, activeProducts]);

  const choose = (id: string) => {
    setQuickViewId(id);
    setQuery('');
  };

  return (
    <AnimatePresence>
      {searchOpen && (
        <motion.div ref={dialogRef} className="search-overlay" role="dialog" aria-modal="true" aria-label="Search the collection" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="container search-overlay__inner">
            <div className="search-overlay__top"><span className="eyebrow">Find your frame</span><button className="icon-button" type="button" onClick={close} aria-label="Close search"><X /></button></div>
            <div className="search-input-wrap"><Search size={26} /><input autoFocus maxLength={80} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by frame, moment or material…" aria-label="Search products" /><span aria-live="polite">{results.length} {results.length === 1 ? 'piece' : 'pieces'}</span></div>
            {!query && <div className="popular-searches"><span>Try:</span>{['Wedding', 'Family', 'Oak', 'Under Rs. 2,000'].map((item) => <button type="button" key={item} onClick={() => setQuery(item)}>{item}</button>)}</div>}
            <div className="search-results">
              <p className="search-results__label">{query ? `Results for “${query}”` : 'Most-loved pieces'}</p>
              {results.length ? results.map((product) => (
                <button type="button" className="search-result" key={product.id} onClick={() => choose(product.id)}>
                  <img src={product.image} alt="" loading="lazy" />
                  <span><strong>{product.name}</strong><small>{product.category} · From {formatPrice(getStartingPrice(product))}</small></span>
                  <ArrowUpRight size={20} />
                </button>
              )) : (
                <div className="empty-state"><h3>No frames found just yet.</h3><p>Try “wedding”, “wooden” or “family” — or ask us to create something bespoke.</p></div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
