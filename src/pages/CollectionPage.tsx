import { useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, Heart, RotateCcw, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { PortfolioButton } from '../components/PortfolioButton';
import { ProductCard } from '../components/ProductCard';
import { Reveal } from '../components/Reveal';
import { useStudio } from '../context/StudioContext';
import { CATEGORIES } from '../data/products';
import { catalogueSearchParams, filterAndSortProducts, parseCatalogueFilters, type CatalogueFilters } from '../lib/catalogueFilters';

export function CollectionPage() {
  const { activeProducts, shortlist } = useStudio();
  const [params, setParams] = useSearchParams();
  const occasions = useMemo(() => ['All occasions', ...Array.from(new Set(activeProducts.flatMap((product) => product.occasions))).sort()], [activeProducts]);
  const filters = useMemo(() => parseCatalogueFilters(params, CATEGORIES, occasions), [params, occasions]);
  const { category, occasion, price, sort, query, savedOnly } = filters;
  const [filtersOpen, setFiltersOpen] = useState(() => Boolean(params.get('occasion') || params.get('price') || params.get('sort')));
  const filtered = useMemo(() => filterAndSortProducts(activeProducts, shortlist, filters), [activeProducts, shortlist, filters]);

  const updateFilter = <K extends keyof CatalogueFilters>(key: K, value: CatalogueFilters[K], replace = false) => {
    setParams(catalogueSearchParams({ ...filters, [key]: value }), { replace });
  };
  const hasFilters = category !== 'All frames' || occasion !== 'All occasions' || price !== 'all' || Boolean(query) || savedOnly;
  const advancedCount = Number(occasion !== 'All occasions') + Number(price !== 'all') + Number(savedOnly);
  const reset = () => setParams(new URLSearchParams());

  return (
    <>
      <section className="catalogue-hero">
        <div className="container catalogue-hero__inner">
          <div>
            <span className="eyebrow">The Rida Photo Studio collection · 2026</span>
            <h1>Pieces with a<br /><em>personal touch.</em></h1>
          </div>
          <div className="catalogue-hero__side">
            <p>Considered designs, honest materials and endless ways to make them yours. Every piece includes a premium print of your photograph.</p>
            <PortfolioButton className="text-link text-link--arrow" label="Download the full catalogue" />
          </div>
        </div>
      </section>

      <div className="catalogue-toolbar-wrap">
        <div className="container catalogue-toolbar">
          <div className="category-tabs" role="group" aria-label="Filter by frame category">
            {CATEGORIES.map((item) => (
              <button type="button" aria-pressed={category === item} className={category === item ? 'active' : ''} key={item} onClick={() => updateFilter('category', item)}>{item}</button>
            ))}
          </div>
          <div className="catalogue-controls">
            <label className="catalogue-search"><Search size={16} /><input maxLength={80} value={query} onChange={(event) => updateFilter('query', event.target.value, true)} placeholder="Search frames…" aria-label="Search frames" />{query && <button type="button" onClick={() => updateFilter('query', '', true)} aria-label="Clear search"><X size={14} /></button>}</label>
            <button type="button" className={`filter-toggle${filtersOpen || advancedCount ? ' active' : ''}`} onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen} aria-controls="catalogue-filters"><SlidersHorizontal size={16} /> Filters{advancedCount > 0 && <span className="filter-count">{advancedCount}</span>} <ChevronDown size={14} /></button>
            <button type="button" className={`saved-filter${savedOnly ? ' active' : ''}`} onClick={() => updateFilter('savedOnly', !savedOnly)} aria-pressed={savedOnly} aria-label={`Saved ${shortlist.length} ${shortlist.length === 1 ? 'frame' : 'frames'} — ${savedOnly ? 'show all frames' : 'filter shortlist'}`}><Heart size={16} fill={savedOnly ? 'currentColor' : 'none'} aria-hidden="true" /> <span className="saved-filter__label">Saved</span> <span className="saved-filter__count">{shortlist.length}</span> <span className="sr-only">{shortlist.length === 1 ? 'frame' : 'frames'}</span></button>
          </div>
          <div className={`catalogue-filter-row${filtersOpen ? ' is-open' : ''}`} id="catalogue-filters" aria-hidden={!filtersOpen} inert={!filtersOpen}>
            <div className="filter-selects">
              <label><span>Occasion</span><select value={occasion} onChange={(event) => updateFilter('occasion', event.target.value)}>{occasions.map((item) => <option key={item}>{item}</option>)}</select><ChevronDown size={14} /></label>
              <label><span>Starting price</span><select value={price} onChange={(event) => updateFilter('price', event.target.value as CatalogueFilters['price'])}><option value="all">Any price</option><option value="under-3000">Under Rs. 3,000</option><option value="3000-4500">Rs. 3,000 – Rs. 4,500</option><option value="over-4500">Above Rs. 4,500</option></select><ChevronDown size={14} /></label>
              {hasFilters && <button type="button" className="reset-filters" onClick={reset}><RotateCcw size={13} /> Reset all</button>}
            </div>
            <label className="sort-select"><span>Sort by</span><select value={sort} onChange={(event) => updateFilter('sort', event.target.value as CatalogueFilters['sort'])}><option value="featured">Featured</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="rating">Highest rated</option><option value="name">Name: A–Z</option></select><ChevronDown size={14} /></label>
          </div>
        </div>
      </div>

      <section className="catalogue-results section--cream">
        <div className="container">
          <div className="results-meta" aria-live="polite"><p><strong>{filtered.length}</strong> {filtered.length === 1 ? 'thoughtful piece' : 'thoughtful pieces'}{category !== 'All frames' && <> in <em>{category}</em></>}</p><span>All prices include your photo print</span></div>
          {filtered.length ? (
            <div className="product-grid product-grid--three">
              {filtered.map((product, index) => <Reveal key={product.id} delay={(index % 3) * 0.05}><ProductCard product={product} priority={index < 3} /></Reveal>)}
            </div>
          ) : (
            <div className="empty-state catalogue-empty">
              <span className="empty-state__icon"><Search size={25} /></span>
              <h2>{savedOnly && !shortlist.length ? 'Your shortlist is waiting.' : 'Let’s try another angle.'}</h2>
              <p>{savedOnly && !shortlist.length ? 'Save a frame with the heart button, then return here to compare your favourites.' : 'No pieces match those filters just yet. Clear a filter or tell us what you have in mind — bespoke is our favourite word.'}</p>
              <button type="button" className="button button--dark" onClick={reset}>Show all frames</button>
            </div>
          )}
        </div>
      </section>

      <section className="section bespoke-cta-section">
        <div className="container bespoke-cta">
          <div className="bespoke-cta__icon"><Sparkles size={25} /></div>
          <div><span className="eyebrow">Something one-of-a-kind?</span><h2>Have a different idea in mind?</h2><p>Send us a photo, a Pinterest screenshot, or simply a feeling. We’ll help turn it into a piece that’s entirely yours.</p></div>
          <Link to="/contact" className="button button--outline">Let’s create together <ArrowRight size={16} /></Link>
        </div>
      </section>
    </>
  );
}
