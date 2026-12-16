import type { jsPDF as JsPDF } from 'jspdf';
import { formatPrice } from '../data/products';
import type { FrameConfiguration, Order, PhotoTransform, Product, StudioSettings } from '../types';
import { formatWhatsApp, isValidWhatsApp } from './contact';
import { getCropMetrics } from './frameGeometry';
import { calculateFramePrice, getStartingPrice } from './pricing';
import { getFrameGeometry, getProductLayout } from './productDesign';
import { isRtlText, needsShapedPdfText } from './text';

export type { PhotoTransform } from '../types';

const IVORY = '#f7f3ec';
const ESPRESSO = '#2b211b';
const TAUPE = '#766b61';
const LINE = '#ded5c8';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    if (/^https?:\/\//.test(src) && !src.startsWith(window.location.origin)) image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('An image could not be loaded. Check the image URL and its CORS permissions.'));
    image.src = src;
  });
}

async function imageData(src: string, targetWidth: number, targetHeight: number, contain = false) {
  const image = await loadImage(src);
  const canvas = document.createElement('canvas');
  const ratio = targetWidth / targetHeight;
  canvas.width = Math.min(1200, Math.round(targetWidth * 2));
  canvas.height = Math.round(canvas.width / ratio);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');
  context.fillStyle = '#eee8de';
  context.fillRect(0, 0, canvas.width, canvas.height);
  const scale = contain
    ? Math.min(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight)
    : Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);
  return canvas.toDataURL('image/jpeg', 0.88);
}

function addImagePlaceholder(doc: JsPDF, x: number, y: number, width: number, height: number) {
  doc.setFillColor('#e8dfd2');
  doc.rect(x, y, width, height, 'F');
  doc.setDrawColor('#cbbba8');
  doc.line(x, y, x + width, y + height);
  doc.line(x + width, y, x, y + height);
  doc.setFillColor('#e8dfd2');
  doc.rect(x + width * 0.18, y + height / 2 - 11, width * 0.64, 22, 'F');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(TAUPE);
  doc.text('IMAGE UNAVAILABLE', x + width / 2, y + height / 2 + 3, { align: 'center' });
}

interface DynamicTextOptions {
  font?: 'times' | 'helvetica';
  style?: 'normal' | 'bold' | 'italic';
  size?: number;
  color?: string;
  lineHeight?: number;
  maxLines?: number;
  align?: 'left' | 'center' | 'right';
}

function ellipsizeLine(ctx: CanvasRenderingContext2D, value: string, maxWidth: number) {
  if (ctx.measureText(value).width <= maxWidth) return value;
  let result = value;
  while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) result = result.slice(0, -1);
  return `${result.trimEnd()}…`;
}

let arabicFonts: Promise<unknown> | null = null;
function ensureArabicFonts() {
  arabicFonts ??= Promise.all([
    import('@fontsource/noto-naskh-arabic/arabic-400.css'),
    import('@fontsource/noto-naskh-arabic/arabic-500.css'),
  ]);
  return arabicFonts;
}

