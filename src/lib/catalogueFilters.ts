import type { Product } from '../types';
import { getStartingPrice } from './pricing';

export const PRICE_FILTERS = ['all', 'under-3000', '3000-4500', 'over-4500'] as const;
export const SORT_OPTIONS = ['featured', 'price-low', 'price-high', 'rating', 'name'] as const;

export interface CatalogueFilters {
  category: string;
  occasion: string;
  price: typeof PRICE_FILTERS[number];
  sort: typeof SORT_OPTIONS[number];
  query: string;
  savedOnly: boolean;
}

export function parseCatalogueFilters(params: URLSearchParams, categories: string[], occasions: string[]): CatalogueFilters {
  const requestedCategory = params.get('category');
  const requestedOccasion = params.get('occasion');
  const requestedPrice = params.get('price') as CatalogueFilters['price'];
  const requestedSort = params.get('sort') as CatalogueFilters['sort'];
  return {
    category: requestedCategory && categories.includes(requestedCategory) ? requestedCategory : 'All frames',
    occasion: requestedOccasion && occasions.includes(requestedOccasion) ? requestedOccasion : 'All occasions',
    price: PRICE_FILTERS.includes(requestedPrice) ? requestedPrice : 'all',
    sort: SORT_OPTIONS.includes(requestedSort) ? requestedSort : 'featured',
    query: (params.get('q') ?? '').slice(0, 80),
    savedOnly: params.get('saved') === '1',
  };
}

export function catalogueSearchParams(filters: CatalogueFilters) {
  const params = new URLSearchParams();
  if (filters.category !== 'All frames') params.set('category', filters.category);
  if (filters.occasion !== 'All occasions') params.set('occasion', filters.occasion);
  if (filters.price !== 'all') params.set('price', filters.price);
  if (filters.sort !== 'featured') params.set('sort', filters.sort);
  if (filters.query.trim()) params.set('q', filters.query.trimStart().slice(0, 80));
  if (filters.savedOnly) params.set('saved', '1');
  return params;
}

export function productMatchesQuery(product: Product, query: string) {
  const priceMatch = query.match(/\bunder\s*(?:(?:rs\.?|pkr)\s*)?([\d,]+)/i);
  if (priceMatch) {
    const ceiling = Number(priceMatch[1].replaceAll(',', ''));
    if (!Number.isFinite(ceiling) || getStartingPrice(product) >= ceiling) return false;
  }
  const needle = query.replace(priceMatch?.[0] ?? '', '').trim().toLocaleLowerCase();
  return !needle || [product.name, product.tagline, product.description, product.category, ...product.occasions, ...product.features, ...product.finishes.map((finish) => `${finish.name} ${finish.texture ?? ''}`)].join(' ').toLocaleLowerCase().includes(needle);
}

export function filterAndSortProducts(products: Product[], shortlist: string[], filters: CatalogueFilters) {
  const list = products.filter((product) => {
    const startingPrice = getStartingPrice(product);
    if (filters.category !== 'All frames' && product.category !== filters.category) return false;
    if (filters.occasion !== 'All occasions' && !product.occasions.includes(filters.occasion)) return false;
    if (filters.savedOnly && !shortlist.includes(product.id)) return false;
    if (filters.price === 'under-3000' && startingPrice >= 3000) return false;
    if (filters.price === '3000-4500' && (startingPrice < 3000 || startingPrice > 4500)) return false;
    if (filters.price === 'over-4500' && startingPrice <= 4500) return false;
    if (!productMatchesQuery(product, filters.query)) return false;
    return true;
  });
  return [...list].sort((a, b) => {
    if (filters.sort === 'price-low') return getStartingPrice(a) - getStartingPrice(b);
    if (filters.sort === 'price-high') return getStartingPrice(b) - getStartingPrice(a);
    if (filters.sort === 'rating') return b.rating - a.rating || b.reviews - a.reviews;
    if (filters.sort === 'name') return a.name.localeCompare(b.name);
    return Number(b.featured) - Number(a.featured) || b.reviews - a.reviews;
  });
}
