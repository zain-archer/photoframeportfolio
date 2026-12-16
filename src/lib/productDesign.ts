import type { FrameConfiguration, MountStyle, PhotoLayout, Product, ProductDesign } from '../types';

export const DEFAULT_PRODUCT_DESIGN: ProductDesign = {
  photoLayout: 'single',
  profile: 'classic',
  defaultMat: 'ivory',
  supportsMount: true,
  imageFit: 'cover',
};

const photoLayouts: PhotoLayout[] = ['single', 'duo', 'grid-four'];
const mountStyles: MountStyle[] = ['ivory', 'white', 'sand', 'none'];

/** Migrate early browser/catalogue records that predate explicit design metadata. */
export function normaliseProductDesign(value: unknown, legacyId = '', category = ''): ProductDesign {
  const candidate = value && typeof value === 'object' ? value as Partial<ProductDesign> : {};
  let legacyLayout: PhotoLayout = category === 'Story Collages' ? 'grid-four' : 'single';
  if (legacyId === 'kinfolk-story') legacyLayout = 'grid-four';
  if (legacyId === 'vows-in-verse') legacyLayout = 'duo';

  const profile = ['classic', 'slim', 'arch', 'glow'].includes(String(candidate.profile))
    ? candidate.profile as ProductDesign['profile']
    : legacyId === 'noor-arch'
      ? 'arch'
      : legacyId === 'aura-glow'
        ? 'glow'
        : legacyId === 'midnight-gallery'
          ? 'slim'
          : 'classic';

  return {
    photoLayout: photoLayouts.includes(candidate.photoLayout as PhotoLayout) ? candidate.photoLayout as PhotoLayout : legacyLayout,
    profile,
    defaultMat: mountStyles.includes(candidate.defaultMat as MountStyle)
      ? candidate.defaultMat as MountStyle
      : legacyId === 'aura-glow' || profile === 'glow' ? 'none' : 'ivory',
    supportsMount: typeof candidate.supportsMount === 'boolean' ? candidate.supportsMount : profile !== 'glow' && legacyId !== 'aura-glow',
    imageFit: candidate.imageFit === 'contain' || candidate.imageFit === 'cover'
      ? candidate.imageFit
      : legacyId === 'midnight-gallery' ? 'contain' : 'cover',
  };
}

export function photoCountForLayout(layout: PhotoLayout) {
  if (layout === 'grid-four') return 4;
  if (layout === 'duo') return 2;
  return 1;
}

export function getProductLayout(product: Product) {
  const design = normaliseProductDesign(product.design, product.id, product.category);
  const count = photoCountForLayout(design.photoLayout);
  const columns = count === 1 ? 1 : 2;
  return {
    ...design,
    count,
    columns,
    rows: Math.ceil(count / columns),
    slim: design.profile === 'slim' || design.profile === 'arch',
  };
}

export function photoCountForProduct(product: Product) {
  return getProductLayout(product).count;
}

export interface PhysicalSize {
  width: number;
  height: number;
}

/** Parse outer frame dimensions into oriented inches. */
export function parsePhysicalSize(dimensions: string, orientation: Product['orientation']): PhysicalSize | null {
  const match = dimensions.trim().match(/(\d+(?:\.\d+)?)\s*(?:×|x|\*)\s*(\d+(?:\.\d+)?)\s*(cm|mm|in|inch|inches|")?/i);
  if (!match || match.index !== 0) return null;
  let first = Number(match[1]);
  let second = Number(match[2]);
  if (!Number.isFinite(first) || !Number.isFinite(second) || first <= 0 || second <= 0 || first > 100 || second > 100) return null;
  const unit = match[3]?.toLowerCase();
  if (unit === 'cm') { first /= 2.54; second /= 2.54; }
  if (unit === 'mm') { first /= 25.4; second /= 25.4; }
  if (orientation === 'landscape') return { width: Math.max(first, second), height: Math.min(first, second) };
  if (orientation === 'portrait') return { width: Math.min(first, second), height: Math.max(first, second) };
  return { width: first, height: second };
}

type GeometryConfig = Pick<FrameConfiguration, 'sizeId' | 'mat' | 'caption'>;

/**
 * One physical construction model for DOM preview, crop limits, Canvas PDF and DPI.
 * Canonical units keep a consistent on-screen size; dividing by `scale` returns inches.
 */
export function getFrameGeometry(product: Product, config: GeometryConfig, dimensionsOverride?: string) {
  const layout = getProductLayout(product);
  const selectedSize = product.sizes.find((size) => size.id === config.sizeId) ?? product.sizes[0];
  const parsed = parsePhysicalSize(dimensionsOverride ?? selectedSize?.dimensions ?? '', product.orientation);
  const physicalOuter = parsed ?? (product.orientation === 'landscape'
    ? { width: 6.9, height: 5.35 }
    : product.orientation === 'square' ? { width: 5.8, height: 5.8 } : { width: 5.3, height: 6.9 });
  const canonicalSize = product.orientation === 'square' ? 580 : 690;
  const scale = canonicalSize / (product.orientation === 'landscape' ? physicalOuter.width : physicalOuter.height);
  const outerW = physicalOuter.width * scale;
  const outerH = physicalOuter.height * scale;
  const borderInches = layout.slim ? 0.22 : 0.42;
  const matInches = config.mat === 'none' || !layout.supportsMount ? 0.08 : 0.72;
  const captionInches = config.caption.trim() ? 0.48 : 0;
  const archExtraInches = layout.profile === 'arch' ? 0.18 : 0;
  const gapInches = layout.count > 1 ? 0.14 : 0;
  const border = borderInches * scale;
  const mat = matInches * scale;
  const caption = captionInches * scale;
  const archExtra = archExtraInches * scale;
  const gap = gapInches * scale;
  const photoW = Math.max(1, outerW - (border + mat) * 2);
  const photoH = Math.max(1, outerH - (border + mat) * 2 - caption - archExtra);
  const width = Math.max(1, (photoW - gap * (layout.columns - 1)) / layout.columns);
  const height = Math.max(1, (photoH - gap * (layout.rows - 1)) / layout.rows);
  return {
    outerW, outerH, border, mat, caption, gap, archExtra, photoW, photoH, width, height, scale,
    physicalOuter,
    physicalWidth: width / scale,
    physicalHeight: height / scale,
    captionSerifSize: 0.25 * scale,
    captionModernSize: 0.17 * scale,
  };
}

export function getCanonicalCellSize(product: Product, config: FrameConfiguration) {
  const { width, height } = getFrameGeometry(product, config);
  return { width, height };
}