/** Canvas text preserves Urdu/Arabic shaping and non-Latin glyphs that jsPDF's built-in fonts lack. */
async function shapedTextImage(text: string, maxWidth: number, options: DynamicTextOptions) {
  await ensureArabicFonts();
  const scale = 3;
  const size = (options.size ?? 10) * scale;
  const family = options.font === 'times'
    ? '"Cormorant Garamond", "Noto Naskh Arabic", Georgia, serif'
    : '"DM Sans", "Noto Naskh Arabic", Arial, sans-serif';
  const style = options.style === 'italic' ? 'italic ' : '';
  const weight = options.style === 'bold' ? '600 ' : '400 ';
  const font = `${style}${weight}${size}px ${family}`;
  await Promise.all([
    document.fonts.load(`400 ${size}px "Noto Naskh Arabic"`, text),
    document.fonts.load(font, text),
  ]);
  const measureCanvas = document.createElement('canvas');
  const measure = measureCanvas.getContext('2d');
  if (!measure) throw new Error('Canvas text is unavailable.');
  measure.font = font;
  const usableWidth = maxWidth * scale - 8;
  const lines: string[] = [];
  text.split('\n').forEach((paragraph) => {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (!words.length) { lines.push(''); return; }
    let line = '';
    words.forEach((word) => {
      const candidate = line ? `${line} ${word}` : word;
      if (measure.measureText(candidate).width <= usableWidth) { line = candidate; return; }
      if (line) lines.push(line);
      line = word;
      while (measure.measureText(line).width > usableWidth && line.length > 1) {
        let split = line.length - 1;
        while (split > 1 && measure.measureText(line.slice(0, split)).width > usableWidth) split -= 1;
        lines.push(line.slice(0, split));
        line = line.slice(split);
      }
    });
    if (line) lines.push(line);
  });
  const maxLines = options.maxLines ?? 20;
  const visible = lines.slice(0, maxLines);
  if (lines.length > maxLines && visible.length) visible[visible.length - 1] = ellipsizeLine(measure, visible[visible.length - 1], usableWidth);
  const lineHeight = size * (options.lineHeight ?? 1.35);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(maxWidth * scale));
  canvas.height = Math.max(1, Math.ceil(visible.length * lineHeight + 8));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas text is unavailable.');
  ctx.font = font;
  ctx.fillStyle = options.color ?? ESPRESSO;
  ctx.textBaseline = 'top';
  const rtl = isRtlText(text);
  ctx.direction = rtl ? 'rtl' : 'ltr';
  const align = options.align ?? (rtl ? 'right' : 'left');
  ctx.textAlign = align;
  const drawX = align === 'center' ? canvas.width / 2 : align === 'right' ? canvas.width - 4 : 4;
  visible.forEach((line, index) => ctx.fillText(line, drawX, 4 + index * lineHeight));
  return { data: canvas.toDataURL('image/png'), height: canvas.height / scale, lines: visible.length };
}

async function dynamicText(doc: JsPDF, value: string, x: number, baselineY: number, maxWidth: number, options: DynamicTextOptions = {}) {
  const text = value || '—';
  const font = options.font ?? 'helvetica';
  const style = options.style ?? 'normal';
  const size = options.size ?? 10;
  const lineHeight = options.lineHeight ?? 1.35;
  const color = options.color ?? ESPRESSO;
  if (needsShapedPdfText(text)) {
    const shaped = await shapedTextImage(text, maxWidth, { ...options, font, style, size, lineHeight, color });
    doc.addImage(shaped.data, 'PNG', x, baselineY - size * 1.05, maxWidth, shaped.height);
    return shaped.lines;
  }
  doc.setFont(font, style);
  doc.setFontSize(size);
  doc.setTextColor(color);
  const split = doc.splitTextToSize(text, maxWidth) as string[];
  const maxLines = options.maxLines ?? 20;
  const lines = split.slice(0, maxLines);
  if (split.length > maxLines && lines.length) {
    let last = lines[lines.length - 1];
    while (last.length > 1 && doc.getTextWidth(`${last}…`) > maxWidth) last = last.slice(0, -1);
    lines[lines.length - 1] = `${last.trimEnd()}…`;
  }
  doc.text(lines, x, baselineY, { lineHeightFactor: lineHeight, align: options.align ?? 'left', maxWidth });
  return lines.length;
}

function contactLines(settings: StudioSettings) {
  const lines: string[] = [];
  if (isValidWhatsApp(settings.whatsapp)) lines.push(`WhatsApp: ${formatWhatsApp(settings.whatsapp)}`);
  if (settings.email) lines.push(`Email: ${settings.email}`);
  if (settings.instagram) lines.push(`Instagram: ${settings.instagram}`);
  return lines.length ? lines : ['Studio contact details to be confirmed'];
}

function addPageFooter(doc: JsPDF, page: number, settings: StudioSettings) {
  doc.setDrawColor(LINE);
  doc.line(36, 800, 559, 800);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(TAUPE);
  doc.text('RIDA PHOTO STUDIO  ·  YOUR MEMORIES, BEAUTIFULLY FRAMED.', 36, 817);
  doc.text(`${settings.instagram || 'PERSONALISED FRAMES & GIFTS'}   |   ${String(page).padStart(2, '0')}`, 559, 817, { align: 'right', maxWidth: 250 });
}

