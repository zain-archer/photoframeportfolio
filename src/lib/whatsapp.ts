import type { Order, Product, StudioSettings } from '../types';
import { formatPrice } from '../data/products';
import { getSizeStartingPrice, getStartingPrice } from './pricing';
import { formatWhatsApp, isValidWhatsApp, normaliseWhatsApp } from './contact';

export { formatWhatsApp, isValidWhatsApp, normaliseWhatsApp } from './contact';

export type WhatsAppResult =
  | { status: 'opened'; url: string }
  | { status: 'blocked'; url: string }
  | { status: 'unconfigured' };

export function whatsappUrl(settings: Pick<StudioSettings, 'whatsapp'>, message: string) {
  const number = normaliseWhatsApp(settings.whatsapp);
  if (!isValidWhatsApp(number)) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export function openWhatsApp(settings: Pick<StudioSettings, 'whatsapp'>, message: string): WhatsAppResult {
  const url = whatsappUrl(settings, message);
  if (!url) return { status: 'unconfigured' };
  const popup = window.open(url, '_blank');
  if (!popup) return { status: 'blocked', url };
  try { popup.opener = null; } catch { /* Cross-origin windows can reject direct opener access. */ }
  return { status: 'opened', url };
}

export function emailHandoffUrl(email: string, subject: string, message: string) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return null;
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
}

export function productEnquiryMessage(product: Product, sizeId?: string) {
  const size = product.sizes.find((item) => item.id === sizeId);
  const price = size ? getSizeStartingPrice(product, size.id) : getStartingPrice(product);
  return [
    'Hello Rida Photo Studio! ✨',
    '',
    `I’d love to know more about *${product.name}*${size ? ` in *${size.label} · ${size.dimensions}*` : ''} (from ${formatPrice(price)}).`,
    'Could you help me choose the right finish and crop for my photo?',
    '',
    '— Sent from the Rida Photo Studio catalogue',
  ].join('\n');
}

export function shortlistEnquiryMessage(products: Product[]) {
  return [
    'Hello Rida Photo Studio! 🤎',
    '',
    'I’ve shortlisted these pieces:',
    ...products.map((item, index) => `${index + 1}. *${item.name}* — from ${formatPrice(getStartingPrice(item))}`),
    '',
    'Could you help me choose the right one for my photos and occasion?',
  ].join('\n');
}

function photoInstruction(order: Order) {
  const count = order.design?.photos.length ?? 1;
  if (order.photoPreparation === 'ready-to-attach') {
    return `📎 I prepared ${count === 1 ? 'my photo' : `all ${count} photos`} in the design studio and will attach the original ${count === 1 ? 'image' : 'images in slot order'} here in WhatsApp.`;
  }
  if (order.photoPreparation === 'partial') return '📎 Some design slots still use samples. I’ll attach all original photos here in slot order.';
  return '📎 I’ll share my photo here so you can help me with the design.';
}

export function orderMessage(order: Order) {
  const lines = [
    'Hello Rida Photo Studio! I’d like to confirm this custom frame request. 🤎',
    '',
    `*Request reference:* ${order.id}`,
    `*Design:* ${order.productName}`,
    `*Size:* ${order.size}`,
    `*Finish:* ${order.finish}`,
    `*Mount:* ${order.mat}`,
    `*Photo style:* ${order.photoFilter}`,
  ];
  if (order.caption) lines.push(`*Personal caption:* “${order.caption}” (${order.captionFont === 'modern' ? 'clean modern' : 'timeless serif'})`);
  lines.push(`*Gift wrapping:* ${order.giftWrap ? 'Yes, please' : 'No'}`);
  if (order.giftWrap && order.giftNote) lines.push(`*Gift note:* “${order.giftNote}”`);
  lines.push(
    `*Quantity:* ${order.quantity}`,
    `*Estimated total:* ${formatPrice(order.total)} (delivery confirmed separately)`,
    '',
    `*Name:* ${order.customerName || 'To be shared in chat'}`,
  );
  if (order.customerPhone) lines.push(`*Phone:* ${order.customerPhone}`);
  if (order.city) lines.push(`*Delivery city:* ${order.city}`);
  if (order.design?.photos.length) {
    lines.push('', '*Photo placement guide:*');
    order.design.photos.forEach((photo) => {
      if (photo.isSample) {
        lines.push(`• Photo ${photo.slot}: original to be attached`);
        return;
      }
      const { zoom, rotation, x, y } = photo.transform;
      lines.push(`• Photo ${photo.slot}: ${photo.fileName} · zoom ${Math.round(zoom * 100)}% · rotate ${rotation}° · position X ${x >= 0 ? '+' : ''}${Math.round(x)} / Y ${y >= 0 ? '+' : ''}${Math.round(y)}`);
    });
  }
  lines.push(
    '',
    photoInstruction(order),
    '',
    'Please confirm receipt and share my complimentary design proof before crafting. Thank you!',
  );
  return lines.join('\n');
}

export function studioEnquiryMessage(input: { id?: string; name: string; contact: string; topic: string; message: string }) {
  return [
    'Hello Rida Photo Studio! 🤎',
    '',
    ...(input.id ? [`*Enquiry reference:* ${input.id}`] : []),
    `*Name:* ${input.name}`,
    `*Reply details:* ${input.contact || 'Via this WhatsApp chat'}`,
    `*I’d love help with:* ${input.topic}`,
    '',
    input.message,
    '',
    '— Prepared on the Rida Photo Studio website',
  ].join('\n');
}

export function whatsappDisplay(settings: StudioSettings) {
  return settings.whatsapp ? formatWhatsApp(settings.whatsapp) : 'WhatsApp setup required';
}
