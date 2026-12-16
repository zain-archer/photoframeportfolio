import type { Order } from '../types';

export const DEFAULT_ORDERS: Order[] = [
  {
    id: 'RPS-D8K2A', createdAt: '2026-12-14T09:30:00.000Z', customerName: 'Noor Fatima', customerPhone: '', city: 'Islamabad',
    productId: 'heritage-oak', productName: 'The Heritage Frame', size: 'Classic · 8 × 10 in', finish: 'Natural oak', mat: 'Ivory mount',
    caption: 'home is wherever you are', captionFont: 'serif', photoFilter: 'original', giftWrap: false, giftNote: '', quantity: 1, total: 3650,
    photoPreparation: 'ready-to-attach', handoffState: 'opened', status: 'New', type: 'Custom order', demo: true,
  },
  {
    id: 'RPS-C7M4P', createdAt: '2026-12-13T14:15:00.000Z', customerName: 'Ahmed Raza', customerPhone: '', city: 'Lahore',
    productId: 'aura-glow', productName: 'Aura Glow Frame', size: 'Bedside · 6 × 8 in', finish: 'Dark walnut', mat: 'No mount',
    caption: 'A & S · 2021', captionFont: 'modern', photoFilter: 'warm', giftWrap: true, giftNote: 'Happy anniversary to my favourite person.', quantity: 1, total: 4850,
    photoPreparation: 'ready-to-attach', handoffState: 'opened', status: 'In production', type: 'Custom order', demo: true,
  },
  {
    id: 'RPS-B4Q9S', createdAt: '2026-12-11T11:00:00.000Z', customerName: 'Zara & Hamza', customerPhone: '', city: 'Rawalpindi',
    productId: 'vows-in-verse', productName: 'Vows in Verse', size: 'Duet · 10 × 12 in', finish: 'Soft ivory', mat: 'White mount',
    caption: 'Our beautiful beginning', captionFont: 'serif', photoFilter: 'original', giftWrap: true, giftNote: '', quantity: 1, total: 4200,
    photoPreparation: 'ready-to-attach', handoffState: 'opened', status: 'Completed', type: 'Custom order', demo: true,
  },
  {
    id: 'RPS-A2L6N', createdAt: '2026-12-10T16:45:00.000Z', customerName: 'Hira Shah', customerPhone: '', city: 'Karachi',
    productId: 'kinfolk-story', productName: 'Kinfolk Storyboard', size: 'Four stories · 12 × 16 in', finish: 'Dark walnut', mat: 'Ivory mount',
    caption: 'four generations, one love', captionFont: 'serif', photoFilter: 'monochrome', giftWrap: false, giftNote: '', quantity: 1, total: 5200,
    photoPreparation: 'not-provided', handoffState: 'opened', status: 'Contacted', type: 'Custom order', demo: true,
  },
];
