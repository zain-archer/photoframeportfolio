import type {
  Finish,
  FrameConfiguration,
  FrameSize,
  Order,
  OrderDesign,
  OrderPhotoSpec,
  OrderStatus,
  OrderType,
  PhotoTransform,
  Product,
  StudioSettings,
} from '../types';
import { isValidEmail, isValidWhatsApp, normaliseInstagram, normaliseWhatsApp } from './contact';
import { getPhysicalAperture, normaliseRotation, parsePhysicalSize } from './frameGeometry';
import { getStartingPrice } from './pricing';
import { normaliseProductDesign } from './productDesign';

export const BACKUP_VERSION = 2;
const ORDER_STATUSES: OrderStatus[] = ['Pending handoff', 'New', 'Contacted', 'In production', 'Completed', 'Cancelled'];
const ORDER_TYPES: OrderType[] = ['Custom order', 'Product enquiry', 'Shortlist enquiry', 'Studio enquiry'];

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function text(value: unknown, max = 300, fallback = '') {
  return typeof value === 'string'
    ? value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max)
    : fallback;
}

function finiteNumber(value: unknown, min: number, max: number, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

export function isSafeImageSource(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 2_000_000 || /[\u0000-\u001F]/.test(value)) return false;
  const source = value.trim();
  if (/^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(source)) return true;
  if (/^\/(?!\/)[^\s?#]*(?:\?[^\s#]*)?$/.test(source) && !source.includes('..')) return true;
  try {
    const url = new URL(source);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

function parseFinish(value: unknown): Finish | null {
  const item = record(value);
  if (!item) return null;
  const id = text(item.id, 50);
  const name = text(item.name, 80);
  const hex = text(item.hex, 7);
  if (!id || !name || !/^#[0-9a-fA-F]{6}$/.test(hex) || typeof item.price !== 'number' || !Number.isFinite(item.price) || item.price < 0) return null;
  return {
    id,
    name,
    hex,
    price: finiteNumber(item.price, 0, 1_000_000, 0),
    texture: item.texture === 'oak' || item.texture === 'walnut' || item.texture === 'none' ? item.texture : 'none',
  };
}

function parseSize(value: unknown): FrameSize | null {
  const item = record(value);
  if (!item) return null;
  const id = text(item.id, 60);
  const label = text(item.label, 80);
  const dimensions = text(item.dimensions, 60);
  if (!id || !label || !dimensions || typeof item.price !== 'number' || !Number.isFinite(item.price) || item.price <= 0) return null;
  return { id, label, dimensions, price: Math.round(finiteNumber(item.price, 1, 10_000_000, 1)) };
}

export function parseProduct(value: unknown, index = 0): Product | null {
  const item = record(value);
  if (!item || !Array.isArray(item.sizes) || !Array.isArray(item.finishes)) return null;
  const id = text(item.id, 100) || `restored-frame-${index + 1}`;
  const name = text(item.name, 120);
  const category = text(item.category, 80);
  const sizes = item.sizes.slice(0, 12).map(parseSize);
  const finishes = item.finishes.slice(0, 12).map(parseFinish);
  if (!name || !category || !sizes.length || !finishes.length || sizes.some((size) => !size) || finishes.some((finish) => !finish) || !isSafeImageSource(item.image)) return null;
  const validSizes = sizes as FrameSize[];
  const validFinishes = finishes as Finish[];
  if (new Set(validSizes.map((size) => size.id)).size !== validSizes.length || new Set(validFinishes.map((finish) => finish.id)).size !== validFinishes.length) return null;
  const orientation = item.orientation === 'landscape' || item.orientation === 'square' ? item.orientation : 'portrait';
  if (validSizes.some((size) => !parsePhysicalSize(size.dimensions, orientation))) return null;
  const product: Product = {
    id,
    name,
    shortName: text(item.shortName, 40, name.split(' ')[0]),
    tagline: text(item.tagline, 180),
    description: text(item.description, 1200),
    category,
    occasions: Array.isArray(item.occasions) ? item.occasions.slice(0, 20).map((entry) => text(entry, 60)).filter(Boolean) : [],
    image: item.image.trim(),
    basePrice: 0,
    compareAtPrice: typeof item.compareAtPrice === 'number' && Number.isFinite(item.compareAtPrice) && item.compareAtPrice > 0 ? item.compareAtPrice : undefined,
    badge: text(item.badge, 60) || undefined,
    rating: finiteNumber(item.rating, 0, 5, 5),
    reviews: Math.round(finiteNumber(item.reviews, 0, 1_000_000, 0)),
    leadTime: text(item.leadTime, 100, '3–5 working days'),
    active: typeof item.active === 'boolean' ? item.active : true,
    featured: typeof item.featured === 'boolean' ? item.featured : false,
    orientation,
    sizes: validSizes,
    finishes: validFinishes,
    features: Array.isArray(item.features) ? item.features.slice(0, 12).map((entry) => text(entry, 180)).filter(Boolean) : [],
    design: normaliseProductDesign(item.design, id, category),
  };
  product.basePrice = getStartingPrice(product) - Math.min(...product.finishes.map((finish) => finish.price));
  if (validSizes.some((size) => {
    const aperture = getPhysicalAperture(product, size.dimensions, product.design.supportsMount ? product.design.defaultMat : 'none', false);
    return !aperture || aperture.width < 0.75 || aperture.height < 0.75;
  })) return null;
  return product;
}

export function parseProducts(value: unknown): Product[] | null {
  if (!Array.isArray(value) || value.length > 500) return null;
  const products = value.map(parseProduct);
  if (products.some((product) => !product)) return null;
  const valid = products as Product[];
  return new Set(valid.map((product) => product.id)).size === valid.length ? valid : null;
}

function parseTransform(value: unknown): PhotoTransform {
  const item = record(value) ?? {};
  return {
    zoom: finiteNumber(item.zoom, 1, 2.5, 1),
    rotation: normaliseRotation(typeof item.rotation === 'number' ? item.rotation : 0),
    x: finiteNumber(item.x, -100, 100, 0),
    y: finiteNumber(item.y, -100, 100, 0),
  };
}

function parseConfiguration(value: unknown): FrameConfiguration | null {
  const item = record(value);
  if (!item) return null;
  const mat = ['ivory', 'white', 'sand', 'none'].includes(String(item.mat)) ? item.mat as FrameConfiguration['mat'] : 'ivory';
  const photoFilter = ['original', 'warm', 'monochrome'].includes(String(item.photoFilter)) ? item.photoFilter as FrameConfiguration['photoFilter'] : 'original';
  const productId = text(item.productId, 100);
  const sizeId = text(item.sizeId, 60);
  const finishId = text(item.finishId, 60);
  if (!productId || !sizeId || !finishId) return null;
  return {
    productId, sizeId, finishId, mat,
    caption: text(item.caption, 36),
    captionFont: item.captionFont === 'modern' ? 'modern' : 'serif',
    photoFilter,
    giftWrap: Boolean(item.giftWrap),
    giftNote: text(item.giftNote, 160),
    quantity: Math.round(finiteNumber(item.quantity, 1, 20, 1)),
  };
}

function parseDesign(value: unknown): OrderDesign | undefined {
  const item = record(value);
  if (!item) return undefined;
  const config = parseConfiguration(item.config);
  if (!config || !Array.isArray(item.photos)) return undefined;
  if (![1, 2, 4].includes(item.photos.length)) return undefined;
  const photos = item.photos.map((entry, index): OrderPhotoSpec | null => {
    const photo = record(entry);
    if (!photo) return null;
    return {
      slot: index + 1,
      fileName: text(photo.fileName, 180, `Photo ${index + 1}`),
      originalWidth: Math.round(finiteNumber(photo.originalWidth, 1, 100_000, 1)),
      originalHeight: Math.round(finiteNumber(photo.originalHeight, 1, 100_000, 1)),
      isSample: Boolean(photo.isSample),
      transform: parseTransform(photo.transform),
    };
  });
  if (photos.some((photo) => !photo)) return undefined;
  return { config, photos: photos as OrderPhotoSpec[] };
}

export function parseOrder(value: unknown): Order | null {
  const item = record(value);
  if (!item) return null;
  const id = text(item.id, 60);
  const productName = text(item.productName, 500);
  const createdAt = text(item.createdAt, 40);
  if (!id || !productName || !createdAt || Number.isNaN(Date.parse(createdAt))) return null;
  const demo = Boolean(item.demo);
  const requestedStatus = ORDER_STATUSES.includes(item.status as OrderStatus) ? item.status as OrderStatus : 'Pending handoff';
  const status = !demo && !Object.hasOwn(item, 'handoffState') && requestedStatus === 'New' ? 'Pending handoff' : requestedStatus;
  const customerEmail = text(item.customerEmail, 254);
  const phone = text(item.customerPhone, 40);
  const hasDesign = item.design !== undefined && item.design !== null;
  const design = parseDesign(item.design);
  if ((hasDesign && !design) || (design && design.config.productId !== text(item.productId, 300, 'consultation'))) return null;
  const preparation = item.photoPreparation === 'ready-to-attach' || item.photoPreparation === 'partial' || item.photoPreparation === 'not-provided'
    ? item.photoPreparation
    : item.hasPhoto === true ? 'ready-to-attach' : 'not-provided';
  return {
    id,
    createdAt: new Date(createdAt).toISOString(),
    customerName: text(item.customerName, 100),
    customerPhone: demo ? '' : phone,
    customerEmail: isValidEmail(customerEmail) ? customerEmail : undefined,
    preferredContact: item.preferredContact === 'whatsapp' || item.preferredContact === 'email' || item.preferredContact === 'either' ? item.preferredContact : undefined,
    city: text(item.city, 100),
    productId: text(item.productId, 300, 'consultation'),
    productName,
    size: text(item.size, 150, 'To be discussed'),
    finish: text(item.finish, 100, 'To be discussed'),
    mat: text(item.mat, 100, 'To be discussed'),
    caption: text(item.caption, 36),
    captionFont: item.captionFont === 'modern' ? 'modern' : item.captionFont === 'serif' ? 'serif' : undefined,
    photoFilter: text(item.photoFilter, 30, 'original'),
    giftWrap: Boolean(item.giftWrap),
    giftNote: text(item.giftNote, 160),
    enquiryMessage: text(item.enquiryMessage, 1500) || undefined,
    quantity: Math.round(finiteNumber(item.quantity, 1, 1000, 1)),
    total: Math.round(finiteNumber(item.total, 0, 1_000_000_000, 0)),
    photoPreparation: preparation,
    design,
    handoffState: item.handoffState === 'prepared' ? 'prepared' : 'opened',
    status,
    type: ORDER_TYPES.includes(item.type as OrderType) ? item.type as OrderType : 'Product enquiry',
    demo: demo || undefined,
  };
}

export function parseOrders(value: unknown): Order[] | null {
  if (!Array.isArray(value) || value.length > 5000) return null;
  const orders = value.map(parseOrder);
  if (orders.some((order) => !order)) return null;
  const valid = orders as Order[];
  return new Set(valid.map((order) => order.id)).size === valid.length ? valid : null;
}

export function parseSettings(value: unknown): StudioSettings | null {
  const item = record(value);
  if (!item) return null;
  const whatsapp = normaliseWhatsApp(text(item.whatsapp, 30));
  const email = text(item.email, 254);
  const instagram = text(item.instagram, 100);
  const normalisedInstagram = instagram ? normaliseInstagram(instagram) : '';
  if ((whatsapp && !isValidWhatsApp(whatsapp)) || (email && !isValidEmail(email)) || (instagram && !normalisedInstagram)) return null;
  return {
    whatsapp,
    email,
    instagram: normalisedInstagram,
    location: text(item.location, 160),
    deliveryNote: text(item.deliveryNote, 500),
  };
}

export function parseShortlist(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > 500 || value.some((item) => typeof item !== 'string')) return null;
  return [...new Set(value.map((item) => item.slice(0, 100)))];
}

export function validateBackup(value: unknown): { ok: true; data: { products: Product[]; orders: Order[]; settings: StudioSettings } } | { ok: false; error: string } {
  const backup = record(value);
  if (!backup || backup.brand !== 'Rida Photo Studio') return { ok: false, error: 'This is not a Rida Photo Studio backup.' };
  if (backup.version !== undefined && (typeof backup.version !== 'number' || backup.version < 1 || backup.version > BACKUP_VERSION)) {
    return { ok: false, error: 'This backup uses an unsupported version.' };
  }
  const products = parseProducts(backup.products);
  const orders = parseOrders(backup.orders);
  const settings = parseSettings(backup.settings);
  if (!products || !orders || !settings) return { ok: false, error: 'The backup contains invalid or incomplete catalogue, request, or contact data.' };
  return { ok: true, data: { products, orders, settings } };
}
