export interface FrameSize {
  id: string;
  label: string;
  dimensions: string;
  price: number;
}

export interface Finish {
  id: string;
  name: string;
  hex: string;
  price: number;
  texture?: 'oak' | 'walnut' | 'none';
}

export type PhotoLayout = 'single' | 'duo' | 'grid-four';
export type FrameProfile = 'classic' | 'slim' | 'arch' | 'glow';
export type MountStyle = 'ivory' | 'white' | 'sand' | 'none';

export interface ProductDesign {
  photoLayout: PhotoLayout;
  profile: FrameProfile;
  defaultMat: MountStyle;
  supportsMount: boolean;
  imageFit: 'cover' | 'contain';
}

export interface Product {
  id: string;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  category: string;
  occasions: string[];
  image: string;
  basePrice: number;
  compareAtPrice?: number;
  badge?: string;
  rating: number;
  reviews: number;
  leadTime: string;
  active: boolean;
  featured: boolean;
  orientation: 'portrait' | 'landscape' | 'square';
  sizes: FrameSize[];
  finishes: Finish[];
  features: string[];
  design: ProductDesign;
}

export interface StudioSettings {
  whatsapp: string;
  email: string;
  instagram: string;
  location: string;
  deliveryNote: string;
}

export type OrderStatus = 'Pending handoff' | 'New' | 'Contacted' | 'In production' | 'Completed' | 'Cancelled';
export type OrderType = 'Custom order' | 'Product enquiry' | 'Shortlist enquiry' | 'Studio enquiry';

export interface PhotoTransform {
  zoom: number;
  rotation: number;
  x: number;
  y: number;
}

export interface OrderPhotoSpec {
  slot: number;
  fileName: string;
  originalWidth: number;
  originalHeight: number;
  isSample: boolean;
  transform: PhotoTransform;
}

export interface OrderDesign {
  config: FrameConfiguration;
  photos: OrderPhotoSpec[];
}

export type PhotoPreparation = 'ready-to-attach' | 'partial' | 'not-provided';
export type HandoffState = 'prepared' | 'opened';

export interface Order {
  id: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  preferredContact?: 'whatsapp' | 'email' | 'either';
  city: string;
  productId: string;
  productName: string;
  size: string;
  finish: string;
  mat: string;
  caption: string;
  captionFont?: 'serif' | 'modern';
  photoFilter: string;
  giftWrap: boolean;
  giftNote: string;
  enquiryMessage?: string;
  quantity: number;
  total: number;
  photoPreparation: PhotoPreparation;
  design?: OrderDesign;
  handoffState: HandoffState;
  status: OrderStatus;
  type: OrderType;
  demo?: boolean;
}

export interface FrameConfiguration {
  productId: string;
  sizeId: string;
  finishId: string;
  mat: MountStyle;
  caption: string;
  captionFont: 'serif' | 'modern';
  photoFilter: 'original' | 'warm' | 'monochrome';
  giftWrap: boolean;
  giftNote: string;
  quantity: number;
}
