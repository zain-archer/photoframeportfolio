export function normaliseWhatsApp(value: string) {
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = `92${digits.slice(1)}`;
  else if (digits.length === 10 && digits.startsWith('3')) digits = `92${digits}`;
  return digits;
}

export function isValidWhatsApp(value: string) {
  return /^[1-9]\d{9,14}$/.test(normaliseWhatsApp(value));
}

export function formatWhatsApp(value: string) {
  const digits = normaliseWhatsApp(value);
  if (!digits) return 'Not configured';
  if (digits.startsWith('92') && digits.length === 12) {
    return `+92 ${digits.slice(2, 5)} ${digits.slice(5)}`;
  }
  return `+${digits}`;
}

export function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim()) && value.length <= 254;
}

export function normaliseInstagram(value: string) {
  const trimmed = value.trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .replace(/^@/, '')
    .replace(/\/.*$/, '');
  return /^[a-zA-Z0-9._]{1,30}$/.test(trimmed) ? `@${trimmed}` : '';
}

export function instagramUrl(value: string) {
  const handle = normaliseInstagram(value);
  return handle ? `https://instagram.com/${handle.slice(1)}` : null;
}
