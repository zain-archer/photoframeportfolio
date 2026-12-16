const requestedMode = import.meta.env.VITE_APP_MODE?.trim().toLowerCase();

export const APP_MODE = requestedMode === 'production' ? 'production' : 'demo';
export const IS_DEMO_MODE = APP_MODE === 'demo';
export const NEWSLETTER_ENDPOINT = import.meta.env.VITE_NEWSLETTER_ENDPOINT?.trim() ?? '';

export const STORAGE_KEYS = {
  products: 'rps-products-v1',
  shortlist: 'rps-shortlist-v1',
  orders: 'rps-orders-v1',
  settings: 'rps-settings-v1',
  newsletter: 'rps-newsletter',
  adminSession: 'rps-admin-auth',
} as const;
