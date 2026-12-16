import type { FrameConfiguration, Product } from '../types';

export const GIFT_WRAP_PRICE = 350;

export function getStartingSize(product: Product) {
  return product.sizes.reduce((lowest, size) => size.price < lowest.price ? size : lowest, product.sizes[0]);
}

export function getMinimumFinishPrice(product: Product) {
  return Math.min(...product.finishes.map((finish) => Math.max(0, finish.price)));
}

export function getStartingPrice(product: Product) {
  const size = getStartingSize(product);
  return (size?.price ?? product.basePrice) + getMinimumFinishPrice(product);
}

export function getSizeStartingPrice(product: Product, sizeId?: string) {
  const size = product.sizes.find((item) => item.id === sizeId) ?? getStartingSize(product);
  return size.price + getMinimumFinishPrice(product);
}

export function calculateFramePrice(product: Product, config: Pick<FrameConfiguration, 'sizeId' | 'finishId' | 'giftWrap' | 'quantity'>) {
  const size = product.sizes.find((item) => item.id === config.sizeId) ?? product.sizes[0];
  const finish = product.finishes.find((item) => item.id === config.finishId) ?? product.finishes[0];
  if (!size || !finish) throw new Error('This frame needs at least one valid size and finish.');
  const quantity = Math.max(1, Math.min(20, Math.round(config.quantity) || 1));
  const giftWrapPrice = config.giftWrap ? GIFT_WRAP_PRICE : 0;
  const unitPrice = size.price + finish.price + giftWrapPrice;
  return {
    size,
    finish,
    quantity,
    framePrice: size.price,
    finishPrice: finish.price,
    giftWrapPrice,
    unitPrice,
    total: unitPrice * quantity,
  };
}