function addPageBrand(doc: JsPDF) {
  doc.setFont('times', 'normal');
  doc.setFontSize(23);
  doc.setTextColor(ESPRESSO);
  doc.text('Rida', 36, 46);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.text('P H O T O   S T U D I O', 78, 45);
  doc.setDrawColor(LINE);
  doc.line(36, 62, 559, 62);
}

export interface PreviewPhoto {
  src: string;
  transform: PhotoTransform;
  custom?: boolean;
  name?: string;
}

function traceFramePath(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, arch: boolean) {
  ctx.beginPath();
  if (!arch) { ctx.rect(x, y, width, height); return; }
  const radius = width / 2;
  ctx.moveTo(x, y + height);
  ctx.lineTo(x, y + radius);
  ctx.bezierCurveTo(x, y + radius * 0.45, x + width * 0.22, y, x + radius, y);
  ctx.bezierCurveTo(x + width * 0.78, y, x + width, y + radius * 0.45, x + width, y + radius);
  ctx.lineTo(x + width, y + height);
  ctx.closePath();
}

export async function renderFramePreview(product: Product, config: FrameConfiguration, photos: PreviewPhoto[]) {
  await ensureArabicFonts();
  await document.fonts.ready;
  const layout = getProductLayout(product);
  if (photos.length < layout.count) throw new Error(`This design needs ${layout.count} photo slots before a preview can be rendered.`);
  const loadedPhotos = await Promise.all(photos.slice(0, layout.count).map(async (item) => ({ ...item, image: await loadImage(item.src) })));
  const pricing = calculateFramePrice(product, config);
  const finish = pricing.finish;
  const canvas = document.createElement('canvas');
  canvas.width = 1000;
  canvas.height = 1100;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');

  const wall = ctx.createLinearGradient(0, 0, 1000, 1100);
  wall.addColorStop(0, '#e9e0d3');
  wall.addColorStop(1, '#d7c9b7');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 1000, 1100);
  ctx.fillStyle = 'rgba(255,255,255,.15)';
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(480, 0); ctx.lineTo(160, 1100); ctx.lineTo(0, 1100); ctx.closePath(); ctx.fill();

  const geometry = getFrameGeometry(product, config);
  const { outerW, outerH, border, mat, caption: captionSpace, photoW, photoH } = geometry;
  const outerX = (1000 - outerW) / 2;
  const outerY = (960 - outerH) / 2;
  const arch = layout.profile === 'arch';
  const photoX = outerX + border + mat;
  const photoY = outerY + border + mat + geometry.archExtra;

  ctx.save();
  ctx.shadowColor = layout.profile === 'glow' ? 'rgba(255,177,72,.65)' : 'rgba(52,35,22,.28)';
  ctx.shadowBlur = layout.profile === 'glow' ? 70 : 42;
  ctx.shadowOffsetX = layout.profile === 'glow' ? 0 : 14;
  ctx.shadowOffsetY = layout.profile === 'glow' ? 0 : 24;
  ctx.fillStyle = finish.hex;
  traceFramePath(ctx, outerX, outerY, outerW, outerH, arch);
  ctx.fill();
  ctx.restore();

  if (finish.texture && finish.texture !== 'none' && !arch) {
    ctx.save();
    ctx.globalAlpha = 0.12;
    ctx.strokeStyle = finish.texture === 'walnut' ? '#f3ddc3' : '#4f2e18';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 44; i += 1) {
      const p = (i / 44) * outerW;
      ctx.beginPath(); ctx.moveTo(outerX + p, outerY); ctx.lineTo(outerX + p + Math.sin(i) * 3, outerY + border); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(outerX + p, outerY + outerH - border); ctx.lineTo(outerX + p + Math.sin(i) * 5, outerY + outerH); ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  traceFramePath(ctx, outerX + border, outerY + border, outerW - border * 2, outerH - border * 2, arch);
  ctx.clip();
  const matColors = { ivory: '#f2eadc', white: '#fcfbf8', sand: '#dfd1bd', none: '#f2eadc' };
  ctx.fillStyle = matColors[config.mat];
  ctx.fillRect(outerX + border, outerY + border, outerW - border * 2, outerH - border * 2);
  const { columns } = layout;
  const { gap, width: cellW, height: cellH } = geometry;

  loadedPhotos.forEach(({ image, transform, custom }, index) => {
    const cellX = photoX + (index % columns) * (cellW + gap);
    const cellY = photoY + Math.floor(index / columns) * (cellH + gap);
    ctx.fillStyle = 'rgba(40,28,20,.16)';
    ctx.fillRect(cellX - 3, cellY - 3, cellW + 6, cellH + 6);
    ctx.save();
    ctx.beginPath(); ctx.rect(cellX, cellY, cellW, cellH); ctx.clip();
    ctx.filter = config.photoFilter === 'monochrome' ? 'grayscale(1) contrast(1.06)' : config.photoFilter === 'warm' ? 'sepia(.24) saturate(.88) contrast(1.02)' : 'none';
    const metrics = getCropMetrics(image.naturalWidth, image.naturalHeight, cellW, cellH, transform);
    ctx.translate(cellX + cellW / 2 + metrics.offsetX, cellY + cellH / 2 + metrics.offsetY);
    ctx.rotate((metrics.transform.rotation * Math.PI) / 180);
    ctx.drawImage(image, (-image.naturalWidth * metrics.scale) / 2, (-image.naturalHeight * metrics.scale) / 2, image.naturalWidth * metrics.scale, image.naturalHeight * metrics.scale);
    ctx.restore();
    if (custom === false) {
      ctx.fillStyle = 'rgba(36,27,20,.72)';
      ctx.fillRect(cellX + 7, cellY + cellH - 26, Math.min(112, cellW - 14), 19);
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 10px Arial';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('SAMPLE PHOTO', cellX + 13, cellY + cellH - 16, Math.min(100, cellW - 20));
    }
  });

  if (config.caption.trim()) {
    const caption = config.caption.trim();
    ctx.fillStyle = '#4b392d';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = isRtlText(caption) ? 'rtl' : 'ltr';
    ctx.font = config.captionFont === 'serif'
      ? `italic ${geometry.captionSerifSize}px "Cormorant Garamond", "Noto Naskh Arabic", Georgia`
      : `500 ${geometry.captionModernSize}px "DM Sans", "Noto Naskh Arabic", Arial`;
    ctx.fillText(caption.slice(0, 36), outerX + outerW / 2, photoY + photoH + captionSpace / 2 + 2, photoW + 40);
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(255,255,255,.32)';
  ctx.lineWidth = 2;
  traceFramePath(ctx, outerX + 2, outerY + 2, outerW - 4, outerH - 4, arch);
  ctx.stroke();
  ctx.direction = 'ltr';
  ctx.fillStyle = '#6d5d4f';
  ctx.textAlign = 'center';
  ctx.font = '16px "DM Sans", Arial';
  ctx.fillText(`${product.name.toUpperCase()}  ·  ${finish.name.toUpperCase()}`, 500, 1035, 900);
  return canvas.toDataURL('image/jpeg', 0.92);
}

export async function downloadPortfolio(products: Product[], settings: StudioSettings) {
  const active = products.filter((product) => product.active);
  if (!active.length) throw new Error('Make at least one design visible before generating the portfolio.');
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });

  doc.setFillColor(ESPRESSO); doc.rect(0, 0, 595, 842, 'F');
  doc.setTextColor('#f7f3ec'); doc.setFont('times', 'normal'); doc.setFontSize(42); doc.text('Rida', 42, 70);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text('P H O T O   S T U D I O', 112, 67);
  doc.setTextColor('#c8b59e'); doc.setFontSize(8); doc.text('THE 2026 COLLECTION', 553, 65, { align: 'right' });
  try { doc.addImage(await imageData('/images/hero-frame.webp', 511, 295), 'JPEG', 42, 110, 511, 295); }
  catch { addImagePlaceholder(doc, 42, 110, 511, 295); }
  doc.setTextColor('#f7f3ec'); doc.setFont('times', 'normal'); doc.setFontSize(45); doc.text('Your Memories,', 42, 490);
  doc.setFont('times', 'italic'); doc.text('Beautifully Framed.', 42, 540);
  doc.setDrawColor('#7c6855'); doc.line(42, 582, 553, 582);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(11); doc.setTextColor('#ded2c4');
  doc.text(doc.splitTextToSize('A considered collection of personalised photo frames and keepsakes — thoughtfully designed, carefully handcrafted, and made to hold the stories you never want to forget.', 450), 42, 616, { lineHeightFactor: 1.6 });
  doc.setFontSize(9); doc.setTextColor('#c8b59e'); doc.text('PERSONALISED PHOTO FRAMES & GIFTS', 42, 754);
  if (settings.location) await dynamicText(doc, settings.location.toUpperCase(), 280, 754, 273, { size: 9, color: '#c8b59e', align: 'right', maxLines: 1 });
  const contacts = contactLines(settings);
  await dynamicText(doc, contacts[0], 42, 785, 245, { size: 9, color: '#c8b59e', maxLines: 1 });
  if (contacts[1]) await dynamicText(doc, contacts[1], 308, 785, 245, { size: 9, color: '#c8b59e', align: 'right', maxLines: 1 });

  doc.addPage(); doc.setFillColor(IVORY); doc.rect(0, 0, 595, 842, 'F'); addPageBrand(doc);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(TAUPE); doc.text('01  /  OUR STUDIO', 36, 96);
  doc.setFont('times', 'normal'); doc.setFontSize(34); doc.setTextColor(ESPRESSO); doc.text('Made slowly. Kept forever.', 36, 137);
  try { doc.addImage(await imageData('/images/studio-craft.webp', 523, 235), 'JPEG', 36, 165, 523, 235); }
  catch { addImagePlaceholder(doc, 36, 165, 523, 235); }
  doc.setFont('times', 'italic'); doc.setFontSize(20); doc.text('“A photograph becomes a keepsake when it is made with intention.”', 36, 440);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(TAUPE);
  doc.text(doc.splitTextToSize('At Rida Photo Studio, we believe the most meaningful objects in a home are the ones with a story behind them. Every frame begins with your photograph and is finished by hand — from the print and mount to the final ribbon on your gift box. Nothing is mass-produced; every piece is made for someone specific.', 490), 36, 475, { lineHeightFactor: 1.65 });
  const pillars = [
    ['01', 'Thoughtful materials', 'Considered woods, archival papers and crystal-clear finishes chosen to age beautifully.'],
    ['02', 'A preview, always', 'We share a complimentary digital design proof on WhatsApp before your piece is crafted.'],
    ['03', 'Ready to give', 'Protective, beautiful packaging and an optional handwritten note make gifting effortless.'],
  ];
  pillars.forEach(([number, title, copy], index) => {
    const x = 36 + index * 178;
    doc.setDrawColor(LINE); doc.line(x, 590, x + 155, 590);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor('#a17d5c'); doc.text(number, x, 615);
    doc.setFont('times', 'normal'); doc.setFontSize(17); doc.setTextColor(ESPRESSO); doc.text(title, x, 640);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(TAUPE); doc.text(doc.splitTextToSize(copy, 155), x, 662, { lineHeightFactor: 1.5 });
  });
  addPageFooter(doc, 2, settings);

  for (let start = 0; start < active.length; start += 4) {
    doc.addPage(); doc.setFillColor(IVORY); doc.rect(0, 0, 595, 842, 'F'); addPageBrand(doc);
    const pageIndex = Math.floor(start / 4);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(TAUPE); doc.text(`02  /  THE COLLECTION  ·  ${pageIndex + 1}`, 36, 94);
    doc.setFont('times', 'normal'); doc.setFontSize(28); doc.setTextColor(ESPRESSO); doc.text(pageIndex === 0 ? 'Signature frames, personal stories.' : 'Keepsakes for every occasion.', 36, 124);
    const group = active.slice(start, start + 4);
    const images = await Promise.all(group.map(async (product) => {
      try { return await imageData(product.image, 250, 138, getProductLayout(product).imageFit === 'contain'); }
      catch { return null; }
    }));
    for (let index = 0; index < group.length; index += 1) {
      const product = group[index];
      const x = 36 + (index % 2) * 273;
      const y = 150 + Math.floor(index / 2) * 315;
      doc.setFillColor('#ffffff'); doc.roundedRect(x, y, 250, 294, 3, 3, 'F');
      const productImage = images[index];
      if (productImage) doc.addImage(productImage, 'JPEG', x, y, 250, 138);
      else addImagePlaceholder(doc, x, y, 250, 138);
      await dynamicText(doc, product.category.toUpperCase(), x + 14, y + 158, 222, { size: 7, color: '#9a7656', maxLines: 1 });
      const titleLines = await dynamicText(doc, product.name, x + 14, y + 179, 222, { font: 'times', size: 18, lineHeight: 1.02, maxLines: 2 });
      const descriptionY = titleLines > 1 ? y + 215 : y + 200;
      await dynamicText(doc, product.description, x + 14, descriptionY, 222, { size: 8.5, color: TAUPE, lineHeight: 1.3, maxLines: titleLines > 1 ? 2 : 3 });
      doc.setDrawColor(LINE); doc.line(x + 14, y + 249, x + 236, y + 249);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(ESPRESSO); doc.text(`From ${formatPrice(getStartingPrice(product))}`, x + 14, y + 269, { maxWidth: 222 });
      await dynamicText(doc, product.sizes.map((size) => size.dimensions).join('  ·  '), x + 14, y + 283, 222, { size: 7.5, color: TAUPE, maxLines: 1 });
    }
    addPageFooter(doc, doc.getNumberOfPages(), settings);
  }

  doc.addPage(); doc.setFillColor(IVORY); doc.rect(0, 0, 595, 842, 'F'); addPageBrand(doc);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(TAUPE); doc.text('03  /  FROM OUR HANDS TO YOUR HOME', 36, 98);
  doc.setFont('times', 'normal'); doc.setFontSize(34); doc.setTextColor(ESPRESSO); doc.text('Ordering is personal, too.', 36, 140);
  const steps = [
    ['Choose your piece', 'Select a frame, size and finish from our collection. Not sure? Send us your photo and we will guide you.'],
    ['Make it yours', 'Upload your photograph in our online Custom Studio or share it directly with us on WhatsApp. Add names, a date or a heartfelt caption.'],
    ['Approve your preview', 'A real person checks your crop and image quality, then sends a complimentary digital proof for your approval.'],
    ['We craft & deliver', 'Your frame is printed, assembled and quality-checked by hand. Typical crafting time is 3–7 working days.'],
  ];
  steps.forEach(([title, copy], index) => {
    const y = 195 + index * 105;
    doc.setFillColor('#e8ddd0'); doc.circle(55, y + 4, 16, 'F');
    doc.setFont('times', 'normal'); doc.setFontSize(15); doc.setTextColor(ESPRESSO); doc.text(String(index + 1), 55, y + 9, { align: 'center' });
    doc.setFontSize(19); doc.text(title, 88, y + 2);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(TAUPE); doc.text(doc.splitTextToSize(copy, 425), 88, y + 24, { lineHeightFactor: 1.5 });
  });
  doc.setFillColor(ESPRESSO); doc.roundedRect(36, 625, 523, 138, 4, 4, 'F');
  doc.setTextColor('#f7f3ec'); doc.setFont('times', 'italic'); doc.setFontSize(25); doc.text('Let’s frame something meaningful.', 58, 665);
  for (let index = 0; index < Math.min(3, contacts.length); index += 1) {
    await dynamicText(doc, contacts[index], 58, 698 + index * 20, 440, { size: 9.5, color: '#ded2c4', maxLines: 1 });
  }
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor('#c8b59e'); doc.text('Custom orders  ·  Corporate gifting  ·  Nationwide delivery', 537, 738, { align: 'right', maxWidth: 220 });
  addPageFooter(doc, doc.getNumberOfPages(), settings);
  doc.save('Rida-Photo-Studio-2026-Portfolio.pdf');
}

export async function downloadDesignSummary(product: Product, config: FrameConfiguration, photos: PreviewPhoto[], order: Order, settings: StudioSettings) {
  const [{ jsPDF }, preview] = await Promise.all([import('jspdf'), renderFramePreview(product, config, photos)]);
  const pricing = calculateFramePrice(product, config);
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true });
  doc.setFillColor(IVORY); doc.rect(0, 0, 595, 842, 'F'); addPageBrand(doc);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(TAUPE); doc.text(`YOUR CUSTOM DESIGN  ·  ${order.id}`, 36, 94, { maxWidth: 520 });
  doc.setFont('times', 'normal'); doc.setFontSize(32); doc.setTextColor(ESPRESSO); doc.text('Your frame, your story.', 36, 132);
  doc.addImage(preview, 'JPEG', 36, 158, 285, 314);
  const details = [
    ['DESIGN', product.name],
    ['SIZE', `${pricing.size.label} · ${pricing.size.dimensions}`],
    ['FINISH', pricing.finish.name],
    ['MOUNT', config.mat === 'none' || !getProductLayout(product).supportsMount ? 'No mount' : `${config.mat[0].toUpperCase()}${config.mat.slice(1)} archival mount`],
    ['PHOTO STYLE', config.photoFilter],
    ['CAPTION', config.caption ? `${config.caption} · ${config.captionFont === 'serif' ? 'Timeless serif' : 'Clean modern'}` : 'None'],
    ['GIFT WRAPPING', config.giftWrap ? 'Signature wrap + handwritten note' : 'Not selected'],
    ['QUANTITY', String(pricing.quantity)],
  ];
  let detailY = 169;
  for (const [label, value] of details) {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7); doc.setTextColor('#9a7656'); doc.text(label, 350, detailY);
    const lines = await dynamicText(doc, value, 350, detailY + 14, 209, { size: 9.5, lineHeight: 1.15, maxLines: 2 });
    detailY += 28 + (lines - 1) * 11;
  }
  const dividerY = Math.min(520, Math.max(502, detailY + 2));
  doc.setDrawColor(LINE); doc.line(350, dividerY, 559, dividerY);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(TAUPE); doc.text('Estimated total', 350, dividerY + 23);
  doc.setFont('times', 'normal'); doc.setFontSize(23); doc.setTextColor(ESPRESSO); doc.text(formatPrice(order.total), 559, dividerY + 26, { align: 'right' });

  const customCount = photos.filter((photo) => photo.custom !== false).length;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor('#9a7656');
  doc.text(config.giftWrap && config.giftNote ? 'YOUR HANDWRITTEN GIFT NOTE' : 'PHOTO PREPARATION', 36, 497);
  await dynamicText(
    doc,
    config.giftWrap && config.giftNote
      ? config.giftNote
      : customCount === photos.length
        ? `${customCount} original ${customCount === 1 ? 'photo is' : 'photos are'} ready to attach in WhatsApp. Crop and rotation settings are included in your order message.`
        : `${photos.length - customCount} sample ${photos.length - customCount === 1 ? 'photo is' : 'photos are'} still shown. Replace them or share every original in WhatsApp before production.`,
    36, 516, 285,
    { size: 9.5, color: TAUPE, font: config.giftWrap && config.giftNote ? 'times' : 'helvetica', style: config.giftWrap && config.giftNote ? 'italic' : 'normal', lineHeight: 1.35, maxLines: 3 },
  );

  doc.setFillColor('#ede5da'); doc.roundedRect(36, 575, 523, 108, 4, 4, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(ESPRESSO); doc.text('What happens next?', 54, 602);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(TAUPE);
  doc.text(doc.splitTextToSize('Send the prepared WhatsApp message and attach your original full-resolution photographs in slot order. A browser cannot confirm that WhatsApp delivery happened, so our studio will confirm receipt personally, prepare your complimentary final proof, and only begin crafting once you approve it.', 480), 54, 624, { lineHeightFactor: 1.45 });
  doc.setFont('times', 'italic'); doc.setFontSize(20); doc.setTextColor(ESPRESSO); doc.text('Your Memories, Beautifully Framed.', 36, 732);
  await dynamicText(doc, contactLines(settings).join('  ·  '), 36, 756, 523, { size: 9, color: TAUPE, maxLines: 1 });
  addPageFooter(doc, 1, settings);
  doc.save(`Rida-Photo-Studio-Design-${order.id}.pdf`);
}
